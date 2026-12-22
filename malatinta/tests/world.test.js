// Test del mundo: node tests/world.test.js
const path = require('path');
globalThis.G = {};
for (const f of ['00_core.js', '01_world_data.js', '03_world.js']) require(path.join(__dirname, '../game/src', f));
const G = globalThis.G, T = G.TT;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FALLO:', m); } };

const W = G.buildWorld();
ok(W.list.length >= 45, 'deben ser al menos 45 salas, hay ' + W.list.length);
const prog = G.solveProgression();
console.log('Orden de habilidades:', prog.order.join(' -> '));
ok(prog.all, 'salas inalcanzables: ' + W.list.filter(r => !prog.reached.includes(r.id)).map(r => r.id));
ok(['dash', 'djump', 'slam', 'hook', 'deep', 'key'].every(a => prog.have.includes(a)), 'faltan habilidades');
// orden esperado
const idx = a => prog.order.findIndex(s => s.startsWith(a + '@'));
ok(idx('dash') < idx('djump') && idx('djump') < idx('hook') && idx('hook') < idx('slam') && idx('slam') < idx('deep') && idx('deep') < idx('key'), 'orden de progresión inesperado');

// alcanzabilidad dentro de cada sala (todas las puertas abiertas, salto doble disponible)
function analyse(room, djump) {
  const g = G.genRoom(room), { W: w, H: h, t } = g;
  const get = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? T.EMPTY : t[y * w + x];
  const open = v => v === T.EMPTY || v === T.PLAT || v === T.SILENT || v === T.SPIKE || v === T.CRYSTAL || v === T.CRACK || v === T.SALVIVA || v === T.SEAL;
  const body = (x, r) => open(get(x, r - 1)) && open(get(x, r - 2));
  const sup = (x, r) => { const v = get(x, r); return v === T.SOLID || v === T.PLAT || v === T.SILENT; };
  const ringStand = new Set(g.rings.map(rg => Math.floor(rg.x / 32) + ',' + (Math.floor(rg.y / 32) + 2)));
  const stand = (x, r) => r >= 0 && r < h && x >= 0 && x < w && body(x, r) && (sup(x, r) || ringStand.has(x + ',' + r));
  const fall = (x, r) => { for (let y = r; y < h + 2; y++) { if (!open(get(x, y - 1))) return null; if (y >= h) return [x, h]; if (stand(x, y)) return [x, y]; } return null; };
  const key = (x, r) => x + ',' + r;
  function reach(starts) {
    const seen = new Set(), q = [];
    for (const s of starts) if (s) { seen.add(key(...s)); q.push(s); }
    const MAXUP = djump ? 6 : 3, MAXDX = djump ? 8 : 5;
    while (q.length) {
      const [x, r] = q.shift();
      if (r >= h || r < 0) continue; // salió
      const push = p => { if (p && !seen.has(key(...p))) { seen.add(key(...p)); q.push(p); } };
      for (const dx of [-1, 1]) { if (stand(x + dx, r)) push([x + dx, r]); else if (body(x + dx, r)) push(fall(x + dx, r)); }
      // saltos
      let top = r; while (top > r - MAXUP - 2 && open(get(x, top - 3)) ) top--;
      for (let rr = r - 1; rr >= r - MAXUP && rr >= top; rr--) {
        for (let dx = -MAXDX; dx <= MAXDX; dx++) {
          const nx = x + dx; if (nx < 0 || nx >= w) continue;
          let clear = true; const s = Math.sign(dx);
          for (let xx = x; xx !== nx; xx += s) if (!body(xx + s, rr) && !(open(get(xx + s, rr - 1)) && open(get(xx + s, rr - 2)))) { clear = false; break; }
          if (!clear) continue;
          if (stand(nx, rr)) push([nx, rr]); else if (body(nx, rr)) { const f = fall(nx, rr); if (f) push(f); }
          if (rr <= 1) push([nx, -1]); // salida superior
        }
      }
      // salto desde la misma fila lateral
      for (let dx = -MAXDX; dx <= MAXDX; dx++) { const nx = x + dx; if (nx < 0 || nx >= w) continue; if (body(nx, r) && body(nx, r - 1)) { const f = fall(nx, r); if (f) push(f); } }
    }
    return seen;
  }
  // puntos de entrada/salida por puerta
  const doors = room.doors.map(d => {
    if (d.side === 'L' || d.side === 'R') {
      const fy = (d.idx + 1) * 14 - 2, x = d.side === 'L' ? 1 : w - 2;
      return { d, entry: [[x, fy]], exits: [key(x, fy)] };
    }
    const ox = d.idx * 24 + 10;
    if (d.side === 'U') return { d, entry: [0, 1, 2].map(i => fall(ox + i, 1)), exits: [0, 1, 2].map(i => key(ox + i, -1)) };
    return { d, entry: [[ox - 1, g.floorRow], [ox + 3, g.floorRow]], exits: [0, 1, 2].map(i => key(ox + i, h)) };
  });
  const problems = [];
  for (const A of doors) {
    const s = reach(A.entry);
    for (const B of doors) {
      if (A === B) continue;
      if (!B.exits.some(e => s.has(e))) problems.push(A.d.side + A.d.idx + '->' + B.d.side + B.d.idx + ' (' + B.d.to + ')');
    }
  }
  return problems;
}
for (const r of W.list) {
  const p = analyse(r, true);
  ok(p.length === 0, 'sala ' + r.id + ' puertas inalcanzables: ' + p.join(', '));
}
for (const r of W.list.filter(r => r.biome === 'V' || r.biome === 'C')) {
  const gated = new Set(r.doors.filter(d => d.link.gate === 'djump' || d.link.gate === 'hook').map(d => d.to));
  const p = analyse(r, false).filter(s => !gated.has(s.match(/\((\w+)\)/)[1]));
  ok(p.length === 0, 'sala ' + r.id + ' (sin salto doble) inalcanzable: ' + p.join(', '));
}
// celdas de pie para colocar objetos
for (const r of W.list) ok(G.genRoom(r).stand.filter(s => s.floor).length > 5, 'sala ' + r.id + ' sin suelo útil');
console.log(fails ? fails + ' fallos' : 'OK: mundo válido (' + W.list.length + ' salas, ' + W.links.length + ' conexiones)');
process.exit(fails ? 1 : 0);
