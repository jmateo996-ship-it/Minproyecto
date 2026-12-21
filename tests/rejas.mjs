// Las rejas de los jefes siempre se abren: al morir, al volver a la campana, al ganar tras reintentar. node tests/rejas.mjs
import { createRequire } from 'module'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const b = await chromium.launch(); const page = await b.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + path.join(root, 'game/dist/index.html')); await page.waitForFunction(() => window.G && G.__ready);
const r = await page.evaluate(() => {
  const g = G.game, BARS = G.TT.BARS, out = []; g.newGame(); g.respawnAtBell(); for (const k in G.SCENES) g.save.flags['s:' + k] = 1;
  const bars = r => r.gen.t.reduce((n, v) => n + (v === BARS), 0);
  const step = n => { for (let i = 0; i < n; i++) { if (g.dialog) g.dialog.onEnd(); g.update(1 / 60); } };
  const enter = room => { g.state = 'play'; g.loadRoom(room.id); g.player.dead = false; g.player.hp = 99; g.player.place(room.gen.W * 16, room.gen.floorRow * 32 - 40); g.player.vy = 0; g.startBoss(); step(5); };
  for (const room of G.world.list.filter(q => q.o.boss || q.o.mini)) {
    const kind = room.o.boss || room.o.mini, res = { sala: room.id, jefe: kind }; G.genRoom(room); const before = room.gen.t.join();
    enter(room); res.cierra = bars(room) > 0; g.player.iT = 0; g.player.dashT = 0; g.player.parryT = 0; g.player.hp = 1; g.player.hurt(5, 0, { unblockable: true, parryable: false }); step(60 * 3); res.muerte = room.gen.t.join() === before && g.room.id !== room.id;
    enter(room); g.respawnAtBell(); res.campana = room.gen.t.join() === before;
    enter(room); g.boss.kill(); res.victoria = room.gen.t.join() === before; g.timers = []; g.state = 'play'; g.boss = null; delete g.save.flags['b:' + room.id]; delete g.save.ab.key; out.push(res);
  }
  // cerrar el juego justo tras vencer: el premio se entrega al continuar, una sola vez; también en partidas antiguas sin 'pend'
  for (const room of G.world.list.filter(q => q.o.boss || q.o.mini)) for (const old of [false, true]) {
    const rw = room.o.reward, simple = ['heart', 'bowl', 'reach'].includes(rw); if (old && simple) continue;
    G.Save.wipe(); g.newGame(); g.state = 'play'; g.respawnAtBell(); const val = () => rw === 'heart' ? g.save.maxHp : rw === 'bowl' ? (g.save.bowls || 0) : rw ? (g.save.ab[rw] || 0) : 0, v0 = val();
    enter(room); g.boss.kill(); if (old) delete g.save.pend; g.writeSave(); g.toTitle(); g.menu = null; g.continueGame(); const v1 = val(); g.writeSave(); g.toTitle(); g.menu = null; g.continueGame(); const v2 = val();
    const ok = rw ? v1 === v0 + 1 && v2 === v1 : !g.save.flags['b:K2']; out.push({ sala: room.id, premio: rw || 'final', antigua: old, cierra: ok, muerte: ok, campana: ok, victoria: ok, v: [v0, v1, v2] });
  }
  return out;
});
let bad = 0; for (const x of r) { const ok = x.cierra && x.muerte && x.campana && x.victoria; if (!ok) bad++; console.log(ok ? 'OK ' : 'FALLO', JSON.stringify(x)); }
console.log(errs.length ? 'ERRORES ' + errs.join() : 'sin errores JS'); await b.close(); process.exit(bad || errs.length || r.length < 12 ? 1 : 0);
