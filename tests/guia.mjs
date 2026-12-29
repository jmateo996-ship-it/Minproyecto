// Guía ilustrada de controles: índice, fichas, táctil/teclado y que nada se salga. node tests/guia.mjs
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), shots = path.join(root, 'tests/shots'); fs.mkdirSync(shots, { recursive: true });
const b = await chromium.launch(); let bad = 0; const chk = (n, ok, i = '') => { if (!ok) bad++; console.log(ok ? 'OK ' : 'FALLO', n, i); };
for (const [name, width, height] of [['movil', 844, 390], ['tablet', 1024, 768]]) {
  const page = await b.newPage({ viewport: { width, height }, hasTouch: true, deviceScaleFactor: 2 }); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.join(root, 'game/dist/index.html')); await page.waitForFunction(() => window.G && G.__ready);
  const r = await page.evaluate(() => {
    const g = G.game, ctx = G.canvas.getContext('2d'); g.newGame(); g.respawnAtBell(); const out = { over: [], states: [], strips: [] };
    const tap = r => { G.Touch.taps.push({ x: r.x + r.w / 2, y: r.y + r.h / 2 }); g.update(1 / 60); g.render(ctx); };
    for (const dev of ['touch', 'keys']) for (const have of [0, 1]) {
      G.Input.lastDevice = dev; g.save.ab = have ? { dash: 1, djump: 1, slam: 1, hook: 1, deep: 1 } : {};
      g.controlsHelp(() => { g.menu = null; g.state = 'play'; }); g.render(ctx); const m = g.menu;
      if (m.rects.filter(q => !q.back).length !== m.items.length) out.over.push('índice ' + dev);
      m.items.forEach((_, i) => { g.controlsHelp(() => { }); g.menu.sel = i; g.menu.items[i].action(); if (!(g.menu instanceof G.Guide)) out.over.push('fila ' + i); });
      for (let i = 0; i < G.GUIDE.cards.length; i++) { g.menu.go(i); for (let k = 0; k < 30; k++) { g.t += 0.15; g.render(ctx); } if (g.menu.textBottom > g.menu.limit) out.over.push(dev + ' ' + g.menu.card[1] + ' ' + (g.menu.textBottom - g.menu.limit)); }
    }
    g.echoT = 0; g.controlsHelp(() => { g.menu = null; g.state = 'play'; }); g.render(ctx); tap(g.menu.rects.find(q => q.i === 10)); out.states.push(g.menu.card && g.menu.card[0]);
    tap(g.menu.rects[1]); out.states.push(g.menu.card[0]); tap(g.menu.rects[0]); out.states.push(g.menu.card[0]); tap(g.menu.rects[2]); out.states.push(g.menu.title); tap(g.menu.rects.find(q => q.back)); out.states.push(g.state); out.echo = g.echoT;
    return out;
  });
  chk(name + ': todos los textos caben', !r.over.length, r.over.join(' | ')); chk(name + ': tocar fila → ficha → siguiente → anterior → volver → cerrar', r.states.join() === 'eco,fantasma,eco,Controles,play', r.states.join()); chk(name + ': la guía no activa el eco de la partida', r.echo === 0);
  // hoja de revisión: cada ficha en tres momentos
  await page.evaluate(() => { const g = G.game, src = G.canvas, ctx = src.getContext('2d'), n = G.GUIDE.cards.length, c = document.createElement('canvas'), w = 420, h = Math.round(w * src.height / src.width); c.width = w * 3; c.height = h * 5; const x = c.getContext('2d');
    g.save.ab = {}; G.Input.lastDevice = 'touch'; g.state = 'menu'; g.fade = 0; g.banner = null; g.menu = new G.Guide('mover', {}); for (let i = 0; i < n; i++) { g.menu.go(i); const S = G.GUIDE.scenes[g.menu.card[0]]; for (let k = 0; k < 20; k++) { g.t = g.menu.t0 + S.d * 0.42 * (k + 1) / 20; g.render(ctx); } x.drawImage(src, (i % 3) * w, Math.floor(i / 3) * h, w, h); } window.__s = c.toDataURL('image/png'); });
  fs.writeFileSync(path.join(shots, 'guia_' + name + '.png'), Buffer.from((await page.evaluate(() => window.__s)).split(',')[1], 'base64'));
  const tip = await page.evaluate(() => { const g = G.game; g.menu = null; g.state = 'play'; g.toast = null; g.loadRoom('C5'); const a = g.toast && g.toast.title; g.toast = null; g.loadRoom('C5'); return [a, g.toast && g.toast.title]; });
  chk(name + ': aviso del eco en la primera sala silenciosa, una vez', /plataformas/.test(tip[0]) && !/plataformas/.test(tip[1] || ''), JSON.stringify(tip)); chk(name + ': sin errores JS', !errs.length, errs.slice(0, 2).join());
  await page.close();
}
await b.close(); process.exit(bad ? 1 : 0);
