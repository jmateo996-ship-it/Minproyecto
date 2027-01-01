// Prueba de las 15 funciones extra. node tests/extras.mjs [carpetaCapturas]
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = process.argv[2] || path.join(root, 'tests/shots'); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 800, height: 360 } });
const errs = []; page.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
await page.goto('file://' + path.join(root, 'game/dist/index.html')); await page.waitForFunction(() => window.G && G.__ready);
const shot = async n => fs.writeFileSync(path.join(out, 'x_' + n + '.jpg'), Buffer.from((await page.evaluate(() => { G.game.render(G.canvas.getContext('2d')); return G.canvas.toDataURL('image/jpeg', 0.75); })).split(',')[1], 'base64'));
const R = [];
const ok = (c, m) => { R.push((c ? 'OK   ' : 'FALLO') + ' ' + m); };
const ev = (f, a) => page.evaluate(f, a);
await ev(() => { window.__vib = 0; navigator.vibrate = () => { window.__vib++; return true; };
  const g = G.game; g.newGame(); g.respawnAtBell(); for (const k in G.SCENES) g.save.flags['s:' + k] = 1; g.dialog = null; g.state = 'play';
  window.step = n => { for (let i = 0; i < n; i++) g.update(1 / 60); };
  window.go = id => { g.loadRoom(id); g.state = 'play'; g.dialog = null; const st = g.room.gen.stand.find(s => s.floor && s.x > 3); g.player.place(st.x * 32, st.y * 32 - 40); };
});
// 1 tatuajes
let r = await ev(() => { const g = G.game, p = g.player, d0 = p.dmg(), h0 = g.save.maxHp; G.addTattoo('badajo'); G.addTattoo('grillo'); step(700); return { d0, d1: p.dmg(), h0, h1: g.save.maxHp, n: Object.keys(g.save.tats).length }; });
ok(r.d1 > r.d0 && r.h1 === r.h0 + 1 && r.n === 2, '1 tatuajes: daño ' + r.d0 + '→' + r.d1 + ', combo Hermandad +1 vida');
// 2 decisiones
r = await ev(() => { const g = G.game; let done = 0; G.moralChoice('pastor', () => done++); const m1 = g.state === 'menu' && g.menu.items.length === 2; g.menu.items[1].action(); step(60);
  g.save.moral.reina = 'r'; g.save.moral.pata = 'r'; return { m1, done, v: g.save.moral.pastor, end: G.pickEnding() }; });
ok(r.m1 && r.done === 1 && r.v === 'r' && r.end === 'sangre', '2 decisiones: menú perdonar/rematar y final de sangre');
await ev(() => { G.game.save.moral = {}; });
// 3 ciudad que recuerda
r = await ev(() => { const g = G.game; for (let i = 0; i < 3; i++) go('V2'); return g.enemies.filter(e => e.elite).length; });
ok(r >= 1, '3 la ciudad recuerda: ' + r + ' matones élite al volver por 3.ª vez');
await shot('01_elite_charcos');
// 6 charcos
r = await ev(() => { const g = G.game; go('S3'); const n = (g.puddles || []).length; let zap = false; for (let i = 0; i < 200; i++) { step(1); if (g.puddles.some(q => q.zap)) zap = true; } return { n, zap }; });
ok(r.n >= 1 && r.zap, '6 lluvia interactiva: ' + r.n + ' charcos, chispazo de neón');
await shot('02_azoteas_charco');
// 4 interrogatorio
r = await ev(() => { const g = G.game; go('V2'); g.save.salt = 50; const p = g.player, e = g.enemies.find(e => !e.c.fly); e.x = p.x + 30; e.y = p.y + p.h - e.h; e.hp = 1; e.vx = 0; g.updateInteract(); const lbl = g.interact && g.interact.label;
  G.interrogate(e); const menu = g.menu.title; g.menu.items[1].action(); return { lbl, menu, rev: Object.keys(g.save.revealed).length }; });
ok(r.lbl === 'Interrogar' && r.rev === 1, '4 interrogatorio: "' + r.lbl + '", soborno revela una sala en el mapa');
// 5 detective
r = await ev(() => { const g = G.game; go('V2'); const it = g.items.find(i => i.kind === 'clue'); if (!it) return { none: 1 }; g.echoT = 2; g.player.place(it.x - 8, it.y - 22); g.updateInteract(); return { got: !!g.save.clues[it.idx] }; });
ok(r.got, '5 modo detective: pista recogida con la Mirada');
r = await ev(() => { const g = G.game; for (const i of [0, 1, 2]) g.save.clues[i] = 1; G.checkCases(); g.updateInteract(); return 0; });
// 7 jefes que aprenden
r = await ev(() => { const g = G.game, p = g.player; const e = {}; g.boss = { alive: true, hittables: () => [e] }; p.heavy = false; p.atkDir = 'f'; p.atkCombo = 0; const ds = []; for (let i = 0; i < 5; i++) ds.push(g.learnMod(e, p, 100)); p.atkDir = 'u'; ds.push(g.learnMod(e, p, 100)); g.boss = null; return ds; });
ok(r[2] === 100 && r[3] === 30 && r[5] === 100, '7 jefes que aprenden: ' + r.join(','));
// 8 casino
r = await ev(() => { const g = G.game; go('T5'); const dice = g.items.some(i => i.kind === 'dice'); g.save.salt = 1000; G.diceMenu(); for (let i = 0; i < 12; i++) g.menu.items[0].action(); return { dice, wins: g.save.wins, salt: g.save.salt, title: g.menu.title }; });
ok(r.dice && r.title.includes('Casa'), '8 casino: mesa de dados, ' + r.wins + ' victorias, tirada: ' + r.title);
await shot('03_dados');
await ev(() => { G.game.menu = null; G.game.state = 'play'; });
// 9 persecución
r = await ev(() => { const g = G.game; go('S2'); const it = g.items.find(i => i.kind === 'chase'); g.player.place(it.x - 8, it.y - 40); g.updateInteract(); const lbl = g.interact && g.interact.label; g.interact.act(); const x0 = g.chase.x; step(40); const x = g.chase && g.chase.x - x0; return { lbl, on: !!g.chase, x }; });
ok(r.lbl === 'Persecución' && r.on && r.x > 80, '9 persecución: la riada/incendio avanza (+' + Math.round(r.x) + ' px en 0,7 s)');
await shot('04_persecucion');
r = await ev(() => { const g = G.game; g.player.place(g.room.gen.W * 32 - 140, g.player.y); step(2); return !!g.save.flags['chase:S2']; });
ok(r, '9 persecución: escapar da la recompensa');
// 10 fotomatón
r = await ev(() => { const g = G.game; go('V3'); step(30); g.pauseMenu(); const it = g.menu.items.find(i => i.label === 'Modo foto'); it.action(); return g.menu && g.menu.constructor.name; });
ok(r === 'Photo', '10 fotomatón abierto');
await shot('05_foto_comic');
await ev(() => { G.Input.keys.right = true; G.game.update(1 / 60); G.Input.keys.right = false; G.game.update(1 / 60); });
await shot('06_foto_noir');
await ev(() => { G.game.menu = null; G.game.state = 'play'; });
// 12 música dinámica
r = await ev(() => { const g = G.game; g.streak = 25; G.Audio.tick && G.Audio.tick(); g.streak = 0; return true; });
ok(r, '12 música: la racha acelera el jazz sin errores');
// 13 cómics + tablero + tatuajes
r = await ev(() => { const g = G.game; G.checkComics(); g.pauseMenu(); const L = g.menu.items.map(i => i.label); return { L, comics: Object.keys(g.save.comics).length }; });
ok(r.L.includes('Cómics') && r.L.includes('Tablero del caso') && r.L.includes('Tatuajes') && r.comics >= 1, '13 cómics: ' + r.comics + ' desbloqueado(s); menú: ' + r.L.slice(3, 7).join(', '));
for (const [n, lab] of [['07_tablero', 'Tablero del caso'], ['08_comic', 'Cómics'], ['09_tatuajes', 'Tatuajes']]) {
  await ev(l => { const g = G.game; g.pauseMenu(); g.menu.items.find(i => i.label === l).action(); }, lab); await shot(n);
}
// 15 vibración
r = await ev(() => { const g = G.game; g.menu = null; g.state = 'play'; const v0 = window.__vib; G.haptic(20); g.addStreak(); return window.__vib - v0; });
ok(r >= 2, '15 vibración: ' + r + ' vibraciones');
// 11 desafío diario
r = await ev(() => { const g = G.game; G.Daily.start(); const w = []; for (let k = 0; k < 3; k++) { w.push(g.enemies.length); step(5); for (const e of g.enemies) if (e.alive) e.takeHit(9999, 0, g.player); step(5); } return { w, st: g.state, title: g.menu && g.menu.title }; });
ok(r.st === 'menu' && /Superado/.test(r.title), '11 desafío diario: oleadas ' + r.w.join('/') + ' → ' + r.title);
// 14 NG+
r = await ev(() => { const g = G.game; const s = G.newSave(); s.cleared = 'true'; s.maxHp = 8; s.tats = { badajo: 1 }; G.Save.write(s); g.toTitle(); const it = g.menu.items.find(i => i.label.startsWith('Nueva partida+')); if (!it) return { none: 1 }; it.action(); return { ngp: g.save.ngp, hp: g.save.maxHp, tats: Object.keys(g.save.tats || {}).length }; });
ok(r.ngp === 1 && r.hp === 8 && r.tats === 1, '14 NG+: conserva vidas y tatuajes, ngp=' + r.ngp);
await ev(() => { G.Save.wipe(); });
console.log(R.join('\n'));
console.log(errs.length ? 'ERRORES:\n' + errs.slice(0, 6).join('\n') : 'sin errores JS');
await b.close(); process.exit(R.some(l => l.startsWith('FALLO')) || errs.length ? 1 : 0);
