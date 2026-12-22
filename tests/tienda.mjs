// Tienda: cada mejora explica para qué sirve en los cuatro vendedores y cabe en pantalla. node tests/tienda.mjs
import { createRequire } from 'module'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const b = await chromium.launch(); let bad = 0; const chk = (n, ok, i = '') => { if (!ok) bad++; console.log(ok ? 'OK ' : 'FALLO', n, i); };
for (const [name, width, height] of [['movil', 844, 390], ['tablet', 1024, 768]]) {
  const page = await b.newPage({ viewport: { width, height } }); await page.goto('file://' + path.join(root, 'game/dist/index.html')); await page.waitForFunction(() => window.G && G.__ready);
  const r = await page.evaluate(() => { const g = G.game, ctx = G.canvas.getContext('2d'), out = []; g.newGame(); g.respawnAtBell(); for (const k in G.SCENES) g.save.flags['s:' + k] = 1;
    for (const room of G.world.list.filter(q => q.o.shop)) { g.loadRoom(room.id); g.fade = 0; g.save.salt = 999; g.save.up = {}; g.shopMenu(); g.render(ctx); const m = g.menu, w = Math.min(G.VW, m.opts.w); out.push({ sala: room.id, t: m.title, filas: m.rects.filter(q => !q.back).length, exp: m.items.every(i => i.sub && i.sub.length > 30), cabe: m.subW <= m.opts.w - 44 && m.opts.w <= G.VW }); m.items[2].action(); out[out.length - 1].compra = g.save.up.echo === 1 && g.save.salt === 909; }
    g.banner = g.toast = null; g.save.salt = 34; g.save.up = { dmg: 1, hp: 1 }; g.shopMenu(); g.render(ctx); return out; });
  for (const x of r) chk(name + ' ' + x.sala + ' ' + x.t, x.filas === 5 && x.exp && x.cabe && x.compra, JSON.stringify(x)); chk(name + ': cuatro vendedores', r.length === 4);
  await page.screenshot({ path: path.join(root, 'tests/shots/tienda_' + name + '.png') }); await page.close();
}
await b.close(); process.exit(bad ? 1 : 0);
