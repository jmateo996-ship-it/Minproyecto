// Lógica pura del juego: sin DOM, compartida por el juego y las herramientas de verificación.

export const N = 1, E = 2, S = 4, W = 8;
export const DIRS = [
  { bit: N, dr: -1, dc: 0, opp: S },
  { bit: E, dr: 0, dc: 1, opp: W },
  { bit: S, dr: 1, dc: 0, opp: N },
  { bit: W, dr: 0, dc: -1, opp: E },
];

// Cada figura es una lista de "canales": grupos de lados unidos entre sí.
//  I recta · L curva · T bifurcación · X cruce · D extremo
//  P puente (dos rectas que se cruzan sin tocarse) · Z doble curva (dos curvas separadas)
export const SHAPES = {
  I: [N | S], L: [N | E], T: [N | E | S], X: [N | E | S | W], D: [N],
  P: [N | S, E | W], Z: [N | E, S | W],
};
// Giros distintos que tiene cada figura (por simetría).
const PERIOD = { I: 2, L: 4, T: 4, X: 1, D: 4, P: 1, Z: 2 };

export function rotMask(m, r) {
  r = ((r % 4) + 4) % 4;
  for (let i = 0; i < r; i++) m = ((m << 1) | (m >> 3)) & 15;
  return m;
}

// Tipos de celda:
//  t memoria suelta (gira, o se intercambia en modo "swap")   f memoria anclada
//  s farol de entrada   e puerta del despertar
//  o memoria flotante (cae con la gravedad)   b bucle temporal (gira solo)
//  k incongruencia (cae con la gravedad y estorba)   w niebla densa
//  pN portal: el camino que entra sale por el otro portal N, en la misma dirección
//  y llave (pieza anclada: al alcanzarla se abren todas las verjas)   g verja (cerrada hasta tener la llave)
//  m recuerdo entrelazado: al girar uno giran todos los entrelazados
// Capa opcional: 'a' (solo existe de día) o 'b' (solo de noche).
export const ROTATABLE = new Set(['t', 'o', 'm']);
export const MOBILE = new Set(['o', 'k']);

export const present = (s, cell) => !!cell && (!cell.ly || cell.ly === s.persp);

export function channelsOf(cell, extra = 0) {
  if (!cell || !cell.sh) return [];
  return SHAPES[cell.sh].map((m) => rotMask(m, cell.r + extra));
}
export function maskOf(cell) {
  return channelsOf(cell).reduce((a, b) => a | b, 0);
}

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let nextId = 1;
function parseToken(tok) {
  if (tok === '.') return null;
  const k = tok[0];
  if (k === 'k' || k === 'w') return { k, sh: null, r: 0, ly: tok[1] || null, id: nextId++ };
  if (k === 'p') return { k, sh: null, r: 0, pair: tok[1], ly: tok[2] || null, id: nextId++ };
  return { k, sh: tok[1], r: Number(tok[2] || 0), ly: tok[3] || null, id: nextId++ };
}

export function parseLevel(def) {
  const grid = def.map.map((row) => row.trim().split(/\s+/).map(parseToken));
  const rows = grid.length, cols = grid[0].length;
  const s = {
    rows, cols, grid, gravity: def.gravity || 'down', time: 'flow', persp: def.persp || 'a',
    mode: def.mode || 'rotate', moves: 0, known: new Set(), unlocked: false,
  };
  if (def.scramble !== false) {
    const seed = def.seed || 7;
    const orig = grid.map((row) => row.map((c) => (c ? { ...c } : null)));
    for (let attempt = 0; attempt < 60; attempt++) {
      const rnd = mulberry32(seed + attempt * 101);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) grid[r][c] = orig[r][c] ? { ...orig[r][c] } : null;
      if (s.mode === 'swap') {
        const pos = [];
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (grid[r][c] && grid[r][c].k === 't') pos.push([r, c]);
        const cells = pos.map(([r, c]) => grid[r][c]);
        for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
        pos.forEach(([r, c], i) => { grid[r][c] = cells[i]; });
      } else {
        const shift = hasKind(s, 'm') ? 1 + Math.floor(rnd() * 3) : 0;
        for (const row of grid) for (const c of row) {
          if (c && c.k === 't' && PERIOD[c.sh] > 1) c.r = Math.floor(rnd() * 4);
          if (c && c.k === 'm') c.r = (c.r + shift) % 4;
          if (c && c.k === 'o' && def.scrambleFloats && PERIOD[c.sh] > 1) c.r = Math.floor(rnd() * 4);
        }
      }
      settle(s);
      s.unlocked = false;
      if (!isSolved(s) && !reachesKey(s)) break;
    }
  }
  settle(s);
  s.known = new Set();
  s.unlocked = false;
  updateKnown(s);
  if (s.mode === 'swap') {
    // Camino diseñado, en orden desde el farol, con la pieza que corresponde a cada casilla.
    const sol = parseLevel({ ...def, mode: 'rotate', scramble: false });
    s.target = (solutionPath(sol) || []).map(([r, c]) => ({ r, c, sig: sigOf(sol.grid[r][c]) }));
  }
  return s;
}

const sigOf = (c) => (c && c.sh ? c.k + c.sh + (c.r % PERIOD[c.sh]) : '');

// Pista para los niveles de intercambio: la primera casilla del camino con la pieza equivocada
// y una pieza correcta para ponerla ahí.
export function swapHint(s) {
  if (!s.target) return null;
  const used = new Set();
  for (const t of s.target) {
    const cell = s.grid[t.r][t.c];
    if (!cell || cell.k !== 't') continue;
    if (sigOf(cell) === t.sig) { used.add(ck(t.r, t.c)); continue; }
    for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) {
      const o = s.grid[r][c];
      if (!o || o.k !== 't' || used.has(ck(r, c)) || (r === t.r && c === t.c)) continue;
      if (sigOf(o) === t.sig && canSwap(s, [t.r, t.c], [r, c])) return { type: 'swap', a: [t.r, t.c], b: [r, c] };
    }
    return null;
  }
  return null;
}

// Zona explorada: todo lo que el camino ha alcanzado alguna vez (o tiene justo delante).
// Si el camino alcanza una llave, las verjas quedan abiertas para siempre.
export function updateKnown(s) {
  let ex = explore(s);
  if (!s.unlocked && reachesKey(s, ex)) { s.unlocked = true; ex = explore(s); }
  for (const k of ex.front) s.known.add(k);
}

export function hasKind(s, k) {
  return s.grid.some((row) => row.some((c) => c && c.k === k));
}

function reachesKey(s, ex = explore(s)) {
  for (const k of ex.seen) { const c = s.grid[Math.floor(k / 64)][k % 64]; if (c && c.k === 'y') return true; }
  return false;
}

// Portal gemelo del de (r, c).
export function twinOf(s, r, c) {
  const p = s.grid[r][c];
  for (let i = 0; i < s.rows; i++) for (let j = 0; j < s.cols; j++) {
    const q = s.grid[i][j];
    if (q && q.k === 'p' && q.pair === p.pair && (i !== r || j !== c)) return [i, j];
  }
  return null;
}

// ¿Deja pasar el camino esta celda? (las verjas, solo abiertas)
const passable = (s, cell) => present(s, cell) && (cell.k !== 'g' || s.unlocked);

export function cloneState(s) {
  return {
    rows: s.rows, cols: s.cols, gravity: s.gravity, time: s.time, persp: s.persp, mode: s.mode, moves: s.moves,
    known: new Set(s.known), target: s.target, unlocked: s.unlocked,
    grid: s.grid.map((row) => row.map((c) => (c ? { ...c } : null))),
  };
}

function tickLoops(s) {
  if (s.time !== 'flow') return;
  for (const row of s.grid) for (const c of row) if (c && c.k === 'b') c.r = (c.r + 1) % 4;
}

export const GRAV = { down: [1, 0], up: [-1, 0], left: [0, -1], right: [0, 1] };

// Aplica la gravedad; devuelve los desplazamientos {id, from, to}.
export function settle(s) {
  const moves = [];
  const [dr, dc] = GRAV[s.gravity];
  const cells = [];
  for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) cells.push([r, c]);
  cells.sort((a, b) => (b[0] * dr + b[1] * dc) - (a[0] * dr + a[1] * dc));
  for (const [r, c] of cells) {
    const cell = s.grid[r][c];
    if (!cell || !MOBILE.has(cell.k)) continue;
    // Atraviesa los recuerdos que no existen en esta perspectiva, pero no se detiene dentro de ellos.
    let nr = r, nc = c, lr = r, lc = c;
    for (;;) {
      const tr = nr + dr, tc = nc + dc;
      if (tr < 0 || tc < 0 || tr >= s.rows || tc >= s.cols) break;
      const t = s.grid[tr][tc];
      if (t && present(s, t)) break;
      nr = tr; nc = tc;
      if (!t) { lr = nr; lc = nc; }
    }
    nr = lr; nc = lc;
    if (nr !== r || nc !== c) {
      s.grid[nr][nc] = cell; s.grid[r][c] = null;
      moves.push({ id: cell.id, from: [r, c], to: [nr, nc] });
    }
  }
  return moves;
}

export function findKind(s, k) {
  for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) {
    const cell = s.grid[r][c];
    if (cell && cell.k === k) return [r, c];
  }
  return null;
}

const ck = (r, c) => r * 64 + c;

// Recorre el camino desde el farol, canal a canal.
// seen: celdas alcanzadas · chans: canales encendidos por celda · front: celdas que se pueden tocar
// (las del camino y las que tienen delante un extremo abierto del camino).
export function explore(s) {
  const seen = new Set(), chans = new Map(), parent = new Map(), front = new Set();
  const start = findKind(s, 's');
  if (!start || !present(s, s.grid[start[0]][start[1]])) return { seen, chans, parent, front, start };
  const nodes = [[start[0], start[1], 0]];
  const visit = (r, c, ch, from) => {
    const nk = ck(r, c) * 4 + ch;
    if (parent.has(nk)) return false;
    parent.set(nk, from);
    seen.add(ck(r, c));
    if (!chans.has(ck(r, c))) chans.set(ck(r, c), new Set());
    chans.get(ck(r, c)).add(ch);
    return true;
  };
  visit(start[0], start[1], 0, null);
  while (nodes.length) {
    const [r, c, ch] = nodes.shift();
    const cur = s.grid[r][c];
    // En un portal, el "canal" es la dirección en la que sale el camino.
    const m = cur.k === 'p' ? DIRS[ch].bit : channelsOf(cur)[ch];
    for (let di = 0; di < 4; di++) {
      const d = DIRS[di];
      if (!(m & d.bit)) continue;
      const nr = r + d.dr, nc = c + d.dc;
      if (nr < 0 || nc < 0 || nr >= s.rows || nc >= s.cols) continue;
      front.add(ck(nr, nc));
      const nb = s.grid[nr][nc];
      if (!passable(s, nb)) continue;
      if (nb.k === 'p') {
        const tw = twinOf(s, nr, nc);
        visit(nr, nc, di, ck(r, c) * 4 + ch);
        if (tw && present(s, s.grid[tw[0]][tw[1]]) && visit(tw[0], tw[1], di, ck(nr, nc) * 4 + di)) {
          front.add(ck(tw[0], tw[1]));
          nodes.push([tw[0], tw[1], di]);
        }
        continue;
      }
      const chs = channelsOf(nb);
      for (let j = 0; j < chs.length; j++) {
        if (!(chs[j] & d.opp)) continue;
        if (visit(nr, nc, j, ck(r, c) * 4 + ch)) nodes.push([nr, nc, j]);
      }
    }
  }
  for (const k of seen) front.add(k);
  return { seen, chans, parent, front, start };
}

export function isSolved(s) {
  const ex = findKind(s, 'e');
  if (!ex) return false;
  return explore(s).seen.has(ck(ex[0], ex[1]));
}

export function solutionPath(s) {
  const ex = findKind(s, 'e');
  const { parent } = explore(s);
  let k = null;
  for (let ch = 0; ch < 4; ch++) if (parent.has(ck(ex[0], ex[1]) * 4 + ch)) k = ck(ex[0], ex[1]) * 4 + ch;
  if (k == null) return null;
  const path = [];
  while (k != null) { const cell = Math.floor(k / 4); path.push([Math.floor(cell / 64), cell % 64]); k = parent.get(k); }
  return path.reverse();
}

export function canTouch(s, r, c) {
  return s.known.has(ck(r, c));
}

export function canRotate(s, r, c, front) {
  const cell = s.grid[r][c];
  return !!cell && s.mode === 'rotate' && ROTATABLE.has(cell.k) && present(s, cell) && s.time === 'flow' && canTouch(s, r, c);
}

export function canSwap(s, a, b, front) {
  if (s.mode !== 'swap' || s.time !== 'flow') return false;
  if (a[0] === b[0] && a[1] === b[1]) return false;
  const ca = s.grid[a[0]][a[1]], cb = s.grid[b[0]][b[1]];
  if (!ca || !cb || ca.k !== 't' || cb.k !== 't' || !present(s, ca) || !present(s, cb)) return false;
  return canTouch(s, a[0], a[1]) || canTouch(s, b[0], b[1]);
}

export function rotateAt(s, r, c) {
  if (!canRotate(s, r, c)) return false;
  if (s.grid[r][c].k === 'm') {
    for (const row of s.grid) for (const x of row) if (x && x.k === 'm') x.r = (x.r + 1) % 4;
  } else s.grid[r][c].r = (s.grid[r][c].r + 1) % 4;
  s.moves++;
  tickLoops(s);
  updateKnown(s);
  return true;
}

export function swapAt(s, a, b) {
  if (!canSwap(s, a, b)) return false;
  const t = s.grid[a[0]][a[1]];
  s.grid[a[0]][a[1]] = s.grid[b[0]][b[1]];
  s.grid[b[0]][b[1]] = t;
  s.moves++;
  tickLoops(s);
  updateKnown(s);
  return true;
}

export function setGravity(s, dir) {
  if (dir === s.gravity) return [];
  s.gravity = dir;
  s.moves++;
  tickLoops(s);
  const mv = settle(s);
  updateKnown(s);
  return mv;
}

export function toggleTime(s) {
  s.time = s.time === 'flow' ? 'frozen' : 'flow';
  s.moves++;
  updateKnown(s);
}

export function togglePersp(s) {
  s.persp = s.persp === 'a' ? 'b' : 'a';
  s.moves++;
  tickLoops(s);
  const mv = settle(s);
  updateKnown(s);
  return mv;
}

export function stateKey(s) {
  let out = s.gravity[0] + (s.time === 'flow' ? 'F' : 'Z') + s.persp + (s.unlocked ? 'U' : 'L');
  for (const row of s.grid) for (const c of row) {
    if (!c) out += '.';
    else if (c.sh && c.k !== 's' && c.k !== 'e' && c.k !== 'f' && c.k !== 'g' && c.k !== 'y') out += c.k + c.sh + (c.r % PERIOD[c.sh]) + (c.ly || '');
    else out += c.k;
  }
  out += '|';
  for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) out += s.known.has(ck(r, c)) ? 1 : 0;
  return out;
}

// Acciones posibles desde un estado según las reglas activas del nivel.
export function actionsFor(s, rules = []) {
  const acts = [];
  const front = null;
  if (s.time === 'flow') {
    if (s.mode === 'rotate') {
      for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) {
        if (canRotate(s, r, c, front)) acts.push({ type: 'rotate', r, c });
      }
    } else {
      const pos = [];
      for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) {
        const cell = s.grid[r][c];
        if (cell && cell.k === 't' && present(s, cell)) pos.push([r, c]);
      }
      for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) {
        if (canSwap(s, pos[i], pos[j], front)) acts.push({ type: 'swap', a: pos[i], b: pos[j] });
      }
    }
  }
  const dirs = rules.includes('gravedad4') ? ['down', 'left', 'up', 'right'] : rules.includes('gravedad') ? ['down', 'up'] : [];
  for (const d of dirs) if (d !== s.gravity) acts.push({ type: 'gravity', dir: d });
  if (rules.includes('tiempo')) acts.push({ type: 'time' });
  if (rules.includes('perspectiva')) acts.push({ type: 'persp' });
  return acts;
}

export function applyAction(s, a) {
  if (a.type === 'rotate') return rotateAt(s, a.r, a.c);
  if (a.type === 'swap') return swapAt(s, a.a, a.b);
  if (a.type === 'gravity') return setGravity(s, a.dir);
  if (a.type === 'time') return toggleTime(s);
  if (a.type === 'persp') return togglePersp(s);
}

// Niveles solo de giro: Dijkstra sobre (celda, lado de entrada); coste = giros necesarios.
function solveRotationOnly(s0, goal = 'e') {
  const st = findKind(s0, 's');
  const key = (r, c, d) => (r * 64 + c) * 4 + d;
  const dist = new Map(), prev = new Map();
  const pq = [];
  const push = (cost, r, c, d, from, rot) => {
    const k = key(r, c, d);
    if (dist.has(k) && dist.get(k) <= cost) return;
    dist.set(k, cost); prev.set(k, { from, rot });
    pq.push([cost, r, c, d]);
  };
  const sm = maskOf(s0.grid[st[0]][st[1]]);
  DIRS.forEach((d, i) => {
    if (!(sm & d.bit)) return;
    const nr = st[0] + d.dr, nc = st[1] + d.dc;
    if (nr >= 0 && nc >= 0 && nr < s0.rows && nc < s0.cols) push(0, nr, nc, (i + 2) % 4, null, null);
  });
  while (pq.length) {
    pq.sort((a, b) => a[0] - b[0]);
    const [cost, r, c, din] = pq.shift();
    const k = key(r, c, din);
    if (dist.get(k) < cost) continue;
    const cell = s0.grid[r][c];
    if (!cell || !passable(s0, cell)) continue;
    if (cell.k === 'p') {
      // Sale por el portal gemelo en la misma dirección en la que entró
      const tw = twinOf(s0, r, c);
      if (!tw) continue;
      const out = (din + 2) % 4, d = DIRS[out];
      const nr = tw[0] + d.dr, nc = tw[1] + d.dc;
      if (nr >= 0 && nc >= 0 && nr < s0.rows && nc < s0.cols) push(cost, nr, nc, din, k, 0);
      continue;
    }
    if (!cell.sh) continue;
    const inBit = DIRS[din].bit;
    const opts = ROTATABLE.has(cell.k) ? [0, 1, 2, 3] : [0];
    for (const add of opts) {
      const ch = channelsOf(cell, add).find((m) => m & inBit);
      if (!ch) continue;
      if (cell.k === goal) return rebuild(k);
      DIRS.forEach((d, i) => {
        if (i === din || !(ch & d.bit)) return;
        const nr = r + d.dr, nc = c + d.dc;
        if (nr < 0 || nc < 0 || nr >= s0.rows || nc >= s0.cols) return;
        push(cost + add, nr, nc, (i + 2) % 4, k, add);
      });
    }
  }
  return null;
  function rebuild(k) {
    const acts = [];
    let cur = k;
    while (prev.get(cur).from != null) {
      const p = prev.get(cur);
      const cell = Math.floor(p.from / 4);
      for (let i = 0; i < p.rot; i++) acts.push({ type: 'rotate', r: Math.floor(cell / 64), c: cell % 64 });
      // (los portales no se giran: rot = 0)
      cur = p.from;
    }
    return acts.reverse();
  }
}

// Busca la secuencia de acciones más corta (o null si no la encuentra dentro del límite).
export function solve(s0, rules = [], limit = 300000) {
  if (isSolved(s0)) return [];
  if (s0.mode === 'swap' && !rules.length && !s0.grid.some((row) => row.some((c) => c && c.k === 'b'))) {
    const t = cloneState(s0); t.target = s0.target;
    const acts = [];
    for (let i = 0; i < 200 && !isSolved(t); i++) {
      const a = swapHint(t);
      if (!a) break;
      applyAction(t, a); acts.push(a);
    }
    if (isSolved(t)) return acts;
  }
  const simple = s0.mode === 'rotate' && !rules.length &&
    !s0.grid.some((row) => row.some((c) => c && (c.k === 'b' || c.k === 'm' || MOBILE.has(c.k) || c.ly)));
  if (simple) {
    // Con llave: primero hasta la llave (verjas cerradas), luego hasta la puerta.
    const t = cloneState(s0);
    const acts = [];
    let ok = true;
    if (!t.unlocked && hasKind(t, 'y')) {
      const a1 = solveRotationOnly(t, 'y');
      if (!a1 || !a1.every((a) => applyAction(t, a)) || !t.unlocked) ok = false;
      else acts.push(...a1);
    }
    if (ok && !isSolved(t)) {
      const a2 = solveRotationOnly(t, 'e');
      if (!a2 || !a2.every((a) => applyAction(t, a))) ok = false;
      else acts.push(...a2);
    }
    if (ok && isSolved(t)) return acts;
  }
  const seen = new Map([[stateKey(s0), null]]);
  let frontier = [[s0, stateKey(s0)]];
  while (frontier.length && seen.size < limit) {
    const next = [];
    for (const [s, k] of frontier) {
      for (const a of actionsFor(s, rules)) {
        const t = cloneState(s); applyAction(t, a);
        const tk = stateKey(t);
        if (seen.has(tk)) continue;
        seen.set(tk, [k, a]);
        if (isSolved(t)) {
          const out = []; let cur = tk;
          while (seen.get(cur)) { const [pk, pa] = seen.get(cur); out.push(pa); cur = pk; }
          return out.reverse();
        }
        next.push([t, tk]);
      }
    }
    frontier = next;
  }
  return null;
}
