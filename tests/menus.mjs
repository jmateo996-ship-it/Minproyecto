// Todas las ventanas se cierran con ✕ tocando con el dedo, con 0, 1 y 20 ecos. node tests/menus.mjs
import { createRequire } from 'module'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), b = await chromium.launch(); let bad = 0;
const chk = (n, ok, i = '') => { if (!ok) bad++; console.log(ok ? 'OK ' : 'FALLO', n, ok ? '' : JSON.stringify(i)); };
await Promise.all([['movil', 844, 390], ['tablet', 1024, 768]].map(async ([name, width, height]) => {
  const page = await (await b.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true })).newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
  const cdp = await page.context().newCDPSession(page); await page.goto('file://' + path.join(root, 'game/dist/index.html')); await page.waitForFunction(() => window.G && G.__ready);
  await page.evaluate(() => { const g = G.game; g.newGame(); for (const k in G.SCENES) g.save.flags['s:' + k] = 1; g.respawnAtBell(); });
  const css = p => page.evaluate(p => { const r = G.canvas.getBoundingClientRect(); return { x: r.left + p.x / G.VW * r.width, y: r.top + p.y / G.VH * r.height }; }, p);
  const T = async (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ ...await css(p), id: 1 }] : [] });
  const tap = async p => { await T('touchStart', p); await T('touchEnd'); await page.waitForTimeout(90); };
  const st = () => page.evaluate(() => ({ s: G.game.state, t: G.game.menu && (G.game.menu.title || G.game.menu.card && 'ficha'), scroll: G.game.menu && G.game.menu.scroll }));
  const x = async () => { const p = await page.evaluate(() => { const r = G.game.menu.rects.find(r => r.back); return r && r.w >= 44 && { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }); if (!p) return chk(name + ' hay ✕ grande', false, await st()); await tap(p); };
  const row = async l => { const p = await page.evaluate(l => { const m = G.game.menu, r = m.rects.find(r => !r.back && String(m.items[r.i].label).startsWith(l)); return r && { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }, l); if (!p) return chk(name + ' fila ' + l, false); await tap(p); };
  for (const n of [0, 1, 20]) {
    await page.evaluate(n => { const e = G.game.save.echoes = {}; for (let i = 0; i < n; i++) e[i] = 1; G.game.pauseMenu(); }, n); await page.waitForTimeout(80);
    await row('Ecos Perdidos'); let s = await st(); chk(`${name} con ${n} ecos abre y sigue vivo`, s.s === 'menu' && /^Ecos/.test(s.t) && !errs.length, [s, errs[0]]);
    chk(`${name} con ${n} ecos el pie cabe`, await page.evaluate(() => { const m = G.game.menu; return m.footW <= m.opts.w - 20 && m.footSize >= 9; }));
    if (n !== 20) await page.screenshot({ path: path.join(root, `tests/shots/ecos_${name}_${n}.png`) });
    const mid = await page.evaluate(() => ({ x: G.VW / 2, y: G.VH / 2 })); await T('touchStart', { x: mid.x, y: mid.y + 90 }); for (let i = 1; i <= 10; i++) await T('touchMove', { x: mid.x, y: mid.y + 90 - i * 40 }); await T('touchEnd'); await page.waitForTimeout(90);
    s = await st(); chk(`${name} con ${n} ecos se desliza hasta el final sin elegir`, s.s === 'menu' && await page.evaluate(() => { const m = G.game.menu; return m.maxScroll > 0 && m.scroll === m.maxScroll && m.rects.some(r => r.i === 19); }), s);
    if (n === 20) { const p = await page.evaluate(() => { const r = G.game.menu.rects.find(r => r.i === 19); return { x: r.x + 50, y: r.y + 10 }; }); await tap(p); chk(name + ' se vuelve a oír un eco', (await st()).s === 'dialog'); for (let i = 0; i < 8 && (await st()).s === 'dialog'; i++) await tap(mid); chk(name + ' y se vuelve a la lista', /^Ecos/.test((await st()).t)); }
    await x(); chk(`${name} con ${n} ecos la ✕ vuelve a la pausa`, (await st()).t === 'Pausa'); await x(); chk(`${name} con ${n} ecos la ✕ vuelve al juego`, (await st()).s === 'play');
  }
  // resto de ventanas
  for (const [m, back] of [['optionsMenu(() => G.game.pauseMenu())', 'Pausa'], ['controlsHelp(() => G.game.pauseMenu())', 'Pausa'], ['shopMenu()', 'play'], ['restMenu()', 'play']]) {
    await page.evaluate(m => { G.game.loadRoom('V3'); G.game.state = 'play'; (0, eval)('G.game.' + m); }, m); await page.waitForTimeout(90); const t = (await st()).t; await x(); const s = await st(); chk(`${name} ✕ en «${t}»`, s.t === back || s.s === back, s); await page.evaluate(() => { G.game.menu = null; G.game.state = 'play'; });
  }
  await page.evaluate(() => { G.game.restMenu(); }); await page.waitForTimeout(80); await row('Viajar'); if ((await st()).s === 'menu') { await x(); chk(name + ' ✕ en viajar', /^Campana/.test((await st()).t), await st()); }
  await page.evaluate(() => { G.game.menu = null; G.game.state = 'play'; G.game.controlsHelp(() => G.game.pauseMenu(), 0); }); await page.waitForTimeout(80); await row('Mover'); chk(name + ' ficha de control abre', (await st()).t === 'ficha'); await x(); chk(name + ' ✕ en la ficha', (await st()).t === 'Controles');
  chk(name + ' sin errores JS', !errs.length, errs.slice(0, 2)); await page.close();
}));
await b.close(); process.exit(bad ? 1 : 0);
