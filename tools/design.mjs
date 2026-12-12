// Herramienta de diseño: dado un mapa "resuelto" con piezas móviles en su sitio final,
// prueba todas las posiciones iniciales de esas piezas y muestra las que exigen más cambios de gravedad.
import { parseLevel, cloneState, setGravity, isSolved, stateKey, MOBILE } from '../www/js/engine.js';

export function design({ map, extras = [], gravity = 'down', dirs = ['down', 'left', 'up', 'right'], top = 3, maxPieces }) {
  const base = parseLevel({ map, scramble: false, gravity });
  // Saca las piezas móviles del mapa
  const pieces = [];
  for (let r = 0; r < base.rows; r++) for (let c = 0; c < base.cols; c++) {
    const cell = base.grid[r][c];
    if (cell && MOBILE.has(cell.k)) { pieces.push(cell); base.grid[r][c] = null; }
  }
  for (const k of extras) pieces.push({ k, sh: null, r: 0, id: 9000 + pieces.length });
  const voids = [];
  for (let r = 0; r < base.rows; r++) for (let c = 0; c < base.cols; c++) if (!base.grid[r][c]) voids.push([r, c]);
  const results = new Map();
  const place = (i, s) => {
    if (i === pieces.length) {
      const t = cloneState(s); t.gravity = gravity;
      // estable bajo la gravedad inicial
      const before = stateKey(t);
      setGravityNoCount(t);
      if (stateKey(t) !== before) return;
      if (isSolved(t)) return;
      const k = stateKey(t);
      if (results.has(k)) return;
      results.set(k, { s: t, depth: bfs(t) });
      return;
    }
    for (const [r, c] of voids) {
      if (s.grid[r][c]) continue;
      s.grid[r][c] = { ...pieces[i] };
      place(i + 1, s);
      s.grid[r][c] = null;
    }
  };
  function setGravityNoCount(t) { const g = t.gravity; t.gravity = g === 'down' ? 'up' : 'down'; setGravity(t, g); t.moves = 0; }
  function bfs(s0) {
    const seen = new Set([stateKey(s0)]);
    let fr = [s0], d = 0;
    while (fr.length) {
      d++; const nx = [];
      for (const s of fr) for (const g of dirs) {
        if (g === s.gravity) continue;
        const t = cloneState(s); setGravity(t, g);
        const k = stateKey(t); if (seen.has(k)) continue; seen.add(k);
        if (isSolved(t)) return d;
        nx.push(t);
      }
      fr = nx;
    }
    return 0;
  }
  place(0, base);
  const best = [...results.values()].filter((x) => x.depth > 0).sort((a, b) => b.depth - a.depth).slice(0, top);
  for (const b of best) {
    console.log('depth', b.depth);
    console.log(b.s.grid.map((row) => row.map((c) => !c ? '.  ' : c.k === 'k' || c.k === 'w' ? c.k + '  ' : c.k + c.sh + c.r).join(' ')).join('\n'));
  }
  return best;
}
