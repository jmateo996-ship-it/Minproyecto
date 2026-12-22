// Eslabones de alcance: aparecen en V4, C2 y J1, se recogen y alargan el golpe. node tests/alcance.mjs
import { createRequire } from 'module'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 960, height: 540 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + path.join(root, 'game/dist/index.html')); await page.waitForFunction(() => window.G && G.__ready);
const r = await page.evaluate(() => {
  const g = G.game, out = { rooms: [], widths: [], toasts: [] };
  g.save = G.newSave(); g.stats = {}; g.startPlay(false); g.writeSave = () => {};
  const p = () => g.player;
  const box = () => { const pl = p(); pl.atkDir = 'f'; pl.atkCombo = 0; return pl.attackBox().w; };
  out.widths.push(box());
  for (const id of ['V4', 'C6', 'S6']) {
    g.loadRoom(id); const it = g.items.find(i => i.kind === 'reach'); out.rooms.push(id + ':' + !!it);
    if (!it) continue;
    const pl = p(); pl.place(it.x - pl.w / 2, it.y - 20 - pl.h / 2); pl.vx = pl.vy = 0; for (let k = 0; k < 20 && !it.taken; k++) g.update(1 / 60);
    out.toasts.push(g.toast && g.toast.title); out.widths.push(box());
    g.loadRoom(id); out.rooms.push(id + ' tras recoger:' + !!g.items.find(i => i.kind === 'reach'));
  }
  g.render(G.canvas.getContext('2d'));
  out.reach = g.save.reach; return out;
});
console.log(JSON.stringify(r));
const ok = r.reach === 3 && r.widths.join() === '66,82,98,114' && r.rooms.filter(x => x.endsWith('true')).length === 3 && !r.rooms.some(x => x.includes('tras') && x.endsWith('true')) && !errs.length;
console.log(ok ? 'OK alcance' : 'FALLO', errs.join('\n')); await b.close(); process.exit(ok ? 0 : 1);
