// Escudo, contragolpe, onda, badajos, élites y desafíos. node tests/combate.mjs
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), b = await chromium.launch(); let bad = 0; const chk = (n, ok, i = '') => { if (!ok) bad++; console.log(ok ? 'OK ' : 'FALLO', n, ok ? '' : JSON.stringify(i)); };
const page = await b.newPage({ viewport: { width: 844, height: 390 } }), errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + path.join(root, 'game/dist/index.html')); await page.waitForFunction(() => window.G && G.__ready);
const r = await page.evaluate(() => {
  const g = G.game, I = G.Input, out = {}, ctx = G.canvas.getContext('2d'); I.pollPad = () => { };
  g.newGame(); g.respawnAtBell(); g.menu = g.dialog = null; for (const k in G.SCENES) g.save.flags['s:' + k] = 1;
  const p = () => g.player, step = (n, keys = {}) => { for (let i = 0; i < n; i++) { I.keys = { ...keys }; g.update(1 / 60); } };
  const clear = () => { g.enemies = []; g.shots = []; g.toast = null; const q = p(); q.hp = g.save.maxHp; q.iT = q.guardI = q.stamRest = q.guardLock = q.counterT = q.parryT = q.parryCD = q.atkT = 0; q.stam = 100; q.face = 1; q.vx = 0; q.dead = false; g.state = 'play'; };
  g.loadRoom('V1'); g.respawnAtBell(); step(40);
  const foe = (type, dx, bio = 'V') => { const e = new G.Enemy(type, p().x + 8 + dx, p().y + 40, bio); e.sp = 0; e.update = function (dt) { if (this.stun > 0) this.stun -= dt; }; g.enemies.push(e); return e; };
  const hitFrom = (dx, o = {}) => p().hurt(1, p().x + 8 + dx, o);
  // escudo
  clear(); step(25, { parry: 1 }); out.guard = p().guarding; const hp = p().hp; out.front = [hitFrom(60), p().hp === hp]; p().guardI = 0; out.back = [hitFrom(-60), p().hp < hp];
  clear(); step(25, { parry: 1 }); let n = 0; while (p().guarding && n < 20) { p().guardI = p().iT = 0; hitFrom(60); n++; } out.breaks = n; out.lock = p().guardLock > 0; step(5, { parry: 1 }); out.noGuard = !p().guarding; step(260); out.regen = p().stam;
  clear(); step(1, { parry: 1 }); step(600, { parry: 1 }); out.drain = p().stam; clear(); step(25, { parry: 1 }); out.unblock = hitFrom(60, { unblockable: true });
  // parada: onda y contragolpe
  clear(); step(60); clear(); const A = foe('crawler', 60), B = foe('crawler', -90), Z = foe('crawler', 300); step(1, { parry: 1 }); out.parry = p().hurt(1, A.x, { src: A }); out.stun = [A.stun > 0.5, B.stun > 0.5, Z.stun > 0.5]; out.counter = p().counterT > 0;
  const swing = (type, setup) => { clear(); const e = foe(type, 46); e.hp = e.maxHp = 9999; e.face = -1; setup && setup(e); step(1); step(1, { attack: 1 }); step(40); return 9999 - e.hp; };
  clear(); step(60); p().atkChain = 0; const plain = swing('crawler'); p().atkChain = 0; const triple = swing('crawler', () => { p().counterT = 1.5; }); out.dmg = [plain, triple]; p().atkChain = 0;
  // badajos
  out.locked = G.hasClapper('pesado'); g.save.clap = 'pesado'; out.fall = p().clap().name; for (const id of ['V6', 'C4', 'J4']) g.save.flags['b:' + id] = 1;
  out.clap = {}; for (const id in G.CLAPPERS) { g.save.clap = id; p().atkChain = 0; const d = swing('crawler'); p().atkChain = 0; const sh = swing('shield'); clear(); step(1); p().atkChain = 0; step(1, { attack: 1 }); let k = 1; while (p().atkT > 0) { step(1); k++; } clear(); step(1); const far = foe('crawler', 130); far.hp = 9999; step(1, { attack: 1 }); step(60); out.clap[id] = { d, sh, k, far: 9999 - far.hp }; }
  // pulsar GOLPE durante la pausa del impacto no se pierde
  g.save.clap = 'bronce'; clear(); step(30); G.FX.hitstop = 0.05; step(1, { attack: 1 }); step(6); out.buffer = p().atkT > 0;
  // élite
  clear(); const E = new G.Elite('crawler', p().x + 100, p().y + 40, 'V'), N = new G.Enemy('crawler', 0, 0, 'V'); g.enemies.push(E); g.render(ctx); p().hp = 2; g.pickups = []; E.die(); out.elite = [E.maxHp / N.maxHp, p().hp, g.pickups.length];
  let rooms = 0, el = 0; g.save.ab.dash = 1; for (let k = 0; k < 6; k++) for (const q of G.world.list) { g.loadRoom(q.id); if (g.enemies.length) { rooms++; const c = g.enemies.filter(e => e.elite); el += c.length; if (c.length > 1 || c.some(e => G.Phys.solid(q, Math.floor((e.x + e.w / 2) / 32), Math.floor((e.y + e.h / 2) / 32)))) out.badElite = q.id; } } out.rate = el / rooms;
  // desafíos: oleadas de las 7 zonas y los 12 jefes
  for (const q of G.world.list) { g.save.visited[q.id] = 1; if (q.o.boss || q.o.mini) g.save.flags['b:' + q.id] = 1; } g.save.cleared = 'normal'; out.zones = G.Trials.zones().length; out.bosses = G.Trials.bosses().length; out.trials = []; g.respawnAtBell(); const vis = Object.keys(g.save.visited).length, ab = JSON.stringify(g.save.ab), bell = g.save.bell;
  const run = (start, key) => { const salt0 = g.save.salt; start(); if (!g.trial) return out.trials.push('no empieza ' + key); let i = 0, seen = 0; for (; i < 60 * 60 && g.trial; i++) { p().hp = g.save.maxHp; p().iT = 1; step(1); if (i % 40 === 0) { g.render(ctx); for (const e of g.enemies) { seen = Math.max(seen, g.enemies.length); if (e.x < 0 || e.x > g.room.gen.W * 32 || e.y > g.room.gen.H * 32) out.trials.push('enemigo fuera ' + key); e.takeHit(9999, 0, { x: e.x, y: e.y }); } const B = g.boss; if (B && B.alive && g.bossShown) for (const h of B.hittables()) { const hb = h.hurtbox(); if (hb) h.takeHit(300, 1, { x: B.x - 200 * B.face, y: B.y }); } } if (g.state === 'dialog') g.dialog.onEnd(); }
    if (g.trial || g.state !== 'play' || g.room.id !== bell || !(g.save.best[key] > 0)) out.trials.push(key + ' ' + g.state + ' ' + g.room.id + ' ' + i); if (g.save.salt - salt0 < 40) out.trials.push('sin premio ' + key); };
  const max0 = g.save.maxHp; for (const z of G.Trials.zones()) run(() => { g.restMenu(); g.trialsMenu(); g.menu.items.find(q => q.label === 'Oleadas: ' + G.BIOMES[z].name).action(); }, 'w' + z); out.heart = g.save.maxHp - max0;
  for (const q of G.Trials.bosses()) run(() => G.Trials.boss(q.id), 'b' + q.id); out.same = [Object.keys(g.save.visited).length === vis, JSON.stringify(g.save.ab) === ab, g.save.maxHp - max0 === 1, !Object.values(G.world.rooms).some(q => q.gen && q.gen.t.includes(G.TT.BARS))];
  // morir o abandonar: se vuelve a la campana sin perder sal
  g.save.salt = 500; G.Trials.waves('T'); step(120); p().iT = 0; p().hp = 1; p().hurt(5, p().x + 30, { unblockable: true, parryable: false }); step(200); out.die = [g.state, g.room.id, g.save.salt, !!g.trial]; G.Trials.boss('C7'); step(60); g.pauseMenu(); g.menu.items.find(q => q.label === 'Abandonar el desafío').action(); step(5); out.quit = [g.room.id, !!g.trial, !!g.boss];
  // partidas antiguas sin los campos nuevos
  const old = G.newSave(); delete old.clap; old.ab = { dash: 1 }; old.flags['b:V6'] = 1; G.Save.write(old); g.toTitle(); g.continueGame(); step(30); g.clapperMenu(); g.trialsMenu(); out.old = [p().clap().name, g.menu.items.length]; g.toTitle(); out.android = (g.state = 'dead', G.backPressed()); g.toTitle();
  return out;
});
console.log(JSON.stringify(r));
chk('mantener PARAR cubre de frente y no por la espalda', r.guard && r.front[0] === 'block' && r.front[1] && r.back[0] !== 'block' && r.back[1], [r.guard, r.front, r.back]); chk('la guardia se rompe y se recupera', r.breaks >= 3 && r.breaks <= 4 && r.lock && r.noGuard && r.regen === 100 && r.drain < 20 && r.unblock !== 'block', r);
chk('parada perfecta: onda a los cercanos y contragolpe x3', r.parry === 'parry' && r.stun.join() === 'true,true,false' && r.counter && r.dmg[1] === r.dmg[0] * 3, [r.stun, r.dmg]);
const c = r.clap; chk('badajos: ligero rápido, pesado rompe escudos, cantor a distancia', !r.locked && r.fall === 'Badajo de bronce' && c.ligero.k < c.bronce.k && c.pesado.k > c.bronce.k && c.pesado.d > c.bronce.d && !c.bronce.sh && c.pesado.sh > 0 && c.cantor.far > 0 && !c.bronce.far, c);
chk('GOLPE durante el impacto no se pierde', r.buffer); chk('élites: más vida, premio y una por sala', r.elite[0] > 2 && r.elite[1] === 3 && r.elite[2] > 12 && !r.badElite && r.rate > 0.15 && r.rate < 0.4, [r.elite, r.rate, r.badElite]);
chk('19 desafíos se ganan y devuelven a la campana', r.zones === 7 && r.bosses === 12 && !r.trials.length && r.heart === 1 && r.same.every(Boolean), [r.zones, r.bosses, r.trials, r.heart, r.same]);
chk('morir o abandonar no cuesta sal', r.die.join() === 'play,V1,500,false' && r.quit.join() === 'V1,false,false', [r.die, r.quit]); chk('partidas antiguas y botón atrás', r.old[0] === 'Badajo de bronce' && r.android === true, r.old); chk('sin errores JS', !errs.length, errs.slice(0, 3));
await b.close(); process.exit(bad ? 1 : 0);
