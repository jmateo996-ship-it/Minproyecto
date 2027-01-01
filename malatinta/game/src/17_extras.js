// MALA TINTA — extras: tatuajes, decisiones, ciudad viva, interrogatorios, detective, lluvia,
// jefes que aprenden, casino, persecuciones, fotomatón, desafío diario, cómics, NG+ y vibración.
(function () {
'use strict';
const g = G.game, TILE = G.TILE, I = G.Input;
const FONT = 'sans-serif', FONT_T = 'Georgia, serif';
const S = () => g.save;
const ensure = () => { const s = S(); if (!s) return null; for (const k of ['tats', 'moral', 'clr', 'vis', 'revealed', 'clues', 'cases', 'comics', 'uniq']) s[k] = s[k] || {}; s.wins = s.wins || 0; return s; };
const txt = (ctx, s, x, y, col, font, align) => { ctx.font = font || '11px ' + FONT; ctx.fillStyle = col || '#fff'; ctx.textAlign = align || 'left'; ctx.fillText(s, x, y); };
const wrap = (ctx, s, x, y, w, lh) => { const words = s.split(' '); let line = ''; for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (ctx.measureText(t).width > w && line) { ctx.fillText(line, x, y); y += lh; line = wd; } else line = t; } if (line) ctx.fillText(line, x, y); return y + lh; };
const panel = (ctx, x, y, w, h, a) => { ctx.fillStyle = 'rgba(12,6,14,' + (a || 0.92) + ')'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = 'rgba(255,61,110,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); };

// ---------------- 15 · vibración ----------------
G.haptic = function (ms) {
  if (!g.opts || g.opts.haptic === false || g.auto) return;
  try { if (globalThis.AndroidBridge && AndroidBridge.vibrate) AndroidBridge.vibrate(String(ms)); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { }
};

// ---------------- 1 · tatuajes ----------------
G.TATS = {
  badajo: { n: 'Barril roto', p: 'dmg', v: 0.08, d: '+8% daño' },
  grillo: { n: 'Rata coronada', p: 'res', v: 0.15, d: '+15% tinta por golpe' },
  pastor: { n: 'Cruz invertida', p: 'slow', v: 0.3, d: '+0,3 s de tiempo bala' },
  hermanas: { n: 'Garfios gemelos', p: 'chips', v: 0.1, d: '+10% fichas' },
  reina: { n: 'Mascarón', p: 'dmg', v: 0.08, d: '+8% daño' },
  cangrejo: { n: 'Tenaza', p: 'streak', v: 1.5, d: 'la racha dura +1,5 s' },
  pata: { n: 'Herradura de neón', p: 'charge', v: 0.12, d: 'latigazo cargado más rápido' },
  anguila: { n: 'Cuchillo de carnicero', p: 'res', v: 0.15, d: '+15% tinta por golpe' },
  coro: { n: 'La soga', p: 'slow', v: 0.3, d: '+0,3 s de tiempo bala' },
  centinela: { n: 'Naipe marcado', p: 'chips', v: 0.1, d: '+10% fichas' },
  oyama: { n: 'Corazón y puñal', p: 'dmg', v: 0.12, d: '+12% daño' }
};
G.TAT_COMBOS = [
  { id: 'marinero', n: 'Marinero', a: ['pastor', 'reina'], d: 'el doble salto suelta una onda de tinta que hiere' },
  { id: 'casa', n: 'La casa gana', a: ['hermanas', 'centinela'], d: 'la racha aguanta un golpe por sala' },
  { id: 'carnicero', n: 'Carnicero', a: ['anguila', 'coro'], d: 'rematar con latigazo cargado cura 1 vida' },
  { id: 'hermandad', n: 'Hermandad', a: ['badajo', 'grillo'], d: '+1 vida máxima' }
];
const tatSum = p => { const s = S(); let v = 0; if (!s || !s.tats) return 0; for (const k in s.tats) if (G.TATS[k] && G.TATS[k].p === p) v += G.TATS[k].v; return v; };
const combo = id => { const s = S(); if (!s || !s.tats) return false; const c = G.TAT_COMBOS.find(c => c.id === id); return c.a.every(k => s.tats[k]); };
G.addTattoo = function (kind) {
  const s = ensure(); if (!s || !G.TATS[kind] || s.tats[kind]) return;
  s.tats[kind] = 1;
  const t = G.TATS[kind];
  g.later(5.5, () => {
    g.showToast('Tatuaje: ' + t.n, t.d, 4);
    for (const c of G.TAT_COMBOS) if (c.a.includes(kind) && combo(c.id)) { g.later(4.5, () => g.showToast('Combinación: ' + c.n, c.d, 5)); if (c.id === 'hermandad' && !s.flags.hermandad) { s.flags.hermandad = 1; s.maxHp++; } }
    g.writeSave();
  });
};
const P = G.Player.prototype;
const baseDmg = P.dmg; P.dmg = function () { const rem = Object.values((S() && S().moral) || {}).filter(v => v === 'r').length; return Math.round(baseDmg.call(this) * (1 + tatSum('dmg') + rem * 0.04)); };
const baseRes = P.gainRes; P.gainRes = function (v) { return baseRes.call(this, v * (1 + tatSum('res'))); };
const baseParry = P.parrySuccess; P.parrySuccess = function (src) { const r = baseParry.call(this, src); g.slowT = (g.slowT || 0) + tatSum('slow'); G.haptic([20, 30, 40]); return r; };
const baseStreak = g.addStreak; g.addStreak = function () { baseStreak.call(this); this.streakT += tatSum('streak'); G.haptic(12); };
const baseMul = g.streakMul; g.streakMul = function () { return baseMul.call(this) * (1 + tatSum('chips') + (S() && S().uniq && S().uniq.dado ? 0.1 : 0)); };
g.loseStreak = function () { if (!this.streak) return; if (combo('casa') && this.casaRoom !== this.room.id) { this.casaRoom = this.room.id; G.FX.text(this.player.x + 8, this.player.y - 20, 'LA CASA GANA', '#ffd36b'); return; } this.streak = 0; this.streakT = 0; };
const baseHurt = P.hurt; P.hurt = function (d, sx, opts) {
  const s = S();
  if (s && s.uniq && s.uniq.as && g.asRoom !== g.room.id && this.iT <= 0 && !(opts && opts.unblockable) && !(this.parryT > 0)) { g.asRoom = g.room.id; this.iT = 0.8; G.FX.text(this.x + 8, this.y - 20, 'AS EN LA MANGA', '#ffd36b'); G.Audio.sfx('block'); return false; }
  const r = baseHurt.call(this, d, sx, opts); if (r === true) G.haptic(80); return r;
};
const basePhys = P.physics; P.physics = function (dt, room, mx, up, down) {
  const had = this.canDJ, wasG = this.onGround;
  this.chargeNeed = 0.42 - tatSum('charge');
  basePhys.call(this, dt, room, mx, up, down);
  if (had && !this.canDJ && !wasG && !this.onGround && combo('marinero')) { const c = this.center(); g.areaDamage(c.x, c.y + 20, 70, Math.round(this.dmg() * 0.8), this); G.FX.ring(c.x, c.y + 20, 6, 70, 'rgba(120,80,255,1)', 0.35, 3); }
};
g.onHeavyKill = function () { if (combo('carnicero') && this.player.hp < this.save.maxHp) { this.player.hp++; G.FX.text(this.player.x + 8, this.player.y - 20, '+1 ♥', '#ff3d6e'); G.Audio.sfx('heal'); } };
// tatuajes visibles sobre Lía
const baseIru = G.drawIru; G.drawIru = function (ctx, p) {
  baseIru(ctx, p);
  const s = S(); if (!s || !s.tats) return; const n = Object.keys(s.tats).length; if (!n) return;
  ctx.save(); ctx.fillStyle = 'rgba(255,61,110,0.9)';
  for (let i = 0; i < n; i++) { const x = p.x + 8 + p.face * (i % 2 ? 3 : -2), y = p.y + 14 + (i >> 1) * 3; ctx.fillRect(x, y, 1.5, 1.5); }
  ctx.restore();
};

// ---------------- 2 · decisiones morales ----------------
G.BOSS_NAMES = { pastor: 'El Padre Anselmo', reina: 'El Mascarón', pata: 'El Vaquero de Neón', coro: 'Los Colgados', oyama: 'La Madre' };
G.moralChoice = function (kind, go) {
  const s = ensure(); if (!s) return go();
  const done = v => { s.moral[kind] = v; g.menu = null; g.state = 'play';
    if (v === 'r') { s.salt += 40; g.showToast('Lo has rematado', '+40 fichas · +4% daño. La tinta te gusta un poco más.', 4); }
    else g.showToast('Lo has dejado marchar', 'Te debe una. En El Fondo lo recordará.', 4);
    G.haptic(50); g.later(0.6, go); };
  if (g.auto) return done('p');
  const name = G.BOSS_NAMES[kind] || 'Tu enemigo';
  g.menu = new G.Menu(name + ' está en el suelo, suplicando', [
    { label: 'Perdonarle la vida', right: 'te deberá un favor', action: () => done('p') },
    { label: 'Rematarlo', right: '+fichas, +daño', action: () => done('r') }
  ], { w: 380 });
  g.state = 'menu';
};
G.pickEnding = function () {
  const s = ensure(), ec = Object.keys(s.echoes).length, rem = Object.values(s.moral).filter(v => v === 'r').length;
  if (rem >= 3) return 'sangre';
  return ec >= 16 ? 'true' : 'normal';
};
const spared = () => Object.values((S() && S().moral) || {}).filter(v => v === 'p').length;

// ---------------- 3 · la ciudad recuerda · 14 · NG+ ----------------
const chapter = () => { const s = S(); if (!s) return 0; return ['C7', 'J7', 'S7', 'E7', 'T7'].filter(id => s.flags['b:' + id]).length; };
const baseSpawn = g.spawnRoomEntities;
g.spawnRoomEntities = function (r) {
  baseSpawn.call(this, r);
  const s = ensure(); if (!s) return;
  if (!this.daily) s.vis[r.id] = (s.vis[r.id] || 0) + 1;
  this.hadFoes = this.enemies.length > 0; this.puddles = []; this.chase = null;
  const elite = e => { e.elite = true; e.hp = e.maxHp = Math.round(e.maxHp * 1.8); };
  if (s.ngp) for (const e of this.enemies) { e.hp = e.maxHp = Math.round(e.maxHp * (1 + 0.5 * s.ngp)); if (Math.random() < 0.3) elite(e); }
  if (!this.daily && s.vis[r.id] >= 3 && !s.clr[r.id] && this.enemies.length) {
    for (const e of this.enemies.slice(0, 2)) elite(e);
    if (s.vis[r.id] === 3) this.showToast('La ciudad no olvida', 'Dejaste este barrio a medias: ahora mandan los matones.', 3.5);
  }
  const gen = r.gen, rnd = G.rng(G.hash(r.id + 'extra'));
  const floor = gen.stand.filter(p => p.floor && !this.nearDoor(r, p.x, p.y, 4));
  // 6 · charcos en los barrios con lluvia
  if ((r.biome === 'V' || r.biome === 'S') && !r.o.boss && !r.o.mini) {
    for (let k = 0; k < 3 && floor.length; k++) {
      const p = floor[Math.floor(rnd() * floor.length)];
      if (gen.t[p.y * gen.W + p.x - 1] === G.TT.SOLID && gen.t[p.y * gen.W + p.x + 1] === G.TT.SOLID && !this.puddles.some(q => Math.abs(q.tx - p.x) < 5))
        this.puddles.push({ tx: p.x, x: (p.x - 1) * TILE, y: p.y * TILE, w: TILE * 3, neon: r.biome === 'S' || k === 0, ph: rnd() * 3 });
    }
  }
  // 5 · pistas del tablero
  const ci = G.CLUES.findIndex(c => c.room === r.id);
  if (ci >= 0 && !s.clues[ci] && floor.length) { const p = floor[Math.floor(floor.length * 0.3)]; this.items.push({ kind: 'clue', idx: ci, x: p.x * TILE + 16, y: p.y * TILE - 18 }); }
  // 8 · mesa de dados
  if (r.id === 'T5') { const b = this.bellPos(r); this.items.push({ kind: 'dice', x: b.x + 130, y: b.y }); }
  // 9 · persecución
  if (G.CHASES[r.id] && !s.flags['chase:' + r.id]) { const p = gen.stand.find(q => q.floor && q.x > 2 && q.x < 9) || floor[0]; if (p) this.items.push({ kind: 'chase', x: p.x * TILE + 16, y: p.y * TILE }); }
};
const baseEDraw = G.Enemy.prototype.draw;
G.Enemy.prototype.draw = function (ctx, t) { if (this.elite && this.alive) G.glow(ctx, this.x + this.w / 2, this.y + this.h / 2, 30, 'rgba(255,30,60,1)', 0.45 + Math.sin(t * 6) * 0.15); baseEDraw.call(this, ctx, t); };

// ---------------- 4 · interrogatorios ----------------
G.interrogate = function (e) {
  const s = ensure();
  const reveal = () => {
    const cur = g.room; let best = null, bd = 1e9;
    for (const r of G.world.list) if (r.o.echo !== undefined && !s.echoes[r.o.echo] && !s.visited[r.id] && !s.revealed[r.id]) { const d = Math.abs(r.x - cur.x) + Math.abs(r.y - cur.y); if (d < bd) { bd = d; best = r; } }
    if (!best) best = G.world.list.find(r => !s.visited[r.id] && !s.revealed[r.id]);
    if (!best) return g.showToast('No sabe nada que tú no sepas', 'Ya conoces cada rincón del puerto.', 3);
    s.revealed[best.id] = 1; g.writeSave();
    g.showToast('«Vale, vale… ' + best.name + '»', 'Marcado en el mapa: allí hay algo de Teo.', 4);
  };
  const end = () => { g.menu = null; g.state = 'play'; e.asked = true; if (e.alive) e.die(); };
  g.menu = new G.Menu('Interrogatorio — el matón tiembla', [
    { label: 'Amenazar', right: '60%: habla', action: () => { end(); if (Math.random() < 0.6) reveal(); else { g.showToast('Te escupe a la cara', 'Y sale corriendo.', 2.5); } } },
    { label: 'Sobornar (15 fichas)', right: 'siempre habla', disabled: s.salt < 15, action: () => { s.salt -= 15; end(); reveal(); } },
    { label: 'Mentir: «la poli viene»', right: '40%: suelta la cartera', action: () => { end(); if (Math.random() < 0.4) { s.salt += 30; G.Audio.sfx('salt'); g.showToast('Se lo traga', 'Suelta 30 fichas y huye.', 2.5); } else g.showToast('No cuela', 'Huye riéndose de ti.', 2.5); } }
  ], { w: 380, back: end });
  g.state = 'menu';
};

// ---------------- 5 · modo detective ----------------
G.CLUES = [
  { room: 'V2', n: 'Cerilla del Casino', t: 'Una caja de cerillas del Casino Ovidia. Teo no fumaba.' },
  { room: 'V5', n: 'Huella de bota', t: 'Talla grande, suela de goma de matadero.' },
  { room: 'C2', n: 'Nota mojada', t: '«Cámara 9. A las tres. Ven solo.» Letra de Teo.' },
  { room: 'C6', n: 'Vial vacío', t: 'Tinta negra con olor a mar. Etiqueta: «Lote 9».' },
  { room: 'J1', n: 'Albarán', t: 'Cien bidones «de pintura» para El Fondo. Firma: M.' },
  { room: 'J6', n: 'Cuaderno de bitácora', t: '«La tinta despierta cuando hay luna nueva.»' },
  { room: 'S3', n: 'Pagaré', t: 'Teo debía 40.000 al Casino. Alguien lo pagó de golpe.' },
  { room: 'S8', n: 'Foto rota', t: 'Teo y La Madre, brindando. La fecha: hace dos años.' },
  { room: 'E3', n: 'Ficha de oro', t: 'Sólo hay tres en la ciudad. Esta tiene sangre.' },
  { room: 'E6', n: 'Guante de látex', t: 'Talla pequeña. Dentro, un tatuaje a medio lavar.' },
  { room: 'T2', n: 'Partida de bautismo', t: '«Madre: Ovidia Carmín.» La Madre tiene nombre.' },
  { room: 'T6', n: 'Llave de la Cámara 9', t: 'Con un llavero: un corazón atravesado por un puñal.' }
];
G.CASES = [
  { n: 'La última noche de Teo', c: [0, 1, 2], s: 'Teo fue a la Cámara 9 por su propio pie. Alguien del Casino le esperaba.' },
  { n: 'El lote 9', c: [3, 4, 5], s: 'La tinta no es droga: es algo vivo que baja al Fondo en bidones.' },
  { n: 'Las deudas', c: [6, 7, 8], s: 'La Madre pagó la deuda de Teo. Y Teo le pagó con algo peor.' },
  { n: 'Quién es La Madre', c: [9, 10, 11], s: 'Ovidia Carmín. La dueña del Casino. La que te tatuó a ti.' }
];
const checkCases = () => {
  const s = ensure();
  G.CASES.forEach((k, i) => { if (!s.cases[i] && k.c.every(c => s.clues[c])) { s.cases[i] = 1; s.salt += 120; g.later(1, () => g.showToast('Caso cerrado: ' + k.n, k.s + ' (+120 fichas)', 6)); } });
  G.checkComics();
};
G.checkCases = checkCases;
class Board {
  constructor(back) { this.back = back; this.opts = {}; this.rects = []; }
  update() { if (I.pressed('back') || I.pressed('pause') || I.pressed('ok') || I.pressed('attack') || I.pressed('jump') || G.Touch.takeTap()) this.back(); }
  draw(ctx) {
    const W = G.VW, H = G.VH, s = ensure();
    ctx.fillStyle = '#6b4a2a'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let i = 0; i < 180; i++) ctx.fillRect((i * 97) % W, (i * 53) % H, 2, 2);
    txt(ctx, 'TABLERO — ' + Object.keys(s.clues).length + '/12 pistas', W / 2, 20, '#fff3d6', 'bold 14px ' + FONT_T, 'center');
    const cw = (W - 40) / 4;
    G.CASES.forEach((k, i) => {
      const x0 = 20 + i * cw, pts = [];
      txt(ctx, k.n, x0 + cw / 2, 40, s.cases[i] ? '#ffd36b' : '#f0e0c0', 'bold 10px ' + FONT, 'center');
      k.c.forEach((ci, j) => {
        const x = x0 + 10 + (j % 2) * (cw / 2 - 6), y = 52 + j * 74, got = s.clues[ci];
        ctx.save(); ctx.translate(x + 40, y + 34); ctx.rotate((j - 1) * 0.06); ctx.fillStyle = got ? '#f3efe6' : 'rgba(0,0,0,0.25)'; ctx.fillRect(-40, -34, 80, 66);
        if (got) { ctx.fillStyle = '#222'; ctx.fillRect(-34, -28, 68, 34); ctx.fillStyle = '#ff3d6e'; ctx.fillRect(-4, -14, 8, 8); ctx.font = '8px ' + FONT; ctx.fillStyle = '#222'; ctx.textAlign = 'center'; ctx.fillText(G.CLUES[ci].n, 0, 18); }
        else { ctx.font = 'bold 20px ' + FONT; ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.textAlign = 'center'; ctx.fillText('?', 0, 6); }
        ctx.fillStyle = '#c0182c'; ctx.beginPath(); ctx.arc(0, -32, 3, 0, 7); ctx.fill(); ctx.restore();
        if (got) pts.push([x + 40, y + 2]);
      });
      ctx.strokeStyle = '#d0102a'; ctx.lineWidth = 1.5; ctx.beginPath(); pts.forEach((p, n) => n ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
      if (s.cases[i]) { ctx.font = '9px ' + FONT; ctx.fillStyle = '#fff3d6'; ctx.textAlign = 'left'; wrap(ctx, k.s, x0 + 4, H - 40, cw - 8, 11); }
    });
    txt(ctx, 'Las pistas sólo se ven con la MIRADA activa', W / 2, H - 6, 'rgba(255,255,255,0.7)', '9px ' + FONT, 'center');
  }
}

// ---------------- 7 · los jefes aprenden ----------------
g.learnMod = function (e, p, d) {
  if (!this.boss || !this.boss.alive || !this.boss.hittables().includes(e)) return d;
  const key = p.heavy ? 'H' : p.atkDir + (p.atkDir === 'f' ? p.atkCombo : '');
  if (key === this.learnKey) this.learnN++; else { if (this.learnN >= 4) G.FX.text(p.x + 8, p.y - 24, '¡LE PILLASTE!', '#8ffff0'); this.learnKey = key; this.learnN = 1; }
  if (this.learnN >= 4) { if (this.learnN === 4) { G.FX.text(e.x + (e.w || 0) / 2, e.y - 10, 'TE HA CALADO: CAMBIA DE GOLPE', '#ffd36b'); G.Audio.sfx('block'); } return Math.max(1, Math.round(d * 0.3)); }
  return d;
};

// ---------------- 8 · casino jugable ----------------
const DIE = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
G.UNIQ = { dado: { n: 'Dado trucado', d: '+10% fichas para siempre' }, ficha: { n: 'Ficha de oro', d: '+1 vida máxima' }, as: { n: 'As en la manga', d: 'el primer golpe en cada sala no te hiere' } };
G.diceMenu = function (msg) {
  const s = ensure();
  const bet = n => () => {
    const r = () => 1 + Math.floor(Math.random() * 6), a = [r(), r()], b = [r(), r()], pa = a[0] + a[1], pb = b[0] + b[1];
    const dbl = a[0] === a[1] && pa > pb;
    let m = 'Tú ' + DIE[a[0] - 1] + DIE[a[1] - 1] + ' ' + pa + '  ·  Casa ' + DIE[b[0] - 1] + DIE[b[1] - 1] + ' ' + pb + '  —  ';
    if (pa > pb) { const w = n * (dbl ? 3 : 2); s.salt += w - n; s.wins++; m += dbl ? '¡DOBLES! +' + (w - n) : 'Ganas +' + (w - n); G.Audio.sfx('salt'); G.haptic(30);
      const next = Object.keys(G.UNIQ).find(k => !s.uniq[k]);
      if (s.wins % 3 === 0 && next) { s.uniq[next] = 1; if (next === 'ficha') s.maxHp++; g.showToast('Premio único: ' + G.UNIQ[next].n, G.UNIQ[next].d, 5); }
    } else { s.salt -= n; m += pa === pb ? 'Empate: la casa gana' : 'Pierdes ' + n; G.Audio.sfx('block'); }
    g.writeSave(); G.diceMenu(m);
  };
  const items = [10, 50, 100].map(n => ({ label: 'Apostar ' + n + ' fichas', disabled: s.salt < n, action: bet(n) }));
  items.push({ label: 'Premios únicos', right: Object.keys(s.uniq).length + '/3 · cada 3 victorias', action: () => g.showToast('Premios del Casino', Object.keys(G.UNIQ).map(k => (s.uniq[k] ? '✓ ' : '· ') + G.UNIQ[k].n).join('   '), 4) });
  items.push({ label: 'Levantarse', action: () => { g.menu = null; g.state = 'play'; } });
  g.menu = new G.Menu(msg || 'Dados con La Perla — tienes ' + s.salt + ' fichas', items, { w: 420, back: () => { g.menu = null; g.state = 'play'; } });
  g.state = 'menu';
};

// ---------------- 9 · persecuciones ----------------
G.CHASES = { S2: { n: 'El incendio del Hotel', spd: 170, col: ['rgba(255,120,30,', 'rgba(60,20,10,'] }, C2: { n: 'La riada', spd: 160, col: ['rgba(157,255,58,', 'rgba(20,40,10,'] } };
const startChase = () => {
  const c = G.CHASES[g.room.id], p = g.player;
  g.chase = { x: p.x - 240, x0: p.x - 240, spd: c.spd, sx: p.x, sy: p.y, c };
  g.showToast(c.n, '¡Corre hasta el otro lado! Esprinta y salta de pared en pared.', 2.5); G.haptic(60);
};

// ---------------- ganchos de interacción / mundo ----------------
const baseInteract = g.updateInteract;
g.updateInteract = function () {
  baseInteract.call(this);
  const p = this.player, c = p.center(), s = ensure();
  for (const it of this.items) {
    const d = G.dist(c.x, c.y, it.x, it.y - 20);
    if (it.kind === 'clue' && !it.taken && this.echoT > 0 && d < 34) { it.taken = 1; s.clues[it.idx] = 1; G.Audio.sfx('pickup'); G.haptic(25); const k = G.CLUES[it.idx]; this.showToast('Pista: ' + k.n, k.t, 4.5); checkCases(); this.writeSave(); }
    if (it.kind === 'dice' && d < 60 && !this.auto) this.interact = { x: it.x, y: it.y - 40, label: 'Jugar a los dados', act: () => G.diceMenu() };
    if (it.kind === 'chase' && d < 50 && !this.chase && !this.auto) this.interact = { x: it.x, y: it.y - 40, label: 'Persecución', act: startChase };
  }
  if (!this.interact && !this.auto && !this.boss) {
    for (const e of this.enemies) if (e.alive && !e.asked && !e.c.fly && e.hp <= e.maxHp * 0.35 && G.dist(c.x, c.y, e.x + e.w / 2, e.y + e.h / 2) < 56) { this.interact = { x: e.x + e.w / 2, y: e.y - 14, label: 'Interrogar', act: () => G.interrogate(e) }; break; }
  }
  if (this.interact && this.interact.label !== 'Descansar' && (I.pressed('use') || (I.pressed('up') && !I.touch.up)) && p.onGround && ['Jugar a los dados', 'Persecución', 'Interrogar'].includes(this.interact.label)) { const a = this.interact.act; this.interact = null; a(); }
};
const baseTick = g.tickWorld;
g.tickWorld = function (dt, frozen) {
  baseTick.call(this, dt, frozen);
  if (frozen || dt === 0 || this.state !== 'play') return;
  const s = ensure(), p = this.player;
  if (s && this.hadFoes && !this.daily && !s.clr[this.room.id] && !this.enemies.some(e => e.alive)) { s.clr[this.room.id] = 1; this.hadFoes = false; }
  // charcos con neón: chispazo cada 3 s
  for (const q of this.puddles || []) {
    if (!q.neon) continue;
    const ph = (this.t + q.ph) % 3; q.zap = ph > 2.6; q.warn = ph > 2.1 && !q.zap;
    if (!q.zap) { q.hitSet = null; continue; }
    q.hitSet = q.hitSet || new Set();
    const inP = (x, y) => x > q.x && x < q.x + q.w && Math.abs(y - q.y) < 8;
    for (const e of this.enemies) if (e.alive && !q.hitSet.has(e) && inP(e.x + e.w / 2, e.y + e.h)) { q.hitSet.add(e); e.takeHit(25, 0, { x: q.x + q.w / 2, y: q.y }); G.FX.text(e.x, e.y - 8, '¡ZAS!', '#8ffff0'); }
    if (!q.hitSet.has(p) && inP(p.x + p.w / 2, p.y + p.h) && p.onGround) { q.hitSet.add(p); p.hurt(1, q.x + q.w / 2, { parryable: false }); }
  }
  // persecución
  const ch = this.chase;
  if (ch) {
    ch.x += ch.spd * dt;
    const W = this.room.gen.W * TILE;
    if (p.x > W - 5 * TILE) { this.chase = null; s.flags['chase:' + this.room.id] = 1; s.salt += 100; this.items = this.items.filter(i => i.kind !== 'chase'); this.showToast('¡Escapaste!', '+100 fichas', 3); G.Audio.sfx('ability'); G.haptic([30, 40, 30]); this.writeSave(); }
    else if (p.x < ch.x + 20) { p.hurt(1, p.x - 40, { parryable: false, unblockable: true }); if (!p.dead) { p.place(ch.sx, ch.sy); p.vx = p.vy = 0; ch.x = ch.x0; this.snapCam(); } }
  }
  // favores: los jefes perdonados ayudan en El Fondo
  if (this.boss && this.boss.alive && this.bossShown && this.room.id === 'K2' && spared()) {
    this.favorT = (this.favorT || 0) + dt;
    if (this.favorT > 10 / spared()) { this.favorT = 0; const hs = this.boss.hittables(); const h = hs[Math.floor(Math.random() * hs.length)], hb = h && h.hurtbox && h.hurtbox();
      if (hb) { h.takeHit(Math.round(p.dmg() * 1.5), 0, p); G.FX.ring(hb.x + hb.w / 2, hb.y + hb.h / 2, 6, 60, 'rgba(255,211,107,1)', 0.4, 3); G.FX.text(hb.x + hb.w / 2, hb.y - 10, 'UN FAVOR PAGADO', '#ffd36b'); } }
  }
  // desafío diario
  if (this.daily && !this.daily.done) G.Daily.tick(dt);
};
const baseCam = g.updateCam;
g.updateCam = function (dt, snap) {
  baseCam.call(this, dt, snap);
  if (this.chase) { const W = this.room.gen.W * TILE; this.cam.x = G.clamp(Math.max(this.cam.x, this.chase.x - 40), 0, Math.max(0, W - G.VW)); }
};
const baseLoad = g.loadRoom;
g.loadRoom = function (id, a, b) { this.chase = null; return baseLoad.call(this, id, a, b); };
const baseDeath = g.onDeath;
g.onDeath = function () { if (this.daily) return G.Daily.finish(false); return baseDeath.call(this); };

// dibujo en el mundo (bajo las entidades)
G.drawExtras = function (ctx, gg) {
  for (const q of gg.puddles || []) {
    ctx.fillStyle = q.zap ? 'rgba(140,255,240,0.55)' : 'rgba(20,30,60,0.75)'; ctx.fillRect(q.x + 4, q.y - 2, q.w - 8, 4);
    ctx.save(); ctx.beginPath(); ctx.rect(q.x + 4, q.y - 2, q.w - 8, 14); ctx.clip(); ctx.translate(0, q.y * 2 - 2); ctx.scale(1, -1); ctx.globalAlpha = 0.35;
    for (const e of gg.enemies) if (e.alive && Math.abs(e.x - q.x - q.w / 2) < 90) e.draw(ctx, gg.t);
    if (Math.abs(gg.player.x - q.x - q.w / 2) < 90) G.drawIru(ctx, gg.player);
    ctx.restore();
    if (q.neon) { if (q.warn && Math.floor(gg.t * 16) % 2) { ctx.fillStyle = 'rgba(140,255,240,0.6)'; ctx.fillRect(q.x + 6, q.y - 3, q.w - 12, 1); }
      if (q.zap) { ctx.strokeStyle = '#d8fffb'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = 0; i < 5; i++) { const x = q.x + 6 + Math.random() * (q.w - 12); ctx.moveTo(x, q.y); ctx.lineTo(x + (Math.random() - 0.5) * 10, q.y - 8 - Math.random() * 14); } ctx.stroke(); G.glow(ctx, q.x + q.w / 2, q.y - 4, 50, 'rgba(120,255,240,1)', 0.5); }
      ctx.fillStyle = '#222'; ctx.fillRect(q.x + q.w - 10, q.y - 14, 2, 12); ctx.fillStyle = '#ff3d6e'; ctx.fillRect(q.x + q.w - 12, q.y - 16, 6, 3); }
  }
};
// dibujo en el mundo (sobre las entidades)
G.drawExtrasTop = function (ctx, gg) {
  const ch = gg.chase; if (!ch) return;
  const gr = ctx.createLinearGradient(ch.x - 200, 0, ch.x + 30, 0); gr.addColorStop(0, ch.c.col[1] + '0.95)'); gr.addColorStop(0.8, ch.c.col[0] + '0.7)'); gr.addColorStop(1, ch.c.col[0] + '0)');
  ctx.fillStyle = gr; ctx.fillRect(gg.cam.x - 10, gg.cam.y, ch.x + 30 - gg.cam.x + 10, G.VH);
  if (Math.random() < 0.8) G.FX.add({ x: ch.x + Math.random() * 20, y: gg.cam.y + Math.random() * G.VH, vx: 60, vy: -40, life: 0.5, max: 0.5, col: ch.c.col[0] + '0.8)', size: 3, g: 0, drag: 0.95 });
};
const baseItem = g.drawItem;
g.drawItem = function (ctx, it) {
  if (it.kind === 'clue') { if (it.taken || this.echoT <= 0) return; const a = Math.min(1, this.echoT); ctx.globalAlpha = a; G.glow(ctx, it.x, it.y, 22, 'rgba(255,61,110,1)', 0.6); ctx.fillStyle = '#f3efe6'; ctx.fillRect(it.x - 6, it.y - 8, 12, 14); ctx.fillStyle = '#c0182c'; ctx.fillRect(it.x - 2, it.y - 4, 4, 4); ctx.globalAlpha = 1; return; }
  if (it.kind === 'dice') { ctx.fillStyle = '#1f5a3a'; ctx.fillRect(it.x - 30, it.y - 24, 60, 8); ctx.fillStyle = '#3a1a10'; ctx.fillRect(it.x - 26, it.y - 16, 4, 16); ctx.fillRect(it.x + 22, it.y - 16, 4, 16); ctx.fillStyle = '#fff'; ctx.fillRect(it.x - 8, it.y - 32, 7, 7); ctx.fillRect(it.x + 2, it.y - 31, 7, 7); ctx.fillStyle = '#111'; ctx.fillRect(it.x - 5, it.y - 29, 2, 2); ctx.fillRect(it.x + 5, it.y - 28, 2, 2); G.glow(ctx, it.x, it.y - 30, 30, 'rgba(255,211,107,1)', 0.3); return; }
  if (it.kind === 'chase') { ctx.fillStyle = '#2a2a30'; ctx.fillRect(it.x - 1, it.y - 34, 3, 34); ctx.fillStyle = '#ff3d6e'; ctx.fillRect(it.x - 12, it.y - 40, 26, 12); ctx.font = 'bold 7px sans-serif'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText('¡CORRE!', it.x + 1, it.y - 31); return; }
  return baseItem.call(this, ctx, it);
};
// capa noir: luz por capítulo y noche eterna en NG+
const baseNoir = G.drawNoir;
G.drawNoir = function (ctx, gg) {
  const s = S(), ch = chapter(), VW = G.VW, VH = G.VH;
  if (s && s.ngp) { ctx.fillStyle = 'rgba(10,0,40,0.28)'; ctx.fillRect(0, 0, VW, VH); }
  else if (ch) { ctx.fillStyle = ['', 'rgba(60,0,20,0.06)', 'rgba(80,0,20,0.09)', 'rgba(90,10,10,0.12)', 'rgba(60,20,60,0.12)', 'rgba(255,120,80,0.08)'][ch]; ctx.fillRect(0, 0, VW, VH); }
  baseNoir(ctx, gg);
  if (gg.daily) G.Daily.hud(ctx);
};

// ---------------- 10 · fotomatón ----------------
const FILTERS = ['Cómic', 'Noir', 'Sangre'];
class Photo {
  constructor(back) { this.back = back; this.opts = {}; this.rects = []; this.f = 0; g.photoNoHud = true; g.render(G.canvas.getContext('2d')); g.photoNoHud = false; this.src = G.mkCanvas(G.canvas.width, G.canvas.height); this.src.getContext('2d').drawImage(G.canvas, 0, 0); this.make(); }
  make() {
    const c = G.mkCanvas(this.src.width, this.src.height), x = c.getContext('2d'); x.drawImage(this.src, 0, 0);
    const im = x.getImageData(0, 0, c.width, c.height), d = im.data, f = FILTERS[this.f];
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], gg = d[i + 1], b = d[i + 2], l = 0.3 * r + 0.59 * gg + 0.11 * b;
      if (f === 'Cómic') { d[i] = Math.round(r / 64) * 64; d[i + 1] = Math.round(gg / 64) * 64; d[i + 2] = Math.round(b / 64) * 64; }
      else if (f === 'Noir') { const red = r > gg * 1.6 && r > b * 1.4 && r > 90; const v = G.clamp((l - 25) * 2.1, 0, 255); if (red) { d[i] = 230; d[i + 1] = 30; d[i + 2] = 60; } else d[i] = d[i + 1] = d[i + 2] = v; }
      else { const v = G.clamp((l - 30) * 1.5, 0, 255); d[i] = v; d[i + 1] = v * 0.25; d[i + 2] = v * 0.3; }
    }
    x.putImageData(im, 0, 0);
    const k = c.width / G.VW;
    if (f === 'Cómic') { x.fillStyle = 'rgba(0,0,0,0.18)'; for (let yy = 0; yy < c.height; yy += 5 * k) for (let xx = (yy / (5 * k)) % 2 ? 2.5 * k : 0; xx < c.width; xx += 5 * k) { x.beginPath(); x.arc(xx, yy, 0.9 * k, 0, 7); x.fill(); } }
    x.lineWidth = 10 * k; x.strokeStyle = f === 'Cómic' ? '#111' : '#f3efe6'; x.strokeRect(0, 0, c.width, c.height);
    x.fillStyle = f === 'Cómic' ? '#ffe14a' : '#111'; x.fillRect(14 * k, c.height - 40 * k, 150 * k, 24 * k); x.strokeStyle = '#111'; x.lineWidth = 2 * k; x.strokeRect(14 * k, c.height - 40 * k, 150 * k, 24 * k);
    x.fillStyle = f === 'Cómic' ? '#111' : '#ff3d6e'; x.font = 'italic bold ' + (14 * k) + 'px Georgia, serif'; x.fillText('MALA TINTA', 24 * k, c.height - 23 * k);
    this.out = c;
  }
  save() {
    const url = this.out.toDataURL('image/jpeg', 0.9);
    try {
      if (globalThis.AndroidBridge && AndroidBridge.savePhoto) { const ok = AndroidBridge.savePhoto(url); g.showToast(ok ? 'Foto guardada' : 'No se pudo guardar', ok ? 'Está en tu galería (Pictures/MalaTinta).' : '', 3); }
      else { const a = document.createElement('a'); a.href = url; a.download = 'malatinta-' + Date.now() + '.jpg'; document.body.appendChild(a); a.click(); a.remove(); g.showToast('Foto guardada', 'Revisa tus descargas.', 3); }
    } catch (e) { g.showToast('No se pudo guardar', '', 2); }
    G.Audio.sfx('pickup'); G.haptic(30);
  }
  update() {
    if (I.pressed('left')) { this.f = (this.f + 2) % 3; this.make(); }
    if (I.pressed('right')) { this.f = (this.f + 1) % 3; this.make(); }
    if (I.pressed('ok') || I.pressed('attack') || I.pressed('jump')) this.save();
    if (I.pressed('back') || I.pressed('pause')) return this.back();
    let tap; while ((tap = G.Touch.takeTap())) { const r = this.rects.find(r => tap.x >= r.x && tap.x <= r.x + r.w && tap.y >= r.y && tap.y <= r.y + r.h); if (r) r.fn(); }
  }
  draw(ctx) {
    const W = G.VW, H = G.VH; ctx.drawImage(this.out, 0, 0, W, H);
    const bw = 110, y = H - 30; this.rects = [];
    const btn = (x, label, fn) => { ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(x, y, bw, 22); ctx.strokeStyle = '#ff3d6e'; ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, 21); txt(ctx, label, x + bw / 2, y + 15, '#fff', 'bold 10px ' + FONT, 'center'); this.rects.push({ x, y, w: bw, h: 22, fn }); };
    btn(W / 2 - bw * 1.5 - 8, '◀ ' + FILTERS[this.f] + ' ▶', () => { this.f = (this.f + 1) % 3; this.make(); });
    btn(W / 2 - bw / 2, 'GUARDAR FOTO', () => this.save());
    btn(W / 2 + bw / 2 + 8, 'SALIR', () => this.back());
  }
}

// ---------------- 13 · cómics ----------------
G.COMICS = [
  { n: 'Rufo: el primer tatuaje', who: 'tula', cond: s => Object.keys(s.visited).length >= 8, hint: 'Visita 8 lugares', p: ['Rufo tenía quince años cuando entró en La Aguja.', 'Quería un ancla. Se desmayó a la mitad.', 'La madre de Lía terminó el ancla gratis.', '«Por eso te cuido, niña. Es mi deuda.»'] },
  { n: 'La Perla: la mano ganadora', who: 'kesh', cond: s => s.cases[0], hint: 'Cierra el caso 1', p: ['La Perla nunca perdía al póker.', 'Una noche apostó su bar contra La Madre.', 'Perdió. Por primera vez.', 'Desde entonces marca cada carta que toca.'] },
  { n: 'Sor Nieves: la clínica', who: 'mabu', cond: s => Object.keys(s.visited).length >= 20, hint: 'Visita 20 lugares', p: ['Colgó los hábitos el día que abrieron las cloacas.', 'Allí abajo nadie pide papeles, sólo puntos.', 'Cose con hilo de pescar y reza en voz baja.', '«Dios no baja aquí. Yo sí.»'] },
  { n: 'El Chispa: en el aire', who: 'doa', cond: s => s.cases[1], hint: 'Cierra el caso 2', p: ['Radio Chispa emite desde una antena robada.', 'Cuenta lo que la policía calla.', 'La Madre le mandó a dos matones.', 'Siguen colgados de la antena. Bocabajo.'] },
  { n: 'Teo: la última canción', who: 'teo', cond: s => Object.keys(s.echoes).length >= 10, hint: 'Reúne 10 recuerdos', p: ['Teo tocaba el piano en el Casino.', 'Le pagaban en fichas. Y en tinta.', 'La última noche tocó la canción de su hermana.', 'Después bajó a la Cámara 9. No volvió a subir.'] },
  { n: 'La Madre: Ovidia', who: 'madre', cond: s => s.cases[3], hint: 'Cierra el caso 4', p: ['Ovidia Carmín nació en el muelle, como tú.', 'Aprendió a tatuar antes que a leer.', 'Encontró la tinta en el fondo del puerto.', 'Y la tinta la encontró a ella.'] }
];
G.checkComics = function () {
  const s = ensure(); if (!s) return;
  G.COMICS.forEach((c, i) => { if (!s.comics[i] && c.cond(s)) { s.comics[i] = 1; if (!g.auto) g.later(2, () => g.showToast('Cómic desbloqueado', c.n + ' (Pausa → Cómics)', 4)); } });
};
class Comics {
  constructor(back) { this.back = back; this.opts = {}; this.rects = []; const s = ensure(); this.i = Math.max(0, G.COMICS.findIndex((c, i) => s.comics[i])); }
  update() {
    if (I.pressed('left')) this.i = (this.i + 5) % 6; if (I.pressed('right') || I.pressed('ok') || I.pressed('attack') || I.pressed('jump')) this.i = (this.i + 1) % 6;
    if (I.pressed('back') || I.pressed('pause')) return this.back();
    let tap; while ((tap = G.Touch.takeTap())) { if (tap.y < 30 && tap.x > G.VW - 70) return this.back(); this.i = (this.i + (tap.x < G.VW / 2 ? 5 : 1)) % 6; }
  }
  draw(ctx) {
    const W = G.VW, H = G.VH, s = ensure(), c = G.COMICS[this.i], got = s.comics[this.i];
    ctx.fillStyle = '#efe6d2'; ctx.fillRect(0, 0, W, H);
    txt(ctx, (this.i + 1) + '/6 · ' + c.n, 14, 20, '#1a0a10', 'italic bold 14px ' + FONT_T);
    txt(ctx, '✕ cerrar', W - 14, 20, '#a0182c', 'bold 11px ' + FONT, 'right');
    if (!got) { txt(ctx, '🔒 Bloqueado — ' + c.hint, W / 2, H / 2, '#6a5a50', 'bold 14px ' + FONT, 'center'); txt(ctx, '◀ ▶ para pasar', W / 2, H - 12, '#6a5a50', '10px ' + FONT, 'center'); return; }
    const pw = (W - 42) / 2, ph = (H - 62) / 2, bg = [['#1a1020', '#3a1a30'], ['#20182a', '#5a2030'], ['#101820', '#203a4a'], ['#2a0a10', '#7a1020']];
    for (let k = 0; k < 4; k++) {
      const x = 14 + (k % 2) * (pw + 14), y = 32 + Math.floor(k / 2) * (ph + 10);
      const gr = ctx.createLinearGradient(0, y, 0, y + ph); gr.addColorStop(0, bg[k][0]); gr.addColorStop(1, bg[k][1]); ctx.fillStyle = gr; ctx.fillRect(x, y, pw, ph);
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, pw, ph); ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.06)'; for (let i = 0; i < 6; i++) ctx.fillRect(x + i * pw / 6 + 4, y + ph * 0.35 - (i % 3) * 10, pw / 8, ph);
      const cx = x + pw * (k % 2 ? 0.7 : 0.35), cy = y + ph - 8;
      ctx.translate(cx, cy); ctx.scale(k === 3 ? 1.8 : 1.3, k === 3 ? 1.8 : 1.3);
      if (c.who === 'teo' || c.who === 'madre') { ctx.fillStyle = '#0a0508'; ctx.beginPath(); ctx.ellipse(0, -26, 8, 20, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(0, -50, 7, 0, 7); ctx.fill(); if (c.who === 'madre') { ctx.fillStyle = '#c0182c'; ctx.fillRect(-10, -20, 20, 3); } else { ctx.fillStyle = '#ddd'; ctx.fillRect(8, -30, 18, 6); } }
      else G.drawNPC(ctx, { who: c.who, x: 0, y: 0, t: 0 }, { x: 60, y: -40, w: 16, h: 40, center: () => ({ x: 60, y: -20 }) }, k * 1.3);
      ctx.restore();
      ctx.fillStyle = '#fff8e0'; ctx.fillRect(x + 6, y + 6, pw - 12, 30); ctx.strokeStyle = '#1a0a10'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 6, y + 6, pw - 12, 30);
      ctx.font = '10px ' + FONT; ctx.fillStyle = '#1a0a10'; ctx.textAlign = 'left'; wrap(ctx, c.p[k], x + 11, y + 18, pw - 22, 11);
      ctx.strokeStyle = '#1a0a10'; ctx.lineWidth = 3; ctx.strokeRect(x, y, pw, ph);
    }
  }
}

// ---------------- 1 · pantalla de tatuajes ----------------
class Tats {
  constructor(back) { this.back = back; this.opts = {}; this.rects = []; }
  update() { if (I.pressed('back') || I.pressed('pause') || I.pressed('ok') || I.pressed('attack') || I.pressed('jump') || G.Touch.takeTap()) this.back(); }
  draw(ctx) {
    const W = G.VW, H = G.VH, s = ensure(); panel(ctx, 10, 10, W - 20, H - 20, 0.96);
    txt(ctx, 'TATUAJES DE LÍA — ' + Object.keys(s.tats).length + '/11', W / 2, 30, '#ff3d6e', 'bold 14px ' + FONT_T, 'center');
    // silueta
    const bx = 70, by = H / 2 + 40; ctx.fillStyle = '#2a1a22'; ctx.beginPath(); ctx.ellipse(bx, by - 50, 22, 60, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(bx, by - 125, 16, 0, 7); ctx.fill();
    Object.keys(G.TATS).forEach((k, i) => { if (!s.tats[k]) return; const a = i * 0.57; ctx.fillStyle = '#ff3d6e'; ctx.beginPath(); ctx.arc(bx + Math.cos(a) * 14, by - 50 + Math.sin(a) * 40, 3, 0, 7); ctx.fill(); });
    let y = 50; const x = 140;
    for (const k in G.TATS) { const t = G.TATS[k], h = s.tats[k]; txt(ctx, (h ? '✦ ' : '· ') + (h ? t.n : '????'), x, y, h ? '#fff' : '#6a5a70', 'bold 10px ' + FONT); txt(ctx, h ? t.d : 'derrota a ' + ((G.BOSS_TITLES && G.BOSS_TITLES[k]) || ['un jefe'])[0], x + 150, y, h ? '#ffd36b' : '#5a4a60', '10px ' + FONT); y += 15; }
    y += 6; txt(ctx, 'COMBINACIONES', x, y, '#ff3d6e', 'bold 11px ' + FONT); y += 14;
    for (const c of G.TAT_COMBOS) { const h = combo(c.id); txt(ctx, (h ? '★ ' : '☆ ') + c.n + ': ' + c.d, x, y, h ? '#8ffff0' : '#6a5a70', '10px ' + FONT); y += 13; }
    const m = s.moral, rem = Object.values(m).filter(v => v === 'r').length, sp = Object.values(m).filter(v => v === 'p').length;
    txt(ctx, 'Perdonados: ' + sp + '   ·   Rematados: ' + rem + (s.ngp ? '   ·   NG+' + s.ngp : ''), W / 2, H - 20, '#a99cb8', '10px ' + FONT, 'center');
  }
}

// ---------------- 11 · desafío diario ----------------
const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return String(m).padStart(2, '0') + ':' + s.toFixed(1).padStart(4, '0'); };
const board = () => { try { return JSON.parse(localStorage.getItem('malatinta_daily') || '{}'); } catch (e) { return {}; } };
G.Daily = {
  start() {
    const seed = today(), biomes = 'VCJSETK', B = biomes[seed % 7];
    g.auto = false; g.daily = { seed, t: 0, wave: 0, done: false };
    g.save = Object.assign(G.newSave(), { ab: { dash: 1, djump: 1, hook: 1, slam: 1 }, maxHp: 5, reach: 2 });
    for (const k in G.SCENES) g.save.flags['s:' + k] = 1;
    g.stats = {}; g.timers = []; g.menu = null;
    const room = { id: 'D' + seed, biome: B, x: 0, y: 0, w: 3, h: 1, name: 'Desafío del día', o: { safe: 1 }, doors: [] };
    G.world.rooms[room.id] = room;
    g.player = new G.Player(g.save); g.player.hp = 5; G.Touch.layout();
    g.loadRoom(room.id);
    const st = room.gen.stand.find(p => p.floor && p.x > 3); g.player.place(st.x * TILE, st.y * TILE - 40); g.player.lastSafe = { x: g.player.x, y: g.player.y };
    g.state = 'play'; g.fade = 1; g.snapCam();
    g.showToast('Desafío del día · ' + G.BIOMES[B].name, 'Tres oleadas. Mismo reto para todos hoy. ¡Rápido!', 3);
    this.wave();
  },
  wave() {
    const d = g.daily, r = g.room, gen = r.gen, B = G.BIOMES[r.biome], rnd = G.rng(d.seed * 7 + d.wave * 131);
    d.wave++;
    const spots = gen.stand.filter(s => Math.abs(s.x * TILE - g.player.x) > 180);
    for (let i = 0; i < 4 + d.wave * 2 && spots.length; i++) {
      const type = rnd.pick(B.pool), s = spots.splice(Math.floor(rnd() * spots.length), 1)[0], cfg = G.ENEMY_CFG[type];
      let y = s.y * TILE; if (cfg.fly) y -= TILE * (type === 'turret' ? 4 : 3);
      const e = new G.Enemy(type, s.x * TILE + 16, y, r.biome); if (d.wave === 3 && i % 2 === 0) { e.elite = true; e.hp = e.maxHp = Math.round(e.maxHp * 1.8); } g.enemies.push(e);
    }
    if (d.wave > 1) g.showToast('Oleada ' + d.wave + '/3', '', 1.5);
  },
  tick(dt) { const d = g.daily; d.t += dt; if (!g.enemies.some(e => e.alive)) { if (d.wave >= 3) this.finish(true); else this.wave(); } },
  hud(ctx) { const d = g.daily; txt(ctx, 'DESAFÍO ' + fmt(d.t) + '  ·  Oleada ' + d.wave + '/3', G.VW / 2, 78, '#ffd36b', 'bold 12px ' + FONT, 'center'); },
  finish(ok) {
    const d = g.daily; d.done = true; g.player.dead = false;
    const b = board(), list = b[d.seed] || [];
    if (ok) { list.push(+d.t.toFixed(1)); list.sort((a, c) => a - c); b[d.seed] = list.slice(0, 5); try { localStorage.setItem('malatinta_daily', JSON.stringify(b)); } catch (e) { } }
    const items = (b[d.seed] || []).map((t, i) => ({ label: (i + 1) + '.º  ' + fmt(t), right: ok && t === +d.t.toFixed(1) ? '← tú, ahora' : '', action: () => { } }));
    items.push({ label: 'Reintentar', action: () => G.Daily.start() });
    items.push({ label: 'Volver al título', action: () => { g.menu = null; g.toTitle(); } });
    g.menu = new G.Menu(ok ? '¡Superado en ' + fmt(d.t) + '!  Tus mejores tiempos de hoy' : 'Caíste en la oleada ' + d.wave + '/3', items, { w: 380, back: () => { g.menu = null; g.toTitle(); } });
    g.state = 'menu';
  }
};
const baseWrite = g.writeSave; g.writeSave = function () { if (this.daily) return; return baseWrite.call(this); };

// ---------------- menús: título, pausa y opciones ----------------
const baseTitle = g.toTitle;
g.toTitle = function () {
  this.daily = null; this.chase = null;
  if (this.auto === false) { } // nada
  baseTitle.call(this);
  const sv = G.Save.load(), items = this.menu.items;
  const i = items.findIndex(it => it.label.startsWith('Modo prueba'));
  items.splice(i, 0, { label: 'Desafío del día', action: () => { this.menu = null; G.Daily.start(); } });
  if (sv && sv.cleared) items.splice(i, 0, { label: 'Nueva partida+ (NG+' + ((sv.ngp || 0) + 1) + ')', action: () => {
    this.menu = null; const keep = Object.assign(G.newSave(), { maxHp: sv.maxHp, bowls: sv.bowls, reach: sv.reach, up: sv.up, salt: sv.salt, tats: sv.tats, uniq: sv.uniq, clues: sv.clues, cases: sv.cases, comics: sv.comics, wins: sv.wins, ngp: (sv.ngp || 0) + 1, flags: { hermandad: sv.flags && sv.flags.hermandad } });
    this.save = keep; this.stats = {}; G.Save.write(keep); this.startPlay(true);
  } });
};
const basePause = g.pauseMenu;
g.pauseMenu = function () {
  basePause.call(this); ensure(); G.checkComics();
  const back = () => this.pauseMenu(), items = this.menu.items, s = this.save;
  const ov = O => () => { this.menu = new O(back); this.state = 'menu'; };
  items.splice(3, 0,
    { label: 'Tatuajes', right: Object.keys(s.tats).length + '/11', action: ov(Tats) },
    { label: 'Tablero del caso', right: Object.keys(s.clues).length + '/12', action: ov(Board) },
    { label: 'Cómics', right: Object.keys(s.comics).length + '/6', action: ov(Comics) },
    { label: 'Modo foto', action: () => { this.menu = null; this.state = 'play'; const ph = new Photo(() => { this.menu = null; this.state = 'play'; }); this.menu = ph; this.state = 'menu'; } });
};
const baseOpts = g.optionsMenu;
g.optionsMenu = function (back) {
  baseOpts.call(this, back);
  this.menu.items.push({ label: 'Vibración', right: () => this.opts.haptic === false ? 'NO' : 'SÍ', action: () => { this.opts.haptic = this.opts.haptic === false; this.saveOpts(); G.haptic(40); } });
};
})();
