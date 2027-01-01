// Mapa con dedos reales: solo se cierra con ✕, se amplía (pellizco, doble toque, +/−) y se arrastra. node tests/mapa.mjs
import { createRequire } from 'module'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const b = await chromium.launch(); let bad = 0; const chk = (n, ok, i = '') => { if (!ok) bad++; console.log(ok ? 'OK ' : 'FALLO', n, ok ? '' : JSON.stringify(i)); };
await Promise.all([['movil', 844, 390], ['tablet', 1024, 768]].map(async ([name, width, height]) => {
  const page = await (await b.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true })).newPage(); page.on('pageerror', e => chk(name + ' error JS', false, e.message));
  const cdp = await page.context().newCDPSession(page); await page.goto('file://' + path.join(root, 'game/dist/index.html')); await page.waitForFunction(() => window.G && G.__ready);
  await page.evaluate(() => { const g = G.game; g.newGame(); for (const k in G.SCENES) g.save.flags['s:' + k] = 1; for (const r of G.world.list) g.save.visited[r.id] = 1; g.respawnAtBell(); });
  const css = p => page.evaluate(p => { const r = G.canvas.getBoundingClientRect(); return { x: r.left + p.x / G.VW * r.width, y: r.top + p.y / G.VH * r.height }; }, p);
  const T = async (type, ...pts) => { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: await Promise.all(pts.map(async (p, id) => ({ ...await css(p), id }))) }); };
  const tap = async p => { await T('touchStart', p); await T('touchEnd'); await page.waitForTimeout(60); };
  // doble toque: los cuatro eventos se envían de golpe para que el ritmo no dependa de lo cargado que esté el equipo
  const dbl = async p => { const q = { ...await css(p), id: 0 }, ev = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? [q] : [] }); await Promise.all(['touchStart', 'touchEnd', 'touchStart', 'touchEnd'].map(ev)); await page.waitForTimeout(450); };
  const st = () => page.evaluate(() => ({ s: G.game.state, z: G.MapView.z, cx: G.MapView.cx, cy: G.MapView.cy, W: G.VW, H: G.VH }));
  const btn = id => page.evaluate(id => G.MapView.buttons().find(q => q.id === id), id);
  const { W, H } = await st(), mid = { x: W / 2, y: H / 2 };
  await tap(await page.evaluate(() => { const q = G.Touch.buttons.find(q => q.a === 'map'); return { x: q.x, y: q.y }; }));
  chk(name + ' el botón MAPA lo abre', (await st()).s === 'map');
  for (const p of [mid, { x: W * .2, y: H * .4 }, { x: 3, y: H - 3 }, { x: W * .7, y: H * .8 }]) { await tap(p); await page.waitForTimeout(380); }
  let s = await st(); chk(name + ' tocarlo no lo cierra', s.s === 'map' && s.z === 1, s); await page.screenshot({ path: path.join(root, 'tests/shots/mapa_' + name + '.png') });
  await dbl(mid); s = await st(); chk(name + ' doble toque amplía', s.z === 2.5, s); await dbl(mid); chk(name + ' doble toque vuelve', (await st()).z === 1);
  // pellizco: el punto del mapa entre los dedos no se mueve
  const c = { x: W * .4, y: H * .5 }, at = () => page.evaluate(c => G.MapView.at(c), c), n0 = await at();
  await T('touchStart', { x: c.x - 25, y: c.y }, { x: c.x + 25, y: c.y }); for (let d = 30; d <= 75; d += 5) await T('touchMove', { x: c.x - d, y: c.y }, { x: c.x + d, y: c.y }); await T('touchEnd');
  s = await st(); const n1 = await at(); chk(name + ' pellizco amplía ×3', Math.abs(s.z - 3) < .1 && s.s === 'map', s); chk(name + ' pellizco centrado en los dedos', Math.hypot(n1.x - n0.x, n1.y - n0.y) < .02, [n0, n1]);
  await T('touchStart', mid); for (let i = 1; i <= 8; i++) await T('touchMove', { x: mid.x - i * 10, y: mid.y }); await T('touchEnd'); const s2 = await st(); chk(name + ' arrastrar lo mueve', s2.cx > s.cx + .02 && s2.z === s.z, [s, s2]);
  await page.screenshot({ path: path.join(root, 'tests/shots/mapa_' + name + '_zoom.png') });
  for (let i = 0; i < 6; i++) await tap(await btn('out')); chk(name + ' − vuelve al mapa entero', (await st()).z === 1); for (let i = 0; i < 6; i++) await tap(await btn('in')); chk(name + ' + llega al máximo', (await st()).z === 4);
  const x = await btn('close'); await T('touchStart', x); await T('touchMove', { x: x.x - 120, y: x.y + 90 }); await T('touchEnd'); chk(name + ' soltar fuera de la ✕ no cierra', (await st()).s === 'map');
  await tap(x); await page.waitForTimeout(100); chk(name + ' la ✕ lo cierra', (await st()).s === 'play' && await page.evaluate(() => !Object.keys(G.Touch.ids).length && !G.Touch.stick));
  await page.evaluate(() => G.MapView.open()); chk(name + ' se reabre entero', (await st()).z === 1); await page.evaluate(() => G.backPressed()); chk(name + ' botón atrás lo cierra', (await st()).s === 'play');
  // ratón y rueda (la demo en ordenador)
  await page.evaluate(() => G.MapView.open()); const m = await css(mid); await page.mouse.move(m.x, m.y); await page.mouse.wheel(0, -400); await page.waitForTimeout(60); chk(name + ' la rueda amplía', (await st()).z > 1.5);
  const cx = await css(x); await page.mouse.click(cx.x, cx.y); chk(name + ' clic en ✕ cierra', (await st()).s === 'play');
}));
await b.close(); process.exit(bad ? 1 : 0);
