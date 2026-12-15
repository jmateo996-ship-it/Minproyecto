// Bot con física real: comprueba recorridos básicos. node tests/bot.mjs
import { createRequire } from 'module'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const b = await chromium.launch(); const page = await b.newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + path.join(root, 'game/dist/index.html')); await page.waitForFunction(() => window.G && G.__ready);
const run = (route) => page.evaluate(({ start, goal, dir, abil, secs, fall }) => {
  const g = G.game; g.newGame(); g.respawnAtBell(); Object.assign(g.save.ab, abil || {});
  for (const k in G.SCENES) g.save.flags['s:' + k] = 1;
  if (start !== 'V1') { g.loadRoom(start); const gen = G.world.rooms[start].gen; const st = gen.stand.find(s => s.floor && s.x > 3); g.player.place(st.x * 32, st.y * 32 - 40); }
  g.player.hp = 999; g.save.maxHp = 999; g.enemies = [];
  let K; let t = 0, stuck = 0, lastX = 0, path = [g.room.id];
  while (t < secs) {
    const p = g.player; K = G.Input.keys;
    const Ph = G.Phys, fx = Math.floor((p.x + p.w / 2 + dir * 46) / 32), fy = Math.floor((p.y + p.h + 4) / 32), tv = Ph.tile(g.room, fx, fy);
    const danger = !fall && p.onGround && (tv === G.TT.SPIKE || (tv === 0 && Ph.tile(g.room, fx, fy + 1) === 0 && Ph.tile(g.room, fx, fy + 2) !== G.TT.PLAT));
    K.right = dir > 0; K.left = dir < 0;
    if (Math.abs(p.x - lastX) < 0.5 && p.onGround) stuck++; else stuck = 0; lastX = p.x;
    K.jump = danger || (stuck > 3 && stuck < 30) || (!p.onGround && p.vy < 0 && K.jump);
    if (stuck > 60) { K.jump = false; stuck = 0; }
    g.enemies = []; if (g.dialog) g.dialog.onEnd();
    g.update(1 / 60); t += 1 / 60;
    if (path[path.length - 1] !== g.room.id) path.push(g.room.id);
    if (g.room.id === goal) return { ok: true, t: +t.toFixed(1), path };
  }
  return { ok: false, room: g.room.id, x: g.player.x | 0, y: g.player.y | 0, path };
}, route);
const routes = [
  { start: 'V1', goal: 'V3', dir: 1, secs: 40 },
  { start: 'V3', goal: 'V4', dir: 1, secs: 40 },
  { start: 'C1', goal: 'C3', dir: -1, secs: 60 },
  { start: 'S3', goal: 'S6', dir: 1, secs: 60, abil: { dash: 1, djump: 1 }, fall: 1 },
  { start: 'V2', goal: 'V6', dir: 1, secs: 30, fall: 1 },
  { start: 'J1', goal: 'J2', dir: 1, secs: 40, abil: { dash: 1, djump: 1 } },
  { start: 'T1', goal: 'T2', dir: -1, secs: 40, abil: { dash: 1, djump: 1, slam: 1, hook: 1, deep: 1 } },
  { start: 'E3', goal: 'E2', dir: 1, secs: 60 }
];
let bad = 0;
for (const r of routes) { const res = await run(r); console.log(r.start + '→' + r.goal, JSON.stringify(res)); if (!res.ok) bad++; }
console.log(errs.length ? 'ERRORES: ' + errs.join('\n') : 'sin errores JS');
await b.close(); process.exit(bad || errs.length ? 1 : 0);
