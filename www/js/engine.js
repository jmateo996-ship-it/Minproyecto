// Lógica pura del juego: sin DOM, compartida por el juego y el verificador de niveles.

export const N = 1, E = 2, S = 4, W = 8;
export const DIRS = [
  { bit: N, dr: -1, dc: 0, opp: S },
  { bit: E, dr: 0, dc: 1, opp: W },
  { bit: S, dr: 1, dc: 0, opp: N },
  { bit: W, dr: 0, dc: -1, opp: E },
];
const BASE = { I: N | S, L: N | E, T: N | E | S, X: N | E | S | W, D: N };

export function rotMask(m, r) {
  r = ((r % 4) + 4) % 4;
  for (let i = 0; i < r; i++) m = ((m << 1) | (m >> 3)) & 15;
  return m;
}

// Tipos de celda:
//  t memoria suelta (gira)      f memoria anclada (no gira)
//  s entrada del archivista     e puerta del despertar
//  o memoria flotante (gira y cae con la gravedad)
//  b bucle temporal (gira solo mientras el tiempo fluye)
//  k incongruencia: objeto fuera de lugar (cae con la gravedad, bloquea)
//  w niebla densa (bloquea, inmóvil)
export const ROTATABLE = new Set(['t', 'o']);
export const MOBILE = new Set(['o', 'k']);

export function maskOf(cell) {
  if (!cell || !cell.sh) return 0;
  return rotMask(BASE[cell.sh], cell.r);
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
  if (tok === '.' ) return null;
  const k = tok[0];
  if (k === 'k' || k === 'w') return { k, sh: null, r: 0, id: nextId++ };
  return { k, sh: tok[1], r: Number(tok[2] || 0), id: nextId++ };
}

export function parseLevel(def) {
  const grid = def.map.map((row) => row.trim().split(/\s+/).map(parseToken));
  const rows = grid.length, cols = grid[0].length;
  const s = { rows, cols, grid, gravity: def.gravity || 'down', time: 'flow', moves: 0 };
  if (def.scramble !== false) {
    let seed = def.seed || 7;
    for (let attempt = 0; attempt < 50; attempt++) {
      const rnd = mulberry32(seed + attempt * 101);
      for (const row of grid) for (const c of row) {
        if (c && c.k === 't' && c.sh !== 'X') c.r = Math.floor(rnd() * 4);
        if (c && c.k === 'o' && def.scrambleFloats && c.sh !== 'X') c.r = Math.floor(rnd() * 4);
      }
      settle(s);
      if (!isSolved(s)) break;
    }
  }
  settle(s);
  return s;
}

export function cloneState(s) {
  return {
    rows: s.rows, cols: s.cols, gravity: s.gravity, time: s.time, moves: s.moves,
    grid: s.grid.map((row) => row.map((c) => (c ? { ...c } : null))),
  };
}

export function canRotate(s, r, c) {
  const cell = s.grid[r][c];
  return !!cell && ROTATABLE.has(cell.k) && s.time === 'flow';
}

function tickLoops(s) {
  if (s.time !== 'flow') return;
  for (const row of s.grid) for (const c of row) if (c && c.k === 'b') c.r = (c.r + 1) % 4;
}

export const GRAV = { down: [1, 0], up: [-1, 0], left: [0, -1], right: [0, 1] };

// Aplica la gravedad; devuelve la lista de desplazamientos {id, from:[r,c], to:[r,c]}.
export function settle(s) {
  const moves = [];
  const [dr, dc] = GRAV[s.gravity];
  const cells = [];
  for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) cells.push([r, c]);
  // Primero se mueven las piezas más cercanas al "suelo".
  cells.sort((a, b) => (b[0] * dr + b[1] * dc) - (a[0] * dr + a[1] * dc));
  for (const [r, c] of cells) {
    const cell = s.grid[r][c];
    if (!cell || !MOBILE.has(cell.k)) continue;
    let nr = r, nc = c;
    while (nr + dr >= 0 && nr + dr < s.rows && nc + dc >= 0 && nc + dc < s.cols && !s.grid[nr + dr][nc + dc]) { nr += dr; nc += dc; }
    if (nr !== r || nc !== c) {
      s.grid[nr][nc] = cell; s.grid[r][c] = null;
      moves.push({ id: cell.id, from: [r, c], to: [nr, nc] });
    }
  }
  return moves;
}

export function rotateAt(s, r, c) {
  if (!canRotate(s, r, c)) return false;
  s.grid[r][c].r = (s.grid[r][c].r + 1) % 4;
  s.moves++;
  tickLoops(s);
  return true;
}

export function setGravity(s, dir) {
  if (dir === s.gravity) return [];
  s.gravity = dir;
  s.moves++;
  tickLoops(s);
  return settle(s);
}

export function toggleTime(s) {
  s.time = s.time === 'flow' ? 'frozen' : 'flow';
  s.moves++;
}

export function findKind(s, k) {
  for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) {
    const cell = s.grid[r][c];
    if (cell && cell.k === k) return [r, c];
  }
  return null;
}

// BFS desde la entrada siguiendo conexiones mutuas. Devuelve {seen:Set, parent:Map}.
export function explore(s) {
  const start = findKind(s, 's');
  const seen = new Set(), parent = new Map();
  if (!start) return { seen, parent, start };
  const key = (r, c) => r * 64 + c;
  const q = [start];
  seen.add(key(...start));
  while (q.length) {
    const [r, c] = q.shift();
    const m = maskOf(s.grid[r][c]);
    for (const d of DIRS) {
      if (!(m & d.bit)) continue;
      const nr = r + d.dr, nc = c + d.dc;
      if (nr < 0 || nc < 0 || nr >= s.rows || nc >= s.cols) continue;
      const nk = key(nr, nc);
      if (seen.has(nk)) continue;
      if (!(maskOf(s.grid[nr][nc]) & d.opp)) continue;
      seen.add(nk); parent.set(nk, key(r, c)); q.push([nr, nc]);
    }
  }
  return { seen, parent, start };
}

export function isSolved(s) {
  const ex = findKind(s, 'e');
  if (!ex) return false;
  return explore(s).seen.has(ex[0] * 64 + ex[1]);
}

export function solutionPath(s) {
  const ex = findKind(s, 'e');
  const { seen, parent } = explore(s);
  let k = ex[0] * 64 + ex[1];
  if (!seen.has(k)) return null;
  const path = [];
  while (k !== undefined) { path.push([Math.floor(k / 64), k % 64]); k = parent.get(k); }
  return path.reverse();
}

export function stateKey(s) {
  let out = s.gravity[0] + (s.time === 'flow' ? 'F' : 'Z');
  for (const row of s.grid) for (const c of row) {
    if (!c) out += '.';
    else if (c.k === 't' || c.k === 'o' || c.k === 'b') out += c.k + (c.sh === 'I' ? c.r % 2 : c.sh === 'X' ? 0 : c.r);
    else out += c.k;
  }
  return out;
}

// Acciones posibles desde un estado según las reglas activas del nivel.
export function actionsFor(s, rules = []) {
  const acts = [];
  if (s.time === 'flow') {
    for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) {
      const cell = s.grid[r][c];
      if (cell && ROTATABLE.has(cell.k)) acts.push({ type: 'rotate', r, c });
    }
  }
  const dirs = rules.includes('gravedad4') ? ['down', 'left', 'up', 'right'] : rules.includes('gravedad') ? ['down', 'up'] : [];
  for (const d of dirs) if (d !== s.gravity) acts.push({ type: 'gravity', dir: d });
  if (rules.includes('tiempo')) acts.push({ type: 'time' });
  return acts;
}

export function applyAction(s, a) {
  if (a.type === 'rotate') return rotateAt(s, a.r, a.c);
  if (a.type === 'gravity') return setGravity(s, a.dir);
  if (a.type === 'time') return toggleTime(s);
}

// Niveles solo de giro: Dijkstra sobre (celda, dirección de entrada) con coste = giros necesarios.
function solveRotationOnly(s0) {
  const ex = findKind(s0, 'e'), st = findKind(s0, 's');
  const key = (r, c, d) => (r * 64 + c) * 4 + d;
  const dist = new Map(), prev = new Map();
  const pq = [];
  const push = (cost, r, c, d, from, rot) => {
    const k = key(r, c, d);
    if (dist.has(k) && dist.get(k) <= cost) return;
    dist.set(k, cost); prev.set(k, { from, rot, r, c });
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
    if (!cell || !cell.sh) continue;
    const inBit = DIRS[din].bit;
    const opts = ROTATABLE.has(cell.k) ? [0, 1, 2, 3] : [0];
    for (const add of opts) {
      const m = rotMask(maskOf(cell), add);
      if (!(m & inBit)) continue;
      if (cell.k === 'e') return rebuild(k);
      DIRS.forEach((d, i) => {
        if (i === din || !(m & d.bit)) return;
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
      const cr = Math.floor(Math.floor(p.from / 4) / 64), cc = Math.floor(p.from / 4) % 64;
      for (let i = 0; i < p.rot; i++) acts.push({ type: 'rotate', r: cr, c: cc });
      cur = p.from;
    }
    return acts.reverse();
  }
}

// Búsqueda en anchura: devuelve la secuencia de acciones más corta o null.
export function solve(s0, rules = [], limit = 300000) {
  if (isSolved(s0)) return [];
  const simple = !rules.length && !s0.grid.some((row) => row.some((c) => c && (c.k === 'b' || MOBILE.has(c.k))));
  if (simple) {
    const acts = solveRotationOnly(s0);
    if (acts) {
      const t = cloneState(s0);
      acts.forEach((a) => applyAction(t, a));
      if (isSolved(t)) return acts;
    }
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
