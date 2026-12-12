// Generador de niveles de giro: camino aleatorio desde el farol hasta la puerta, con puentes,
// portales, llave + verja, recuerdos anclados y señuelos. Se queda con el de mayor dificultad
// (número mínimo de giros) que cumpla las condiciones pedidas.
//   node tools/rotgen.mjs '{"rows":7,"cols":6,"len":16,"portals":1,"key":true,"seeds":400,"target":20}'
import { parseLevel, solve, SHAPES, rotMask, DIRS } from '../www/js/engine.js';

function rng(seed) { return () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }; }

function shapeFor(mask) {
  for (const sh of ['D', 'I', 'L', 'T', 'X']) for (let r = 0; r < 4; r++) if (rotMask(SHAPES[sh][0], r) === mask) return sh + r;
  return null;
}

export function make(o, seed) {
  const R = rng(seed);
  const { rows, cols } = o;
  const G = Array.from({ length: rows }, () => Array(cols).fill(null)); // { mask, kind, ... }
  const inb = (r, c) => r >= 0 && c >= 0 && r < rows && c < cols;
  const free = (r, c) => inb(r, c) && !G[r][c];
  // Farol en un borde
  let r = Math.floor(R() * rows), c = Math.floor(R() * cols);
  if (o.startTop) { r = 0; }
  G[r][c] = { mask: 0, kind: 's' };
  const path = [[r, c]];
  let portalsLeft = o.portals || 0, pairN = 1, bridges = 0;
  let lastDir = -1;
  for (let step = 0; step < o.len * 3 && path.length < o.len; step++) {
    const opts = [0, 1, 2, 3].filter((d) => d !== (lastDir + 2) % 4 || lastDir < 0).sort(() => R() - 0.5);
    // Portal: el camino entra y reaparece lejos, en la misma dirección
    if (portalsLeft && path.length > 3 && R() < 0.25) {
      const d = opts[0], D = DIRS[d];
      const pr = r + D.dr, pc = c + D.dc;
      if (free(pr, pc)) {
        const cand = [];
        for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
          if (!free(i, j) || Math.abs(i - pr) + Math.abs(j - pc) < 4) continue;
          if (free(i + D.dr, j + D.dc)) cand.push([i, j]);
        }
        if (cand.length) {
          const [qr, qc] = cand[Math.floor(R() * cand.length)];
          G[r][c].mask |= D.bit;
          G[pr][pc] = { kind: 'p', pair: pairN };
          G[qr][qc] = { kind: 'p', pair: pairN };
          pairN++; portalsLeft--;
          r = qr + D.dr; c = qc + D.dc;
          G[r][c] = { mask: D.opp, kind: 't' };
          path.push([pr, pc], [qr, qc], [r, c]);
          lastDir = d;
          continue;
        }
      }
    }
    let moved = false;
    for (const d of opts) {
      const D = DIRS[d];
      const nr = r + D.dr, nc = c + D.dc;
      if (free(nr, nc)) {
        G[r][c].mask |= D.bit;
        G[nr][nc] = { mask: D.opp, kind: 't' };
        r = nr; c = nc; path.push([r, c]); lastDir = d; moved = true; break;
      }
      // Puente: cruzar en perpendicular una recta ya hecha
      if (o.bridges && inb(nr, nc) && G[nr][nc] && G[nr][nc].kind === 't' && !G[nr][nc].bridge) {
        const m = G[nr][nc].mask, along = D.bit | D.opp;
        const fr = nr + D.dr, fc = nc + D.dc;
        if ((m === 5 || m === 10) && (m & along) === 0 && free(fr, fc) && R() < 0.7) {
          G[r][c].mask |= D.bit;
          G[nr][nc].bridge = true;
          G[fr][fc] = { mask: D.opp, kind: 't' };
          r = fr; c = fc; path.push([nr, nc], [r, c]); lastDir = d; moved = true; bridges++; break;
        }
      }
    }
    if (!moved) break;
  }
  if (path.length < o.len) return null;
  if (o.portals && portalsLeft) return null;
  if (o.bridges && bridges < o.bridges) return null;
  G[r][c].kind = 'e';
  // Llave: rama lateral desde una curva del camino; la verja va más adelante.
  if (o.key) {
    const idx = [];
    path.forEach(([pr, pc], i) => {
      const cell = G[pr][pc];
      if (i < 2 || i > path.length * 0.6 || cell.kind !== 't' || cell.bridge) return;
      const sh = shapeFor(cell.mask);
      if (!sh || sh[0] !== 'L') return;
      idx.push(i);
    });
    let placed = false;
    for (const i of idx.sort(() => R() - 0.5)) {
      const [pr, pc] = path[i];
      const [qr, qc] = path[i - 1];
      const inD = DIRS.findIndex((d) => qr === pr + d.dr && qc === pc + d.dc);
      const outD = [0, 1, 2, 3].find((d) => d !== inD && (G[pr][pc].mask & DIRS[d].bit));
      const kd = (outD + 2) % 4; // opuesta a la salida: forma curva con la entrada
      const kr = pr + DIRS[kd].dr, kc = pc + DIRS[kd].dc;
      if (!free(kr, kc)) continue;
      // Rama de 1 o 2 casillas hasta la llave
      let br = kr, bc = kc, back = DIRS[kd].opp;
      if (o.keyLen === 2) {
        const turn = [0, 1, 2, 3].filter((d) => d !== kd && d !== (kd + 2) % 4).sort(() => R() - 0.5);
        const d2 = turn.find((d) => free(kr + DIRS[d].dr, kc + DIRS[d].dc));
        if (d2 == null) continue;
        G[kr][kc] = { mask: back | DIRS[d2].bit, kind: 't' };
        br = kr + DIRS[d2].dr; bc = kc + DIRS[d2].dc; back = DIRS[d2].opp;
      }
      G[br][bc] = { mask: back, kind: 'y' };
      // Verja en una casilla del camino posterior
      const later = path.map((p, j) => j).filter((j) => j > i + 1 && j < path.length - 1 && G[path[j][0]][path[j][1]].kind === 't' && !G[path[j][0]][path[j][1]].bridge);
      if (!later.length) return null;
      const j = later[Math.floor(R() * later.length)];
      G[path[j][0]][path[j][1]].kind = 'g';
      placed = true;
      break;
    }
    if (!placed) return null;
  }
  // Recuerdos anclados
  for (const [pr, pc] of path) {
    const cell = G[pr][pc];
    if (cell.kind === 't' && !cell.bridge && R() < (o.fixed || 0)) cell.kind = 'f';
  }
  // Relleno: señuelos, niebla y vacío
  const deco = o.decoys || ['L', 'L', 'I', 'T', 'I', 'L', 'T'];
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    if (G[i][j]) continue;
    const x = R();
    if (x < (o.walls ?? 0.15)) G[i][j] = { kind: 'w' };
    else if (x < (o.walls ?? 0.15) + (o.empty ?? 0.2)) G[i][j] = null;
    else G[i][j] = { kind: 't', sh: deco[Math.floor(R() * deco.length)] + Math.floor(R() * 4) };
  }
  const tok = (cell) => {
    if (!cell) return '.';
    if (cell.kind === 'w') return 'w';
    if (cell.kind === 'p') return 'p' + cell.pair;
    if (cell.sh) return 't' + cell.sh;
    if (cell.bridge) return (cell.kind === 'f' ? 'f' : 't') + 'P0';
    return cell.kind + shapeFor(cell.mask);
  };
  return G.map((row) => row.map(tok).map((t) => t.padEnd(3)).join(' ').trimEnd());
}

function mapWithout(map, re, rep) { return map.map((row) => row.replace(re, rep)); }

export function search(o) {
  let best = null;
  for (let sd = o.seed || 1; sd < (o.seed || 1) + (o.seeds || 200); sd++) {
    const map = make(o, sd);
    if (!map) continue;
    const def = { map, seed: o.levelSeed || sd };
    let sol;
    try { sol = solve(parseLevel(def), [], 50000); } catch (e) { continue; }
    if (!sol) continue;
    // Las novedades deben ser imprescindibles
    if (o.portals && solve(parseLevel({ map: mapWithout(map, /p\d/g, 'w '), seed: def.seed }), [], 50000)) continue;
    if (o.key && solve(parseLevel({ map: mapWithout(map, /g([A-Z]\d)/g, 'w  '), seed: def.seed }), [], 50000)) continue;
    const score = -Math.abs(sol.length - o.target);
    if (!best || score > best.score) best = { score, par: sol.length, map, seed: def.seed };
    if (score === 0 && o.firstHit) break;
  }
  if (best) {
    console.log(`// par=${best.par} seed=${best.seed}`);
    console.log(best.map.map((r) => `          '${r}',`).join('\n'));
  } else console.log('nada');
  return best;
}

if (process.argv[2]) search(JSON.parse(process.argv[2]));
