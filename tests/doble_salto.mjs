// Doble salto con gestos reales del pulgar (táctil) y con teclado. node tests/doble_salto.mjs
import { createRequire } from 'module'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 960, height: 540 }, hasTouch: true });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + path.join(root, 'game/dist/index.html')); await page.waitForFunction(() => window.G && G.__ready);
await page.evaluate(() => { const g = G.game; g.newGame(); g.respawnAtBell(); for (const k in G.SCENES) g.save.flags['s:' + k] = 1; });
// pasos: [fotogramas, dx, dy] relativos al primer toque; 'up' levanta el dedo; 'same' = todos los movimientos en un solo fotograma
const run = (steps, o = {}) => page.evaluate(({ steps, o }) => {
  const g = G.game, p = g.player, c = G.canvas, r = c.getBoundingClientRect(), X = 100, Y = G.VH - 90;
  const T = (type, x, y) => { const t = new Touch({ identifier: 9, target: c, clientX: r.left + x / G.VW * r.width, clientY: r.top + y / G.VH * r.height }); c.dispatchEvent(new TouchEvent(type, { changedTouches: [t], cancelable: true, bubbles: true })); };
  const step = () => { G.FX.hitstop = 0; g.enemies = []; g.update(1 / 60); top = Math.min(top, p.y); if (p.vy < pv - 100 && !p.onGround) jumps++; pv = p.vy; };
  g.save.ab.djump = o.no ? undefined : 1; g.state = 'play'; g.menu = null; G.Input.keys = {};
  g.opts.ctrl = o.ctrl || 0.7; G.Touch.layout();
  let top = 1e9, jumps = 0, pv = 0; for (let i = 0; i < 90; i++) step(); // aterrizar
  const y0 = p.y; top = p.y; jumps = 0; pv = p.vy;
  let x = 0, y = 0, held = false;
  for (const s of steps) {
    if (s[0] === 'key') { G.Input.keys.jump = s[1]; for (let i = 0; i < s[2]; i++) step(); continue; }
    if (s[0] === 'up') { T('touchend', X + x, Y + y); held = false; for (let i = 0; i < s[1]; i++) step(); continue; }
    if (!held) { x = y = 0; T('touchstart', X, Y); held = true; }
    const [n, tx, ty] = s, x0 = x, yy = y;
    if (!n) { x = tx; y = ty; T('touchmove', X + x, Y + y); continue; }
    for (let i = 1; i <= n; i++) { x = x0 + (tx - x0) * i / n; y = yy + (ty - yy) * i / n; T('touchmove', X + x, Y + y); step(); }
  }
  for (let i = 0; i < 25; i++) step();
  if (held) T('touchend', X + x, Y + y); G.Input.keys = {};
  for (let i = 0; i < 80; i++) step();
  return { jumps, tiles: +((y0 - top) / 32).toFixed(1) };
}, { steps, o });
const C = [
  ['teclado: dos pulsaciones', 2, [['key', true, 8], ['key', false, 4], ['key', true, 14]]],
  ['volver al centro y subir', 2, [[4, 0, -40], [10, 0, -40], [5, 0, 5], [5, 0, -40]]],
  ['bajar un poco y subir', 2, [[4, 0, -40], [10, 0, -40], [3, 0, -26], [3, 0, -40]]],
  ['empujón largo, bajar un poco y subir', 2, [[5, 0, -75], [9, 0, -75], [3, 0, -60], [3, 0, -76]]],
  ['en diagonal, bajar un poco y subir', 2, [[4, 30, -34], [10, 30, -34], [3, 32, -20], [3, 32, -36]]],
  ['gesto rápido (llega a un saliente de 5)', 2, [[3, 0, -40], [3, 0, -40], [3, 0, -26], [3, 0, -40]], { min: 5 }],
  ['levantar el pulgar y volver a empujar', 2, [[4, 0, -40], [8, 0, -40], ['up', 4], [3, 0, -30]]],
  ['bajar y subir dentro de un fotograma', 2, [[4, 0, -40], [10, 0, -40], [0, 0, 0], [0, 0, -40]]],
  ['controles grandes, bajar un poco y subir', 2, [[4, 0, -60], [10, 0, -60], [3, 0, -46], [3, 0, -60]], { ctrl: 1 }],
  ['pulgar quieto con temblor: un solo salto', 1, [[4, 0, -40], [3, 0, -37], [3, 1, -42], [3, 0, -37], [3, 0, -41]]],
  ['toque corto sigue siendo salto bajo', 1, [[2, 0, -30], ['up', 30]], { max: 2.5 }],
  ['sin la habilidad: un solo salto', 1, [[4, 0, -40], [10, 0, -40], [5, 0, 5], [5, 0, -40]], { no: 1 }]
];
let bad = 0;
for (const [n, want, steps, o = {}] of C) { const r = await run(steps, o); const ok = r.jumps === want && r.tiles >= (o.min || 0) && r.tiles <= (o.max || 99); if (!ok) bad++; console.log(ok ? 'OK ' : 'FALLO', n, JSON.stringify(r)); }
// salida real que exige doble salto: V3 → V5, con el gesto del pulgar desde cada plataforma bajo la puerta
const gate = await page.evaluate(() => {
  const g = G.game, c = G.canvas, r = c.getBoundingClientRect(), out = []; g.opts.ctrl = 0.7; G.Touch.layout();
  const T = (type, x, y) => { const t = new Touch({ identifier: 9, target: c, clientX: r.left + x / G.VW * r.width, clientY: r.top + y / G.VH * r.height }); c.dispatchEvent(new TouchEvent(type, { changedTouches: [t], cancelable: true, bubbles: true })); };
  const l = G.world.links.find(l => l.gate === 'djump'), rooms = G.world.list.filter(q => q.id === l.a || q.id === l.b), room = rooms.find(q => q.doors.some(d => d.side === 'U' && d.link === l));
  const d = room.doors.find(d => d.link === l), ox = d.idx * 24 + 10;
  const tryIt = (dj, x, y) => {
    g.loadRoom(room.id); g.save.ab.djump = dj; g.player.place(x, y); g.player.vx = 0; g.player.vy = 0; G.FX.hitstop = 0;
    const st = () => { g.enemies = []; g.player.hp = 5; if (g.dialog) g.dialog.onEnd(); g.update(1 / 60); };
    for (let i = 0; i < 20; i++) st();
    if (!g.player.onGround) return null;
    const goal = ox * 32 + 40, X = 100, Y = 270; let top = 1e9; T('touchstart', X, Y);
    for (let i = 0; i < 80; i++) {
      const side = g.player.x < goal - 6 ? 1 : g.player.x > goal + 6 ? -1 : 0;
      const dy = i < 5 ? -8 * (i + 1) : i < 11 ? -40 : i < 14 ? -26 : -40; T('touchmove', X + side * 20, Y + dy); st();
      if (g.room.id === room.id && g.player.onGround && i > 8) top = Math.min(top, g.player.y);
      if (g.room.id !== room.id) { top = -99; break; }
    }
    T('touchend', X, Y); return Math.round(top / 32 * 10) / 10;
  };
  const gen = (g.loadRoom(room.id), g.room.gen);
  for (let y = 5; y < 14; y++) for (let x = Math.max(1, ox - 6); x < ox + 9; x++) if (gen.t[y * gen.W + x] && !gen.t[(y - 1) * gen.W + x] && !gen.t[(y - 2) * gen.W + x]) { const px = x * 32 + 8, py = y * 32 - 42; const a = tryIt(1, px, py), b = tryIt(undefined, px, py); if (a !== null) out.push({ x, y, con: a, sin: b }); }
  return { room: room.id, ox, out };
});
const okGate = gate.out.some(o => o.con < 3) && !gate.out.some(o => o.sin < 3); if (!okGate) bad++;
console.log(okGate ? 'OK ' : 'FALLO', 'salida ' + gate.room + ': se alcanza con doble salto (también adelantado) y no sin él', JSON.stringify(gate.out));
console.log(errs.length ? 'ERRORES: ' + errs.join('\n') : 'sin errores JS');
await b.close(); process.exit(bad || errs.length ? 1 : 0);
