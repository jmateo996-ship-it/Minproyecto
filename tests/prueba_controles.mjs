// Modo prueba: retroceder, lista de escenarios, tomar el control (JUGAR) y devolverlo (AUTO). node tests/prueba_controles.mjs
import { createRequire } from 'module'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 960, height: 540 } });
const errs = []; page.on('pageerror', e => errs.push(e.message + '\n' + e.stack));
await page.goto('file://' + path.join(root, 'tests/build/prueba.html')); await page.waitForFunction(() => window.G && G.__ready);
const before = await page.evaluate(() => localStorage.getItem('ecodesal_v1'));
const res = [];
const run = async secs => { for (let k = 0; k < secs / 10; k++) { await page.evaluate(() => { for (let i = 0; i < 600; i++) G.game.update(1 / 60); }); await page.waitForTimeout(10); } };
// toque en un botón del panel (coordenadas reales de pantalla, como un dedo o el ratón)
const tapBtn = async id => { await page.waitForTimeout(60); const p = await page.evaluate(id => { const c = G.canvas.getBoundingClientRect(), q = G.Auto.rects.find(r => r.id === id); return { x: c.left + (q.x + q.w / 2) / G.VW * c.width, y: c.top + (q.y + q.h / 2) / G.VH * c.height }; }, id); await page.mouse.click(p.x, p.y); await page.evaluate(() => G.game.update(1 / 60)); };
await page.evaluate(() => G.Auto.start());
await run(240);
// ◀◀ reinicia la sala solo si se llevan más de 4 s en ella (si no, va a la anterior): esperar a ese caso
const settled = await page.evaluate(() => { const A = G.Auto; for (let i = 0; i < 60 * 240; i++) { const c = A.snaps[A.snapIdx], d = A.t - c.at; if (d > 4.5 && d < 60 && c.room === G.game.room.id && G.game.state === 'play') return true; G.game.update(1 / 60); } return false; });
res.push(['hay un escenario con más de 4 s jugados', settled]);
const s1 = await page.evaluate(() => ({ n: G.Auto.snaps.length, idx: G.Auto.snapIdx, room: G.game.room.id, rooms: G.Auto.snaps.map(s => s.room) }));
res.push(['guarda puntos de retroceso por sala (' + s1.n + ')', s1.n >= 3]);
// ◀◀ dos veces seguidas: reinicia la sala y luego va a la anterior
await tapBtn('rew'); let r = await page.evaluate(() => ({ room: G.game.room.id, idx: G.Auto.snapIdx, st: G.game.state }));
res.push(['◀◀ reinicia el escenario actual', r.idx === s1.idx && r.room === s1.rooms[s1.idx] && r.st === 'play']);
await tapBtn('rew'); r = await page.evaluate(() => ({ room: G.game.room.id, idx: G.Auto.snapIdx }));
res.push(['◀◀ otra vez va al escenario anterior', r.idx === s1.idx - 1 && r.room === s1.rooms[s1.idx - 1]]);
// lista: elegir el primer escenario
await tapBtn('list'); r = await page.evaluate(() => ({ st: G.game.state, n: G.game.menu && G.game.menu.items.length }));
res.push(['LISTA abre el menú de escenarios', r.st === 'menu' && r.n === s1.n]);
await page.waitForTimeout(80);
const it = await page.evaluate(() => { const m = G.game.menu, c = G.canvas.getBoundingClientRect(), q = m.rects.find(q => q.i === m.items.length - 1) || m.rects[m.rects.length - 2]; return { x: c.left + (q.x + q.w / 2) / G.VW * c.width, y: c.top + (q.y + q.h / 2) / G.VH * c.height, i: q.i }; });
await page.mouse.click(it.x, it.y); await page.evaluate(() => { G.game.update(1 / 60); G.game.update(1 / 60); });
r = await page.evaluate(() => ({ st: G.game.state, room: G.game.room.id, idx: G.Auto.snapIdx, on: G.Auto.on }));
res.push(['elegir en la lista salta a ese escenario', r.st === 'play' && r.on && r.room === s1.rooms[s1.n - 1 - it.i]]);
// tomar el control
await tapBtn('mode'); r = await page.evaluate(() => G.Auto.manual); res.push(['JUGAR te da el control', r]);
await run(1);
const key = async k => { await page.keyboard.down(k); await page.waitForTimeout(90); await page.keyboard.up(k); await page.waitForTimeout(90); };
for (let i = 0; i < 40 && await page.evaluate(() => G.game.state !== 'play' || G.game.fade > 0.05); i++) await key('Enter'); // pasar diálogos como un jugador
// medir siempre desde un sitio despejado (plaza segura, sin enemigos): donde pare el piloto puede haber un muro o un enemigo
await page.evaluate(() => { const g = G.game; for (const k in G.SCENES) g.save.flags['s:' + k] = 1; g.loadRoom('V3'); const b = g.bellPos(g.room), p = g.player; p.place(b.x - 8, b.y - 40); p.vx = p.vy = 0; p.hook = p.hang = null; p.hp = g.save.maxHp; });
await page.waitForTimeout(400);
const x0 = await page.evaluate(() => G.game.player.x);
await page.keyboard.down('ArrowRight'); await page.waitForTimeout(700); await page.keyboard.up('ArrowRight');
const x1 = await page.evaluate(() => G.game.player.x);
await page.waitForTimeout(500); const x2 = await page.evaluate(() => G.game.player.x);
res.push(['en modo JUGAR, tus controles mueven a Iru y el piloto no', x1 > x0 + 30 && Math.abs(x2 - x1) < 8]);
const esc = async () => { await page.keyboard.down('Escape'); await page.waitForTimeout(100); await page.keyboard.up('Escape'); await page.waitForTimeout(100); };
await esc();
r = await page.evaluate(() => ({ st: G.game.state, on: G.Auto.on })); res.push(['Esc en modo JUGAR abre la pausa (no sale)', r.st === 'menu' && r.on, r]);
await esc();
// devolver al piloto y que siga avanzando
await tapBtn('mode'); r = await page.evaluate(() => G.Auto.manual); res.push(['AUTO devuelve el control al piloto', r === false]);
const n0 = await page.evaluate(() => G.Auto.stats.rooms); await run(120); const n1 = await page.evaluate(() => G.Auto.stats.rooms);
res.push(['el piloto sigue avanzando tras retroceder y jugar', n1 > n0]);
await page.screenshot({ path: path.join(root, 'tests/shots/prueba_panel.png') });
// salir desde el menú de pausa en modo JUGAR
await tapBtn('mode'); await page.evaluate(() => { G.game.pauseMenu(); G.game.menu.items.find(i => i.label === 'Salir al título').action(); G.game.update(1 / 60); });
r = await page.evaluate(() => ({ st: G.game.state, on: G.Auto.on, auto: G.game.auto })); res.push(['salir al título apaga el modo prueba', r.st === 'title' && !r.on && !r.auto]);
const after = await page.evaluate(() => localStorage.getItem('ecodesal_v1'));
res.push(['la partida guardada normal no se toca', before === after]);
let bad = 0; for (const [n, ok, info] of res) { console.log(ok ? 'OK ' : 'FALLO', n, ok ? '' : JSON.stringify(info || '')); if (!ok) bad++; }
console.log(errs.length ? 'ERRORES: ' + errs.join('\n') : 'sin errores JS');
await b.close(); process.exit(bad || errs.length ? 1 : 0);
