// Comprueba con física real todas las salidas verticales hacia arriba. node tests/vertical.mjs
import { createRequire } from 'module'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const b = await chromium.launch(); const page = await b.newPage();
await page.goto('file://' + path.join(root, 'game/dist/index.html')); await page.waitForFunction(() => window.G && G.__ready);
const res = await page.evaluate(() => {
  const g = G.game, out = [];
  g.newGame(); g.respawnAtBell(); Object.assign(g.save.ab, { dash: 1, djump: 1, slam: 1, hook: 1, deep: 1, key: 1 });
  for (const k in G.SCENES) g.save.flags['s:' + k] = 1;
  for (const L of G.world.links) g.save.gates[L.key] = 1;
  for (const r of G.world.list) for (const d of r.doors) {
    if (d.side !== 'U') continue;
    for (const side of [-1, 1]) {
      g.loadRoom(r.id); g.pendingBoss = null; g.enemies = []; g.save.flags['b:' + d.to] = 1;
      const ox = d.idx * 24 + 10; g.player.place(ox * 32 + 48 - 8, 3 * 32 - 40); g.player.vx = 0; g.player.vy = 0; g.player.hp = 99;
      let K, t = 0, entered = false, landed = false;
      G.Input.keys = {}; 
      while (t < 3) {
        K = G.Input.keys; K.jump = t > 0.15 && t < 0.6; if (entered) { K.right = side > 0; K.left = side < 0; }
        if (g.dialog) g.dialog.onEnd(); g.enemies = [];
        g.echoT = 5; g.update(1 / 60); t += 1 / 60;
        if (g.room.id === d.to) entered = true;
        if (entered && g.player.onGround && g.room.id === d.to) { landed = true; break; }
      }
      G.Input.keys = {};
      out.push({ from: r.id, to: d.to, side, ok: landed, room: g.room.id });
    }
  }
  return out;
});
const bad = res.filter(r => !r.ok);
console.log('salidas verticales:', res.length, 'fallos:', bad.length);
for (const r of bad) console.log('  FALLO', JSON.stringify(r));
await b.close(); process.exit(bad.length ? 1 : 0);
