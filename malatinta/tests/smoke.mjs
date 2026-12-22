// Prueba de humo en navegador: node tests/smoke.mjs [salidaDir]
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'path'; import fs from 'fs';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = process.argv[2] || path.join(root, 'tests/shots'); fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message + '\n' + e.stack));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.goto('file://' + path.join(root, 'game/dist/index.html'));
await page.waitForFunction(() => window.G && G.__ready);
await page.waitForTimeout(500);
await page.screenshot({ path: out + '/01_title.png' });
const key = async (k, ms = 80) => { await page.keyboard.down(k); await page.waitForTimeout(ms); await page.keyboard.up(k); await page.waitForTimeout(60); };
await page.evaluate(() => G.Save.wipe());
await page.evaluate(() => G.game.newGame());
await page.waitForTimeout(800);
await page.screenshot({ path: out + '/02_intro.png' });
for (let i = 0; i < 9; i++) { await key("Enter"); await page.waitForTimeout(700); }
await page.waitForTimeout(800);
// diálogo de Tula
for (let i = 0; i < 8; i++) { await key('Enter'); await page.waitForTimeout(300); }
await page.screenshot({ path: out + '/03_play.png' });
// moverse y atacar
await page.keyboard.down('ArrowRight'); await page.waitForTimeout(900); await key('Space', 200); await page.waitForTimeout(400); await page.keyboard.up('ArrowRight');
await key('KeyX'); await key('KeyX'); await key('KeyX'); await key('KeyE');
await page.waitForTimeout(200);
await page.screenshot({ path: out + '/04_action.png' });
const st = await page.evaluate(() => ({ state: G.game.state, room: G.game.room.id, x: G.game.player.x, y: G.game.player.y, hp: G.game.player.hp }));
console.log('estado', JSON.stringify(st));
// recorrer todas las salas y renderizar
const rooms = await page.evaluate(() => G.world.list.map(r => r.id));
const shotsOf = ['V3', 'V7', 'C2', 'C3', 'J3', 'J7', 'S3', 'S7', 'E2', 'E7', 'T3', 'T7', 'K2'];
for (const id of rooms) {
  await page.evaluate(id => { const g = G.game; g.state = 'play'; g.dialog = null; g.cutscene = false; g.save.flags['s:' + (G.world.rooms[id].o.story)] = 1; g.loadRoom(id); const s = G.world.rooms[id].gen.stand.find(s => s.floor) || G.world.rooms[id].gen.stand[0]; g.player.place(s.x * 32, s.y * 32 - 40); g.player.hp = 99; g.snapCam(); }, id);
  await page.waitForTimeout(shotsOf.includes(id) ? 1400 : 150);
  if (shotsOf.includes(id)) {
    await page.evaluate(() => { const g = G.game; if (g.state === 'dialog') { g.dialog = null; g.state = 'play'; g.cutscene = false; } });
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${out}/room_${id}.png` });
  }
}
// combate contra todos los jefes con autoataque
const bosses = await page.evaluate(() => G.world.list.filter(r => r.o.boss || r.o.mini).map(r => r.id));
for (const id of bosses) {
  const res = await page.evaluate(async id => {
    const g = G.game; g.state = 'play'; g.save.flags['b:' + id] = 0; delete g.save.flags['b:' + id];
    g.loadRoom(id); const r = G.world.rooms[id], gen = r.gen; const st = gen.stand.filter(s => s.floor && s.x > 5 && s.x < gen.W - 6).sort((a, b) => Math.abs(a.x - gen.W / 2) - Math.abs(b.x - gen.W / 2))[0]; g.player.place(st.x * 32, gen.floorRow * 32 - 40); g.player.hp = 999; g.save.maxHp = 999;
    g.roomT = 1;
    for (let i = 0; i < 120; i++) g.update(1 / 60);
    if (g.dialog) g.dialog.onEnd();
    let frames = 0; const b = g.boss; if (!b) return { id, err: 'sin jefe' };
    // golpear al jefe directamente para recorrer todas las fases
    while (b.alive && frames < 60 * 90) {
      g.update(1 / 60); frames++;
      if (g.state !== 'play') { if (g.dialog) { g.dialog.onEnd && g.dialog.onEnd(); } g.state = 'play'; }
      if (frames % 20 === 0) { const hs = b.hittables(); const h = hs.find(x => x.hurtbox && x.hurtbox()); if (h) h.takeHit(25, 1, g.player); }
    }
    return { id, kind: b.kind, alive: b.alive, frames, phase: b.phase };
  }, id);
  console.log('jefe', JSON.stringify(res));
  await page.screenshot({ path: `${out}/boss_${id}.png` });
}
console.log(errors.length ? 'ERRORES:\n' + errors.slice(0, 10).join('\n') : 'Sin errores de consola');
await browser.close();
process.exit(errors.length ? 1 : 0);
