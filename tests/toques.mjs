// Toques al azar por toda la pantalla (menús, mapa, guía, tienda, desafíos), en web y con compra: sin errores ni pantallas sin salida. node tests/toques.mjs
import { createRequire } from 'module'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), b = await chromium.launch(); let bad = 0; const chk = (n, ok, i = '') => { if (!ok) bad++; console.log(ok ? 'OK ' : 'FALLO', n, JSON.stringify(i).slice(0, 900)); };
await Promise.all([[0, 1], [1, 2], [0, 3]].map(async ([store, seed]) => {
  const page = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true }), errs = []; page.on('pageerror', e => errs.push(e.stack.slice(0, 300)));
  if (store) await page.addInitScript(() => { window.AndroidBridge = { storeBuy() { }, storeRestore() { }, storeState: () => '{"price":"2,99 €","ready":true}', load: () => window.__sv || '', save: s => { window.__sv = s; } }; });
  await page.goto('file://' + path.join(root, 'game/dist/index.html')); await page.waitForFunction(() => window.G && G.__ready);
  const r = await page.evaluate(([seed]) => {
    const g = G.game, ctx = G.canvas.getContext('2d'), out = { bad: [], seen: {}, slow: 0 }; let sd = seed * 7919; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647; G.Input.pollPad = () => { }; G.Audio.sfx = () => { }; G.Input.lastDevice = 'touch'; G.Touch.enabled = true;
    let same = 0, key = '', t0 = performance.now(), frames = 0;
    for (let i = 0; i < 60000; i++) {
      if (i % 9 === 0) { const m = g.menu, q = m && m.rects && m.rects.length && R() < 0.5 && m.rects[Math.floor(R() * m.rects.length)]; G.Touch.taps.push(q ? { x: q.x + q.w / 2, y: q.y + q.h / 2 } : { x: R() * G.VW, y: R() * G.VH }); }
      if (g.state === 'map' && i % 15 === 0) { const M = G.MapView, q = R() < 0.1 ? M.buttons()[Math.floor(R() * 3)] : { x: R() * G.VW, y: R() * G.VH }; M.down(1, { x: q.x, y: q.y }); if (R() < 0.3) M.move(1, { x: R() * G.VW, y: R() * G.VH }); M.up(1, { x: q.x, y: q.y }); }
      if (i % 700 === 0 && g.state === 'play') { const k = R(); if (g.save && R() < 0.3) { for (const q of G.world.list) { g.save.visited[q.id] = 1; if (q.o.boss || q.o.mini) g.save.flags['b:' + q.id] = 1; } g.save.salt += 50; } if (k < 0.3) g.pauseMenu(); else if (k < 0.55) { if (!g.trial) g.restMenu(); } else if (k < 0.65) { if (!g.trial) g.shopMenu(); } else if (k < 0.75) G.MapView.open(); else if (k < 0.85) { if (!g.trial) g.trialsMenu(); } else if (k < 0.92) G.backPressed(); }
      if (g.state === 'play' && i % 50 === 0) G.Input.keys = { [['left', 'right', 'attack', 'parry', 'jump'][Math.floor(R() * 5)]]: 1 };
      if (g.state !== 'play') G.Input.keys = {};
      try { g.update(1 / 60); if (i % 12 === 0) { g.render(ctx); frames++; } } catch (e) { out.bad.push(e.stack.slice(0, 250)); if (out.bad.length > 4) break; }
      const code = document.querySelector('input'); if (code && G.Store.closeCode) G.Store.closeCode();
      out.seen[g.state] = (out.seen[g.state] || 0) + 1; if (g.menu) out.seen['m:' + String(g.menu.title).slice(0, 12)] = 1;
      if (g.save && !G.Save.load()) { } if (g.state === 'menu' && !g.menu) out.bad.push('menú vacío'); if (g.trial && G.Store.limited && (g.room.trial ? !G.world.list.some(q => q.biome === g.room.biome && !G.Store.locked(q.id)) : G.Store.locked(g.room.id))) out.bad.push('desafío de pago abierto ' + g.room.id);
      const k = g.state + (g.menu ? g.menu.title : '') + (g.dialog ? g.dialog.i : ''); same = k === key && g.state !== 'play' && g.state !== 'title' ? same + 1 : 0; key = k; if (same === 6000) out.bad.push('atascado en ' + k);
    }
    out.menus = Object.keys(out.seen).filter(k => k.startsWith('m:')).length; out.ms = Math.round((performance.now() - t0) / 60000 * 1000) / 1000; for (const k in out.seen) if (k.startsWith('m:')) delete out.seen[k]; return out;
  }, [seed]);
  chk((store ? 'con compra' : 'web') + ' semilla ' + seed + ': sin errores ni atascos', !r.bad.length && !errs.length && r.menus > 8, { ...r, errs: errs.slice(0, 2) }); await page.close();
}));
await b.close(); process.exit(bad ? 1 : 0);
