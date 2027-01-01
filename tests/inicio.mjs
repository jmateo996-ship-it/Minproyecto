// Menú de inicio con toques reales: cada opción abre, dibuja sin errores y se puede volver. node tests/inicio.mjs
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), b = await chromium.launch(); let bad = 0;
const chk = (n, ok, i = '') => { if (!ok) bad++; console.log(ok ? 'OK ' : 'FALLO', n, ok ? '' : JSON.stringify(i)); };
const run = async (name, file, sandbox, saved, auto) => {
  const page = await (await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  const open = async () => {
    if (!sandbox) { await page.goto('file://' + path.join(root, file)); await page.waitForFunction(() => window.G && G.__ready); return page; }
    await page.setContent('<meta name="viewport" content="width=device-width"><body style="margin:0"><iframe id="i" sandbox="allow-scripts" style="border:0;width:844px;height:390px"></iframe>');
    await page.evaluate(h => { document.getElementById('i').srcdoc = h; }, fs.readFileSync(path.join(root, file), 'utf8')); await page.waitForTimeout(300); const f = page.frames()[1]; await f.waitForFunction(() => window.G && G.__ready); return f;
  };
  let f = await open(); if (saved) { await f.evaluate(() => { G.game.newGame(); G.game.respawnAtBell(); G.game.writeSave(); }); f = await open(); }
  const st = () => f.evaluate(() => ({ s: G.game.state, t: G.game.menu && G.game.menu.title, room: !!G.game.room }));
  const tap = async label => { await page.waitForTimeout(80); const c = await f.evaluate(l => { const m = G.game.menu, r = m.rects.find(r => l === null ? r.back : m.items[r.i] && [].concat(m.items[r.i].label).join().startsWith(l)), q = G.canvas.getBoundingClientRect(); return r && [q.left + (r.x + r.w / 2) / G.VW * q.width, q.top + (r.y + r.h / 2) / G.VH * q.height]; }, label); if (!c) return chk(name + ' existe ' + label, false); await page.touchscreen.tap(...c); await page.waitForTimeout(150); };
  await tap('Opciones'); let s = await st(); chk(name + ' Opciones abre', s.s === 'menu' && s.t === 'Opciones' && !errs.length, [s, errs[0]]); if (name === 'juego') await page.screenshot({ path: path.join(root, 'tests/shots/inicio_opciones.png') });
  await tap('Ahorro'); await tap('Música'); await tap(null); s = await st(); chk(name + ' Opciones vuelve al título', s.s === 'title', s);
  await tap('Créditos'); s = await st(); chk(name + ' Créditos abre', s.s === 'credits', s); await page.waitForTimeout(1100); await page.touchscreen.tap(400, 200); await page.waitForTimeout(150); chk(name + ' Créditos vuelve', (await st()).s === 'title');
  for (const [l, t] of [['Cómo se juega', 'Controles'], ['Novedades', 'Novedades']]) { await tap(l); s = await st(); chk(name + ' ' + l + ' abre', s.s === 'menu' && s.t === t, s); await tap(null); chk(name + ' ' + l + ' vuelve', (await st()).s === 'title'); }
  chk(name + ' novedades vistas', sandbox || await f.evaluate(() => !G.game.menu.items.find(i => i.label === 'Novedades').badge));
  if (saved && !auto) { await tap('Desafíos'); s = await st(); chk(name + ' Desafíos desde la portada', s.t === 'Desafíos' && s.room, s); f = await open(); }
  chk(name + ' teclado por el menú', await f.evaluate(() => { const g = G.game, I = G.Input, seen = new Set(), n = g.menu.items.length; for (const k of ['down', 'right', 'down', 'left', 'down', 'right', 'down', 'up', 'up', 'up', 'up']) { I.keys = {}; g.update(1 / 60); I.keys = { [k]: 1 }; g.update(1 / 60); if (g.menu.sel < 0 || g.menu.sel >= n) return false; seen.add(g.menu.sel); } I.keys = {}; g.update(1 / 60); return seen.size > 3 && g.menu.sel === 0; }));
  if (!auto) chk(name + ' sin modo prueba', await f.evaluate(() => !G.Auto && !G.game.menu.items.some(i => /prueba/i.test(i.label))));
  else { await tap('Modo prueba'); await page.waitForTimeout(600); chk(name + ' Modo prueba arranca', await f.evaluate(() => G.Auto.on)); }
  if (auto && saved) { // salir del modo prueba y tocar Opciones no debe pisar la partida guardada
    await f.evaluate(() => { const v = JSON.parse(localStorage.getItem('ecodesal_v1')); v.salt = 777; localStorage.setItem('ecodesal_v1', JSON.stringify(v)); for (let i = 0; i < 1800; i++) G.game.update(1 / 60); G.Auto.stop(); });
    await tap('Opciones'); await tap('Ahorro'); await tap(null); chk(name + ' el modo prueba no pisa la partida', await f.evaluate(() => JSON.parse(localStorage.getItem('ecodesal_v1')).salt === 777));
  }
  f = await open(); if (saved) { await tap('Continuar'); s = await st(); chk(name + ' Continuar entra en la partida', s.s === 'play' && s.room, s); f = await open(); }
  await tap('Nueva partida'); if (saved) await tap('Sí'); s = await st(); chk(name + ' Nueva partida arranca', s.s === 'intro', s);
  for (let i = 0; i < 12 && (await st()).s === 'intro'; i++) { await page.waitForTimeout(650); await page.touchscreen.tap(400, 200); } await page.waitForTimeout(200); s = await st(); chk(name + ' se llega a jugar', ['play', 'dialog'].includes(s.s) && s.room, s);
  chk(name + ' sin errores JS', !errs.length, errs.slice(0, 2)); await page.close();
};
await Promise.all([run('juego', 'game/dist/index.html', false, false), run('juego con partida', 'game/dist/index.html', false, true), run('pruebas con partida', 'tests/build/prueba.html', false, true, true), run('demo', 'demo/index.html', false, false), run('demo en marco', 'demo/index.html', true, false)]);
await b.close(); process.exit(bad ? 1 : 0);
