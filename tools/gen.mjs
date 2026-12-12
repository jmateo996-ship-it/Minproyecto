// Búsqueda aleatoria de muros + posiciones iniciales que maximicen los cambios de gravedad necesarios.
import { parseLevel, cloneState, setGravity, togglePersp, isSolved, stateKey, MOBILE } from '../www/js/engine.js';

function rng(seed) { return () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }; }

export function gen({ persp = false, layerWalls = 0, target = 6, map, extras = [], gravity = 'down', dirs = ['down', 'left', 'up', 'right'], walls = 4, tries = 60, samples = 500, seed = 1 }) {
  const R = rng(seed);
  const tpl = parseLevel({ map, scramble: false, gravity });
  const pieces = [];
  for (let r = 0; r < tpl.rows; r++) for (let c = 0; c < tpl.cols; c++) {
    const cell = tpl.grid[r][c];
    if (cell && MOBILE.has(cell.k)) { pieces.push(cell); tpl.grid[r][c] = null; }
  }
  for (const k of extras) pieces.push({ k, sh: null, r: 0, id: 9000 + pieces.length });
  const targets = new Set();
  map.forEach((row, r) => row.trim().split(/\s+/).forEach((t, c) => { if (t[0] === 'o') targets.add(r * 64 + c); }));
  let best = null;
  for (let t = 0; t < tries; t++) {
    const s = cloneState(tpl);
    const voids = [];
    for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) if (!s.grid[r][c] && !targets.has(r * 64 + c)) voids.push([r, c]);
    for (let i = 0; i < walls; i++) { const j = Math.floor(R() * voids.length); const [r, c] = voids.splice(j, 1)[0]; s.grid[r][c] = { k: 'w', sh: null, r: 0, id: 8000 + i }; }
    for (let i = 0; i < layerWalls; i++) { const j = Math.floor(R() * voids.length); const [r, c] = voids.splice(j, 1)[0]; s.grid[r][c] = { k: 'w', sh: null, r: 0, ly: R() < 0.5 ? 'a' : 'b', id: 8500 + i }; }
    const free = [];
    for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) if (!s.grid[r][c]) free.push([r, c]);
    const tried = new Set();
    for (let k = 0; k < samples; k++) {
      const u = cloneState(s);
      const pick = [...free].sort(() => R() - 0.5).slice(0, pieces.length);
      pick.forEach(([r, c], i) => { u.grid[r][c] = { ...pieces[i] }; });
      const g = u.gravity; u.gravity = g === 'down' ? 'up' : 'down'; setGravity(u, g); u.moves = 0;
      const key = stateKey(u);
      if (tried.has(key) || isSolved(u)) continue; tried.add(key);
      let inPlace = 0;
      for (const id of targets) { const c = u.grid[Math.floor(id / 64)][id % 64]; if (c && c.k === 'o') inPlace++; }
      if (inPlace) continue;
      const d = bfs(u);
      const score = d ? -Math.abs(d - target) : -999;
      if (d && (!best || score > best.score)) best = { depth: d, s: u, score };
    }
  }
  function bfs(s0) {
    const seen = new Set([stateKey(s0)]);
    let fr = [s0], d = 0;
    while (fr.length && d < 20) {
      d++; const nx = [];
      for (const s of fr) for (const g of persp ? [...dirs, 'P'] : dirs) {
        if (g === s.gravity) continue;
        const t = cloneState(s); if (g === 'P') togglePersp(t); else setGravity(t, g);
        const k = stateKey(t); if (seen.has(k)) continue; seen.add(k);
        if (isSolved(t)) return d;
        nx.push(t);
      }
      fr = nx;
    }
    return 0;
  }
  if (best) {
    console.log('depth', best.depth);
    console.log(best.s.grid.map((row) => "'" + row.map((c) => !c ? '.   ' : c.k === 'k' || c.k === 'w' ? (c.k + (c.ly || '')).padEnd(4) : c.k === 'p' ? ('p' + c.pair + (c.ly || '')).padEnd(4) : (c.k + c.sh + c.r + (c.ly || '')).padEnd(4)).join(' ') + "',").join('\n'));
  }
  return best;
}

if (process.argv[2]) {
  const cfg = JSON.parse(await (await import('node:fs')).promises.readFile(process.argv[2], 'utf8'));
  gen(cfg);
}
