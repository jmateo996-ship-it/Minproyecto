// Pozo de Ecos (V7): sin eco no se puede volver a subir; con eco sí, solo con dash. node tests/pozo.mjs
import { createRequire } from 'module'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const b = await chromium.launch(); const page = await b.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + path.join(root, 'game/dist/index.html')); await page.waitForFunction(() => window.G && G.__ready);
const r = await page.evaluate(() => {
  const g = G.game; g.newGame(); g.respawnAtBell(); g.save.ab = { dash: 1 }; for (const k in G.SCENES) g.save.flags['s:' + k] = 1;
  g.loadRoom('V7'); g.state = 'play'; const tip = g.toast && g.toast.title;
  const climb = eco => { // del suelo al saliente de la salida hacia V6, por la escalera de la derecha
    const path = [[39, 23], [35, 20], [39, 18], [35, 15], [39, 12], [43, 12]]; g.loadRoom('V7'); g.player.place(38 * 32, 26 * 32 - 40); G.Input.keys = {}; let i = 0, best = 26;
    for (let f = 0; f < 60 * 30 && i < path.length; f++) {
      const p = g.player, K = G.Input.keys, tx = path[i][0] * 32, cx = p.x + 8, feet = (p.y + 40) / 32; g.enemies = []; p.hp = 5; g.echoT = eco ? 3 : 0; g.state = 'play';
      if (p.onGround) { best = Math.min(best, Math.round(feet)); if (Math.abs(cx - tx) < 40 && Math.abs(feet - path[i][1]) < 0.3) { i++; continue; } }
      K.right = cx < tx - 8; K.left = cx > tx + 8; K.jump = p.onGround ? !K.jump : p.vy < 0; g.update(1 / 60);
    }
    G.Input.keys = {}; return { hecho: i === path.length, fila: best };
  };
  return { tip, con: climb(true), sin: climb(false) };
});
const ok = /plataformas/.test(r.tip) && r.con.hecho && !r.sin.hecho && !errs.length; console.log(ok ? 'OK ' : 'FALLO', 'Pozo de Ecos', JSON.stringify(r), errs.join());
await b.close(); process.exit(ok ? 0 : 1);
