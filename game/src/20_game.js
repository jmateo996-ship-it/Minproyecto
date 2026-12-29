// ECO DE SAL — bucle principal y lógica de juego
(function () {
'use strict';
const G = globalThis.G, I = G.Input, TT = G.TT, TILE = G.TILE, CW = G.CW, CH = G.CH, FONT = G.FONT, FONT_T = G.FONT_T;

const newSave = () => ({ v: 1, ab: {}, gates: {}, flags: {}, items: {}, echoes: {}, visited: {}, bells: { V1: 1 }, bell: 'V1', maxHp: 5, salt: 0, bowls: 0, up: {}, time: 0, stats: {}, opts: null });

G.newSave = newSave;
const g = G.game = {
  state: 'boot', t: 0, save: null, room: null, player: null, enemies: [], shots: [], zones: [], pickups: [], boss: null, cam: { x: 0, y: 0 },
  echoT: 0, wind: 0, fade: 1, dialog: null, menu: null, toast: null, banner: null, bark: null, interact: null, cutscene: false, stats: {}, opts: { music: 0.55, sfx: 0.8, lowFx: false, ctrl: 0.7 },

  // ---------- utilidades usadas por entidades ----------
  hittables() { const a = this.enemies.filter(e => e.alive); if (this.boss && this.boss.alive) a.push(...this.boss.hittables()); return a; },
  shot(o) { this.shots.push(Object.assign({ owner: 'enemy', life: 5, r: 7, dmg: 1, t: 0 }, o)); },
  dropSalt(x, y, n) { for (let i = 0; i < n; i++) this.pickups.push({ x, y, vx: (Math.random() - 0.5) * 260, vy: -150 - Math.random() * 220, t: 0, v: 1 }); },
  areaDamage(x, y, r, d, src) { for (const e of this.hittables()) { const hb = e.hurtbox(); if (!hb) continue; if (G.dist(x, y, hb.x + hb.w / 2, hb.y + hb.h / 2) < r + Math.max(hb.w, hb.h) / 2) e.takeHit(d, Math.sign(hb.x + hb.w / 2 - x), { x, y }); } },
  showToast(title, sub, dur) { this.toast = { title, sub, t: 0, dur: dur || 3.2 }; },
  cutsceneLine(key) { const l = G.SCENES[key]; if (l) this.bark = { who: l[0][0], text: l[0][1], t: 0, dur: 3 }; else if (key === 'pastor') this.bark = { who: 'voz', text: 'El polvo se levanta...', t: 0, dur: 2.5 }; else if (key === 'coro') this.bark = { who: 'voz', text: 'Las tres voces se funden en una.', t: 0, dur: 3 }; },
  echo(p) {
    const c = p.center(); this.echoT = this.save.up.echo ? 8 : 4.5;
    G.Audio.sfx('echo'); G.FX.ring(c.x, c.y, 8, 420, 'rgba(120,255,240,1)', 0.9, 3); G.FX.ring(c.x, c.y, 4, 220, 'rgba(255,255,255,1)', 0.5, 2);
    // sal viva
    const gen = this.room.gen; let near = false;
    for (const gt of gen.gates) if (gt.type === TT.SALVIVA && gen.t[gt.y * gen.W + gt.x] === TT.SALVIVA && G.dist(c.x, c.y, gt.x * TILE + 16, gt.y * TILE + 16) < 190) { near = true; if (this.save.ab.deep) { this.openGateAt(this.room, gt.x, gt.y); break; } }
    if (near && !this.save.ab.deep) this.showToast('La Sal Viva tiembla... pero resiste', 'Tu eco aún no es lo bastante profundo.');
  },
  canto(p) {
    const c = p.center(); G.Audio.sfx('canto'); G.FX.shake = 8; G.FX.flash = 0.3; G.FX.flashCol = '#a8fff0';
    G.FX.ring(c.x, c.y, 10, 170, 'rgba(160,255,240,1)', 0.6, 8); G.FX.ring(c.x, c.y, 10, 120, 'rgba(255,240,180,1)', 0.45, 5);
    this.areaDamage(c.x, c.y, 160, p.dmg() * 4, p);
    for (const e of this.enemies) if (e.alive && G.dist(c.x, c.y, e.x, e.y) < 190) { e.stun = 1.5; }
    for (const s of this.shots) if (s.owner === 'enemy' && G.dist(c.x, c.y, s.x, s.y) < 190 && s.kind !== 'wave') s.life = 0;
    this.echoT = Math.max(this.echoT, 3);
  },
  openGateAt(room, tx, ty) {
    const gen = room.gen, gt = gen.gates.find(q => q.x === tx && q.y === ty); if (!gt) return;
    this.save.gates[gt.key] = 1; this.applyGates(room, true);
    G.Audio.sfx('break'); G.FX.shake = 8;
    this.writeSave();
  },
  applyGates(room, fx) {
    const gen = room.gen;
    for (const gt of gen.gates) {
      if (gt.type === TT.SEAL && this.save.ab.key) this.save.gates[gt.key] = 1;
      if (this.save.gates[gt.key] && gen.t[gt.y * gen.W + gt.x] !== TT.EMPTY) {
        const was = gen.t[gt.y * gen.W + gt.x]; gen.t[gt.y * gen.W + gt.x] = TT.EMPTY;
        if (fx) G.FX.burst(gt.x * TILE + 16, gt.y * TILE + 16, 8, was === TT.CRYSTAL ? '#ffb347' : was === TT.SALVIVA ? '#c890ff' : '#d8a070', 220);
      }
    }
  },
  respawnSafe() {
    const p = this.player; if (!p.lastSafe) return;
    this.fade = 0.8; p.x = p.lastSafe.x; p.y = p.lastSafe.y; p.ropesFollow(); p.vx = p.vy = 0; p.slam = false; p.dashT = 0; p.hook = null; p.hang = null;
  },

  // ---------- guardado ----------
  writeSave() { if (this.auto) return; this.save.opts = this.opts; this.save.stats = this.stats; G.Save.write(this.save); },
  newGame() { G.Save.wipe(); this.save = newSave(); this.stats = {}; this.startPlay(true); },
  continueGame() { const s = G.Save.load(); this.save = Object.assign(newSave(), s); this.stats = this.save.stats || {}; this.startPlay(false); },
  startPlay(isNew) {
    this.timers = [];
    this.player = new G.Player(this.save); this.player.hp = this.save.maxHp;
    G.Touch.layout();
    if (isNew) { this.state = 'intro'; this.introI = 0; this.introT = 0; G.Audio.music('title'); return; }
    this.respawnAtBell(); this.settleRewards();
  },
  // si se cerró el juego entre vencer a un jefe y recibir su premio, se entrega al continuar
  settleRewards() {
    const s = this.save, owed = s.pend ? [s.pend] : []; s.pend = null;
    for (const r of G.world.list) { const rw = r.o.reward; if (rw && s.flags['b:' + r.id] && !['heart', 'bowl', 'reach'].includes(rw) && !s.ab[rw] && !owed.includes(rw)) owed.push(rw); }
    if (s.flags['b:K2'] && !s.cleared) { delete s.flags['b:K2']; this.writeSave(); } // sin final visto: el último jefe se repite
    if (owed.length) { owed.forEach(rw => this.grant(rw)); this.writeSave(); }
  },
  respawnAtBell() {
    let id = this.save.bell; if (!G.world.rooms[id] || G.Store.locked(id)) id = 'V1';
    const r = G.world.rooms[id];
    this.trial = null; this.loadRoom(id);
    const b = this.bellPos(r); this.player.place(b.x - 8, b.y - 40); this.player.vx = this.player.vy = 0;
    this.player.hp = this.save.maxHp; this.player.dead = false; this.player.lastSafe = { x: this.player.x, y: this.player.y };
    this.state = 'play'; this.fade = 1; this.snapCam();
  },
  bellPos(r) { const gen = G.genRoom(r); return { x: gen.cx * TILE + 16 - (r.o.npc ? 90 : 0), y: gen.floorRow * TILE }; },

  // ---------- salas ----------
  loadRoom(id, gpx, gpy) {
    this.openBars();
    const r = typeof id === 'string' ? G.world.rooms[id] : id; id = r.id; G.genRoom(r); this.held = null;
    const prev = this.room; this.room = r; this.applyGates(r);
    this.enemies = []; this.shots = []; this.zones = []; this.pickups = []; this.boss = null; this.bossShown = false; this.echoT = 0; this.wind = 0; this.interact = null;
    G.Audio.boss = false; G.FX.list = []; G.FX.texts = []; // chispas y números de la sala anterior
    if (!this.save.visited[id] && !r.trial) { this.save.visited[id] = 1; }
    if (!prev || prev.biome !== r.biome) { const B = G.BIOMES[r.biome]; this.banner = { title: B.name, sub: B.sub, t: 0, dur: 3 }; }
    G.Audio.music(r.biome);
    this.spawnRoomEntities(r); this.echoTip(r);
    if (gpx !== undefined) { this.player.x = gpx - r.x * CW * TILE; this.player.y = gpy - r.y * CH * TILE; }
    this.roomT = 0;
  },
  spawnRoomEntities(r) {
    const gen = r.gen, rnd = G.rng(G.hash(r.id + 'spawn')), B = G.BIOMES[r.biome];
    this.npcs = []; this.items = [];
    if (r.o.bell) this.items.push({ kind: 'bell', ...this.bellPos(r) });
    if (r.o.npc) this.npcs.push({ who: r.o.npc, x: gen.cx * TILE + 16 + 40, y: gen.floorRow * TILE, t: 0 });
    if (r.o.bigbell) this.items.push({ kind: 'bigbell', x: gen.cx * TILE + 16 + 150, y: gen.floorRow * TILE });
    if (r.o.egg) this.items.push({ kind: 'egg', x: gen.cx * TILE + 16, y: gen.floorRow * TILE });
    const floorSpots = gen.stand.filter(s => !this.nearDoor(r, s.x, s.y, 5));
    if (r.o.item && !this.save.items[r.id]) { const s = floorSpots[Math.floor(floorSpots.length * 0.5)] || gen.stand[0]; this.items.push({ kind: r.o.item, x: s.x * TILE + 16, y: s.y * TILE - 20 }); }
    if (r.o.echo !== undefined && !this.save.echoes[r.o.echo]) {
      const spots = gen.stand.filter(s => !s.floor && !this.nearDoor(r, s.x, s.y, 3)); const s = spots.length ? spots[Math.floor(rnd() * spots.length)] : floorSpots[Math.floor(rnd() * floorSpots.length)];
      this.items.push({ kind: 'echo', idx: r.o.echo, x: s.x * TILE + 16, y: s.y * TILE - 24 });
    }
    const bossKind = r.o.boss || r.o.mini;
    if (bossKind && !this.save.flags['b:' + r.id]) { this.pendingBoss = bossKind; }
    else this.pendingBoss = null;
    if (!r.o.safe && !bossKind) {
      const n = Math.min(12, Math.round(r.w * r.h * 2.2 + B.tier * 0.4));
      const spots = gen.stand.filter(s => !this.nearDoor(r, s.x, s.y, 7));
      for (let i = 0; i < n && spots.length; i++) {
        const type = rnd.pick(B.pool), cfg = G.ENEMY_CFG[type], P = G.Phys;
        const fits = cfg.fly ? spots : spots.filter(s => P.span(r, s.x, s.y - 1, G.ENEMY_ROOM) >= G.ENEMY_ROOM);
        if (!fits.length) continue;
        const s = fits[Math.floor(rnd() * fits.length)]; spots.splice(spots.indexOf(s), 1);
        let y = s.y * TILE; if (cfg.fly) for (let k = type === 'turret' ? 4 : 3; k > 0 && !P.solid(r, s.x, s.y - 2) && !P.solid(r, s.x, Math.floor((y - 1) / TILE) - 1); k--) y -= TILE; // sin quedar dentro de la roca
        if (type === 'spitter' && !s.floor && rnd() < 0.5) continue;
        this.enemies.push(new G.Enemy(type, s.x * TILE + 16, y, r.biome));
      }
    }
    if (!r.o.safe && !bossKind) G.rollElite(this, r);
    if (r.o.wind) this.windRoom = true; else this.windRoom = false;
  },
  nearDoor(r, x, y, d) { for (const c of r.gen.doorCells) if (Math.abs(c.x - x) < d && Math.abs(c.y - y) < d + 2) return true; return false; },
  checkExit() {
    const p = this.player, r = this.room, gen = r.gen, W = gen.W * TILE, H = gen.H * TILE;
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
    let dir = null;
    if (cx < 0) dir = 'L'; else if (cx > W) dir = 'R'; else if (p.y + p.h < 0) dir = 'U'; else if (p.y > H) dir = 'D';
    if (!dir) return;
    if (this.trial) { p.x = G.clamp(p.x, 2, W - p.w - 2); if (dir === 'D') this.respawnSafe(); if (dir === 'U') { p.y = 2; p.vy = 0; } return; } // de un desafío no se sale por las puertas
    const gx = r.x * CW * TILE + p.x, gy = r.y * CH * TILE + p.y;
    let ccx = Math.floor((gx + p.w / 2) / (CW * TILE)), ccy = Math.floor((gy + p.h / 2) / (CH * TILE));
    ccx = G.clamp(ccx, r.x, r.x + r.w - 1); ccy = G.clamp(ccy, r.y, r.y + r.h - 1);
    if (dir === 'L') ccx = r.x - 1; else if (dir === 'R') ccx = r.x + r.w; else if (dir === 'U') ccy = r.y - 1; else ccy = r.y + r.h;
    const nr = G.roomAtCell(ccx, ccy);
    if (!nr) { p.x = G.clamp(p.x, 0, W - p.w); p.y = G.clamp(p.y, -40, H - p.h); return; }
    if (G.Store.locked(nr.id)) { // parte de pago: la jugadora vuelve a la sala y se ofrece el juego completo
      p.x = G.clamp(p.x, 2, W - p.w - 2); if (dir === 'U') { p.y = 2; p.vy = 0; } if (dir === 'D') { p.y = H - p.h - 2; p.vy = -600; } p.hook = p.hang = null; p.vx = 0;
      if (!(this.t < this.offerAt)) { this.offerAt = this.t + 4; G.Store.menu(() => { this.menu = null; this.state = 'play'; I.clear(); }, true); }
      return;
    }
    this.loadRoom(nr.id, gx, gy);
    if (dir === 'U') { p.vy = Math.min(p.vy, -700); p.y = nr.gen.H * TILE - p.h + 4; }
    if (dir === 'D') { p.y = Math.max(p.y, -p.h + 2); }
    if (dir === 'L') p.x = nr.gen.W * TILE - p.w - 2; if (dir === 'R') p.x = 2;
    p.hook = null; p.hang = null; p.ropesFollow();
    this.fade = 0.6; this.snapCam();
    this.writeSave();
  },
  snapCam() { this.updateCam(1, true); },
  updateCam(dt, snap) {
    const p = this.player, gen = this.room.gen, W = gen.W * TILE, H = gen.H * TILE;
    const tx = p.x + p.w / 2 + p.face * 40 + p.vx * 0.15 - G.VW / 2, ty = p.y + p.h / 2 - G.VH * 0.55 + (p.vy > 300 ? 60 : 0);
    let tx2 = tx, ty2 = ty;
    if (this.boss && this.boss.alive && this.bossShown) { const b = this.boss, bx = b.cx(), by = b.cy(); if (Math.abs(by - (p.y + p.h / 2)) < 520) ty2 = G.lerp(ty, by - G.VH / 2, 0.4); if (Math.abs(bx - p.x) < G.VW) tx2 = G.lerp(tx, bx - G.VW / 2, 0.25); }
    const k = snap ? 1 : Math.min(1, dt * 6);
    this.cam.x += (tx2 - this.cam.x) * k; this.cam.y += (ty2 - this.cam.y) * (snap ? 1 : Math.min(1, dt * 5));
    if (W <= G.VW) this.cam.x = (W - G.VW) / 2; else this.cam.x = G.clamp(this.cam.x, 0, W - G.VW);
    if (H <= G.VH) this.cam.y = (H - G.VH) / 2; else this.cam.y = G.clamp(this.cam.y, 0, H - G.VH);
  },

  // ---------- jefes ----------
  // Las salas se guardan en memoria: si las rejas no se quitan aquí, la puerta queda cerrada para siempre.
  openBars() { const L = this.locked; this.locked = null; if (L) for (const [i, v] of L.cells) if (L.gen.t[i] === TT.BARS) L.gen.t[i] = v; },
  startBoss() {
    const kind = this.pendingBoss; this.pendingBoss = null;
    const r = this.room, gen = r.gen;
    const bx = kind === 'pata' ? (gen.W - 12) * TILE : G.clamp(this.player.x + (this.player.x < gen.W * TILE / 2 ? 320 : -320), 4 * TILE, (gen.W - 4) * TILE);
    this.boss = new G.Boss(kind, r, bx);
    // cerrar puertas (openBars las devuelve a su estado: al ganar, morir o salir de la sala)
    this.openBars(); this.locked = { gen, cells: [] };
    for (const c of gen.doorCells) { const ys = c.y === gen.H - 1 ? [c.y, c.y - 1] : [c.y]; for (const y of ys) { const i = y * gen.W + c.x; this.locked.cells.push([i, gen.t[i]]); gen.t[i] = TT.BARS; } }
    G.Audio.sfx('door'); G.Audio.boss = true;
    const T = G.BOSS_TITLES[kind];
    const intro = G.SCENES[kind + '_in'];
    const go = () => { this.banner = { title: T[0], sub: T[1], t: 0, dur: 2.8, boss: 1 }; this.bossShown = true; G.Audio.sfx('roar'); };
    if (intro && !this.trial) this.playScene(intro, go); else go();
  },
  onBossDefeated(b) {
    const r = this.room, gen = r.gen;
    G.FX.hitstop = 0.4; G.FX.shake = 20; G.FX.flash = 1; G.FX.flashCol = '#fff';
    G.Audio.sfx('boom'); G.Audio.boss = false;
    for (let i = 0; i < 4; i++) G.FX.burst(b.cx(), b.cy(), 30, i % 2 ? '#ffd36b' : '#fff', 380, { glow: 'rgba(255,230,160,1)' });
    for (const e of this.enemies) if (e.add && e.alive) e.die();
    this.shots = []; this.zones = []; this.wind = 0;
    if (this.trial) { G.Trials.win(); return; } // revancha: ni premios repetidos ni final
    this.openBars();
    this.save.flags['b:' + r.id] = 1; this.save.pend = r.o.reward || null; // pendiente hasta entregarla
    this.dropSalt(b.cx(), b.cy(), r.o.boss ? 60 : 30);
    this.player.hp = Math.min(this.save.maxHp, this.player.hp + 2);
    const outro = G.SCENES[b.kind + '_out'];
    const reward = () => {
      const rw = r.o.reward;
      this.save.pend = null; if (rw) this.grant(rw);
      const cl = Object.values(G.CLAPPERS).find(c => c.from === r.id); if (cl) this.later(rw ? 5.2 : 0.5, () => { G.Audio.sfx('ability'); this.showToast(cl.name, 'Nuevo badajo: póntelo en cualquier campana.', 5); });
      this.writeSave();
      if (b.kind === 'pastor' && G.Store.limited) this.later(6, () => { if (this.state === 'play' && G.Store.limited) G.Store.menu(() => { this.menu = null; this.state = 'play'; I.clear(); }, true); });
      if (b.kind === 'campana') this.later(1.5, () => this.startEnding());
    };
    this.later(0.9, () => { if (outro) this.playScene(outro, reward); else reward(); });
  },
  grant(rw) {
    const info = G.ABILITY_INFO[rw];
    if (rw === 'heart') { this.save.maxHp++; this.player.hp = this.save.maxHp; }
    else if (rw === 'bowl') { this.save.bowls = (this.save.bowls || 0) + 1; }
    else if (rw === 'reach') { this.save.reach = Math.min(G.REACH_MAX, (this.save.reach || 0) + 1); }
    else this.save.ab[rw] = 1;
    G.Audio.sfx('ability'); G.FX.flash = 0.5; G.FX.flashCol = '#ffe9a0';
    this.showToast(info.name + (rw === 'reach' ? ' ' + this.save.reach + '/' + G.REACH_MAX : ''), (I.lastDevice === 'touch' && info.touch) || info.desc, 5);
    if (rw === 'key') this.applyGates(this.room);
    G.Touch.layout();
  },

  // ---------- escenas ----------
  playScene(lines, then) {
    this.cutscene = true; this.prevState = 'play'; this.state = 'dialog';
    this.dialog = new G.Dialog(lines, () => { this.dialog = null; this.state = 'play'; this.cutscene = false; I.clear(); then && then(); });
  },
  onDeath() {
    this.stats.deaths = (this.stats.deaths || 0) + 1;
    this.state = 'dead'; this.deadT = 0; G.Audio.boss = false;
    const lost = this.trial ? 0 : Math.floor(this.save.salt * 0.15); this.save.salt -= lost; this.lostSalt = lost; this.writeSave();
  },

  // ---------- interacciones ----------
  updateInteract() {
    const p = this.player, c = p.center(); this.interact = null;
    for (const it of this.items) {
      const d = G.dist(c.x, c.y, it.x, it.y - 20);
      if (it.kind === 'bell' && d < 50) this.interact = { x: it.x, y: it.y - 20, label: 'Descansar', act: () => this.restMenu() };
      if ((it.kind === 'heart' || it.kind === 'bowl' || it.kind === 'reach') && d < 30 && !it.taken) { it.taken = 1; this.save.items[this.room.id] = 1; this.grant(it.kind); G.FX.burst(it.x, it.y, 30, '#ffb347', 260, { glow: 'rgba(255,180,80,1)' }); }
      if (it.kind === 'echo' && d < 30 && !it.taken) { it.taken = 1; this.save.echoes[it.idx] = 1; G.Audio.sfx('pickup'); const e = G.ECHOES[it.idx]; this.writeSave(); this.playScene([['sys', '— ECO PERDIDO (' + Object.keys(this.save.echoes).length + '/20) —'], ['sys', e[0] + ': «' + e[1] + '»']]); }
    }
    for (const n of this.npcs) {
      if (G.dist(c.x, c.y, n.x, n.y - 20) < 60) {
        const shop = this.room.o.shop;
        this.interact = { x: n.x, y: n.y - 30, label: shop ? 'Comerciar' : 'Hablar', act: () => shop ? this.shopMenu() : this.talk(n.who) };
      }
    }
    if (this.interact && (I.pressed('use') || (I.pressed('up') && !I.touch.up)) && p.onGround) { const a = this.interact.act; this.interact = null; a(); }
  },
  talk(who) {
    const L = {
      tula: [['tula', 'La Plaza está al este, Iru. Y ten cuidado: las ratas de campanario se han vuelto locas desde el estallido.']],
      mabu: [['mabu', '(signos) Escucha con los pies, niña. Kayra te lo dirá todo.']],
      kesh: [['kesh', '(signos) Si traes sal, te afino el bastón.']],
      doa: [['doa', 'Dicen que el Tobillo de Kayra está más al sur. Yo no bajaría ni por todo el oro de Velasal.']]
    };
    this.playScene(L[who] || [['sys', '...']]);
  },
  restMenu() {
    const r = this.room;
    this.player.hp = this.save.maxHp; this.save.bell = r.id; this.save.bells[r.id] = 1; this.writeSave();
    G.Audio.sfx('save'); G.FX.ring(this.player.x + 8, this.player.y + 20, 10, 120, 'rgba(255,211,107,1)', 0.8, 4);
    const items = [{ label: 'Descansar y guardar', action: () => { this.menu = null; this.state = 'play'; this.showToast('Partida guardada', 'Kayra late bajo tus pies.'); } }];
    const bells = Object.keys(this.save.bells).filter(id => id !== r.id && !G.Store.locked(id));
    items.push({ label: 'Viajar a otra campana', disabled: !bells.length, action: () => this.travelMenu(bells) });
    items.push({ label: 'Cambiar de badajo', right: () => this.player.clap() === G.CLAPPERS.bronce && Object.keys(G.CLAPPERS).filter(G.hasClapper).length > 1 ? '¡Nuevo!' : '', action: () => this.clapperMenu() });
    items.push({ label: 'Desafíos', action: () => this.trialsMenu() });
    items.push({ label: 'Ecos Perdidos', action: () => this.echoesMenu(() => this.restMenu()) });
    this.menu = new G.Menu('Campana de descanso — ' + r.name, items, { back: () => { this.menu = null; this.state = 'play'; } });
    this.state = 'menu';
  },
  travelMenu(bells) {
    const items = bells.map(id => ({ label: G.world.rooms[id].name, right: G.BIOMES[G.world.rooms[id].biome].name, action: () => { this.save.bell = id; this.menu = null; this.respawnAtBell(); G.Audio.sfx('echo'); this.writeSave(); } }));
    this.menu = new G.Menu('Viajar por el eco', items, { back: () => this.restMenu(), w: 360 });
  },
  shopMenu() {
    const s = this.save;
    const items = G.SHOP.map(it => {
      const lvl = () => s.up[it.id] || 0;
      return { sub: it.why, label: () => it.name + (it.max > 1 ? ' ' + 'I'.repeat(lvl() + (lvl() < it.max ? 1 : 0)) : ''), right: () => lvl() >= it.max ? 'AGOTADO' : '◆ ' + it.cost[lvl()],
        action: () => {
          if (lvl() >= it.max) return;
          const cost = it.cost[lvl()]; if (s.salt < cost) { G.Audio.sfx('block'); this.showToast('No tienes sal suficiente', 'Necesitas ' + cost + ' ◆'); return; }
          s.salt -= cost; s.up[it.id] = lvl() + 1; if (it.id === 'hp') { s.maxHp++; this.player.hp = s.maxHp; }
          G.Audio.sfx('pickup'); this.showToast(it.name, it.desc); this.writeSave();
        } };
    });
    this.menu = new G.Menu({ doa: 'Caravana de Doa', mabu: 'Trueque de Mabu' }[this.room.o.npc] || 'Trueque de Kesh', items, { back: () => { this.menu = null; this.state = 'play'; }, w: 456, ih: 44, footer: () => 'Tienes ◆ ' + s.salt + ' de sal · Se consigue venciendo enemigos · Las mejoras son para siempre' });
    this.state = 'menu';
  },
  echoesMenu(back) {
    const items = G.ECHOES.map((e, i) => ({ label: this.save.echoes[i] ? e[0] : '— ??? —', disabled: !this.save.echoes[i], action: () => { const prev = this.menu; this.menu = null; this.state = 'play'; this.playScene([['sys', e[0] + ': «' + e[1] + '»']], () => { this.menu = prev; this.state = 'menu'; }); } }));
    this.menu = new G.Menu('Ecos Perdidos (' + Object.keys(this.save.echoes).length + '/20)', items, { back, w: 380, ih: 28, footer: () => (Object.keys(this.save.echoes).length ? 'Toca uno para volver a oírlo' : 'Búscalos en el mapa: están donde veas ◎') + ' · Desliza para ver todos' });
    this.state = 'menu';
  },
  pauseMenu() {
    const items = [
      { label: 'Continuar', action: () => { this.menu = null; this.state = 'play'; } },
      { label: 'Mapa', action: () => { this.menu = null; G.MapView.open(); } },
      { label: 'Ecos Perdidos', action: () => this.echoesMenu(() => this.pauseMenu()) },
      { label: 'Opciones', action: () => this.optionsMenu(() => this.pauseMenu()) },
      { label: 'Controles y para qué sirven', action: () => this.controlsHelp(() => this.pauseMenu()) },
      { label: this.trial ? 'Abandonar el desafío' : 'Volver a la última campana', action: () => { this.menu = null; this.respawnAtBell(); } },
      { label: 'Salir al título', action: () => { this.writeSave(); this.menu = null; this.toTitle(); } }
    ];
    this.menu = new G.Menu('Pausa', items, { back: () => { this.menu = null; this.state = 'play'; }, footer: () => 'Tiempo: ' + fmtTime(this.save.time) + '   ·   Ecos: ' + Object.keys(this.save.echoes).length + '/20' });
    this.state = 'menu';
  },
  optionsMenu(back) {
    const o = this.opts;
    const pct = v => Math.round(v * 100) + '%';
    const turn = d => { const L = G.LANGS, i = L.findIndex(l => l[0] === G.lang); o.lang = L[(i + d + L.length) % L.length][0]; G.setLang(o.lang); this.saveOpts(); };
    const items = [
      { label: 'Idioma', right: () => '◀ ' + G.LANGS.find(l => l[0] === G.lang)[1] + ' ▶', adjust: turn, action: () => turn(1) },
      { label: 'Música', right: () => '◀ ' + pct(o.music) + ' ▶', adjust: d => { o.music = G.clamp(Math.round((o.music + d * 0.1) * 10) / 10, 0, 1); G.Audio.vol.music = o.music; G.Audio.setVol(); this.saveOpts(); }, action: () => { } },
      { label: 'Efectos', right: () => '◀ ' + pct(o.sfx) + ' ▶', adjust: d => { o.sfx = G.clamp(Math.round((o.sfx + d * 0.1) * 10) / 10, 0, 1); G.Audio.vol.sfx = o.sfx; G.Audio.setVol(); G.Audio.sfx('ui'); this.saveOpts(); }, action: () => { } },
      { label: 'Ahorro de batería', right: () => o.lowFx ? 'SÍ' : 'NO', action: () => { o.lowFx = !o.lowFx; G.lowFx = o.lowFx; G.resize(); this.saveOpts(); } },
      { label: 'Tamaño de controles', right: () => '◀ ' + ({ 0.7: 'Pequeño', 0.85: 'Mediano', 1: 'Grande' }[o.ctrl || 0.7]) + ' ▶', adjust: d => { const L = [0.7, 0.85, 1], i = L.indexOf(o.ctrl || 0.7); o.ctrl = L[G.clamp(i + d, 0, 2)]; G.Touch.layout(); this.saveOpts(); }, action: () => { const L = [0.7, 0.85, 1]; o.ctrl = L[(L.indexOf(o.ctrl || 0.7) + 1) % 3]; G.Touch.layout(); this.saveOpts(); } }
    ];
    if (G.Store.limited) items.push({ label: 'Tengo un código', action: () => G.Store.askCode(() => { back(); this.showToast('¡Juego completo desbloqueado!', 'Todo Kayra te espera.', 5); }) });
    this.menu = new G.Menu('Opciones', items, { back, w: 320 });
    this.state = 'menu';
  },
  saveOpts() { try { localStorage.setItem('ecodesal_opts', JSON.stringify(this.opts)); } catch (e) { } if (this.save) this.writeSave(); },
  controlsHelp(back, sel) {
    const tl = I.lastDevice === 'touch', dj = this.save && this.save.ab.djump;
    const djHelp = how => dj ? how : 'Se aprende en el Redil del Pastor';
    // [ficha de la guía, texto de la fila, cómo se hace]
    const rows = tl ? [
      ['mover', 'Mover', 'Joystick izquierdo'], ['saltar', 'Saltar', 'Joystick arriba'], ['doble', 'Doble salto', djHelp('En el aire: baja un poco y sube')], ['golpe', 'Atacar (combo x3)', 'GOLPE'], ['pogo', 'Ataque arriba / abajo', 'Joystick + GOLPE'],
      ['parar', 'Parada perfecta', 'PARAR justo antes del golpe'], ['escudo', 'Escudo', 'Mantén PARAR'], ['dash', 'Dash', 'DASH'], ['slam', 'Golpe de campana', 'Abajo + DASH (en el aire)'], ['gancho', 'Gancho', 'GANCHO cerca de una anilla'], ['eco', 'Eco / Canto', 'ECO (mantén para Canto)'], ['curar', 'Curar', 'Mantén CURAR'], ['usar', 'Interactuar', 'Botón que aparece (HABLAR…)']
    ] : [
      ['mover', 'Mover', 'Flechas / WASD'], ['saltar', 'Saltar', 'Espacio / Z'], ['doble', 'Doble salto', djHelp('Espacio / Z en el aire')], ['golpe', 'Atacar', 'X / J'], ['pogo', 'Ataque arriba / abajo', 'Arriba o abajo + X'], ['parar', 'Parada', 'Q / I'], ['escudo', 'Escudo', 'Mantén Q / I'], ['dash', 'Dash', 'Shift / C'], ['slam', 'Golpe de campana', 'Abajo + Dash (aire)'],
      ['gancho', 'Gancho', 'R cerca de una anilla'], ['eco', 'Eco / Canto', 'E (mantén para Canto)'], ['curar', 'Curar', 'Mantén F'], ['usar', 'Interactuar', 'Arriba / W']
    ];
    const items = rows.map(([key, a, b], i) => ({ label: a, right: b + '  ›', action: () => { this.menu = new G.Guide(key, { back: () => this.controlsHelp(back, i) }); } }));
    this.menu = new G.Menu('Controles', items, { back, w: 400, ih: 19, footer: tl ? 'Toca una función para ver para qué sirve, con imágenes' : 'Elige una función para ver para qué sirve, con imágenes' });
    this.menu.sel = sel || 0;
    this.state = 'menu';
  },
  // la primera vez que el eco hace falta, el juego explica para qué sirve
  echoTip(r) {
    const f = this.save.flags, key = I.lastDevice === 'touch' ? 'ECO' : 'E';
    if (r.o.silent && !f['t:' + r.id]) { f['t:' + r.id] = 1; this.showToast('Aquí hay plataformas que no ves', 'Pulsa ' + key + ': el eco las muestra unos segundos y podrás pisarlas.', 6); }
    else if (!f['t:ghost'] && this.enemies.some(e => e.type === 'ghost')) { f['t:ghost'] = 1; this.showToast('Algo invisible se mueve cerca', 'Pulsa ' + key + ': el eco descubre a los fantasmas y les haces el doble de daño.', 6); }
    else if (!f['t:elite'] && this.enemies.some(e => e.elite)) { f['t:elite'] = 1; this.showToast('Enemigo de élite', 'Brilla en dorado: es más duro, pero suelta mucha sal y te cura.', 5); }
  },
  toTitle() {
    this.timers = []; this.openBars(); this.trial = null; this.toast = this.banner = this.bark = this.dialog = null; this.cutscene = false;
    this.save = this.room = this.boss = null; // en el título no hay partida cargada: nada puede escribir encima de la guardada
    this.state = 'title'; G.Audio.music('title'); G.Audio.boss = false;
    const has = !!G.Save.load();
    const items = [];
    if (has) items.push({ label: 'Continuar', action: () => { this.menu = null; this.continueGame(); } });
    items.push({ label: 'Nueva partida', action: () => {
      if (has) this.menu = new G.Menu('¿Borrar la partida guardada?', [{ label: 'Sí, empezar de nuevo', action: () => { this.menu = null; this.newGame(); } }, { label: 'No', action: () => this.toTitle() }], { noBg: true, back: () => this.toTitle() });
      else { this.menu = null; this.newGame(); }
    } });
    if (G.Auto) items.push({ label: 'Modo prueba (juega solo)', action: () => { this.menu = null; G.Auto.start(); } });
    items.push({ label: 'Opciones', action: () => this.optionsMenu(() => this.toTitle()) });
    items.push({ label: 'Créditos', action: () => { this.menu = null; this.state = 'credits'; this.creditsT = 0; } });
    this.menu = new G.Menu('', items, { noBg: true, w: 220 });
  },
  startEnding() {
    const ec = Object.keys(this.save.echoes).length;
    this.endKind = ec >= 16 ? 'true' : 'normal';
    this.save.cleared = this.endKind; this.writeSave();
    this.state = 'ending'; this.introI = 0; this.introT = 0; G.Audio.music('title');
  },

  // temporizadores en tiempo de juego (respetan pausa y velocidad)
  later(sec, fn) { (this.timers || (this.timers = [])).push({ t: sec, fn }); },
  // ---------- bucle ----------
  update(dt) {
    I.update(); G.Audio.tick();
    this.t += dt;
    if (this.timers && this.timers.length && (this.state === 'play' || this.state === 'dialog')) { for (const tm of this.timers.slice()) if ((tm.t -= dt) <= 0) { this.timers.splice(this.timers.indexOf(tm), 1); tm.fn(); } }
    if (this.toast) { this.toast.t += dt; if (this.toast.t > this.toast.dur) this.toast = null; }
    if (this.banner) { this.banner.t += dt; if (this.banner.t > this.banner.dur) this.banner = null; }
    if (this.bark) { this.bark.t += dt; if (this.bark.t > this.bark.dur) this.bark = null; }
    if (this.fade > 0) this.fade = Math.max(0, this.fade - dt * 2.5);
    switch (this.state) {
      case 'title': if (this.menu) this.menu.update(); break;
      case 'credits': this.creditsT += dt; if ((this.creditsT > 1 && (I.pressed('ok') || I.pressed('jump') || I.pressed('back') || G.Touch.takeTap()))) this.toTitle(); break;
      case 'intro': case 'ending': {
        this.introT += dt; const cards = this.state === 'intro' ? G.PROLOGUE : G.ENDINGS[this.endKind];
        let tap = G.Touch.takeTap(); while (G.Touch.takeTap());
        if (this.introT > 0.6 && (I.pressed('ok') || I.pressed('jump') || I.pressed('attack') || tap)) {
          this.introI++; this.introT = 0; G.Audio.sfx('echo');
          if (this.introI >= cards.length) {
            if (this.state === 'intro') { this.respawnAtBell(); this.save.time = 0; this.showToast('Mueve, salta y golpea', I.lastDevice === 'touch' ? 'Joystick: mover y saltar (arriba) · GOLPE · ECO' : 'Flechas · Espacio salta · X golpea · E eco'); }
            else { this.state = 'credits'; this.creditsT = 0; }
          }
        }
        break;
      }
      case 'dialog': if (this.dialog) this.dialog.update(dt); this.tickWorld(dt * 0, true); break;
      case 'menu': if (this.menu) this.menu.update(); break;
      case 'map': G.MapView.update(dt); break;
      case 'dead':
        this.deadT += dt; G.FX.update(dt);
        if (this.deadT > 2.2) { this.respawnAtBell(); if (this.lostSalt) this.showToast('La tormenta te devuelve a la campana', 'Perdiste ' + this.lostSalt + ' ◆ de sal'); }
        break;
      case 'play': {
        while (G.Touch.takeTap());
        if (I.pressed('pause')) { this.pauseMenu(); break; }
        if (I.pressed('map')) { G.MapView.open(); break; }
        this.save.time += dt;
        if (G.FX.hitstop > 0) { // la pausa del impacto no se traga pulsaciones: se guardan para el siguiente instante
          for (const a of ['attack', 'jump', 'parry', 'dash', 'hook']) if (I.pressed(a)) this.held = Object.assign(this.held || {}, { [a]: 1 });
          G.FX.hitstop -= dt; G.FX.update(dt * 0.2); if (G.FX.hitstop <= 0 && this.held) { Object.assign(I.tapped, this.held); this.held = null; } break;
        }
        this.tickWorld(dt, false);
        break;
      }
    }
  },
  tickWorld(dt, frozen) {
    if (frozen || dt === 0) { this.updateCam(1 / 60); return; }
    const p = this.player, r = this.room;
    this.roomT += dt;
    if (this.echoT > 0) this.echoT -= dt;
    if (this.windRoom) this.wind = Math.sin(this.t * 0.45) * 280 + Math.sin(this.t * 1.7) * 60; else if (!this.boss) this.wind = 0;
    p.update(dt, r);
    if (this.pendingBoss && p.onGround && p.x > 3 * TILE && p.x < (r.gen.W - 4) * TILE && this.roomT > 0.4) this.startBoss();
    for (const e of this.enemies) if (e.alive) {
      const dx = Math.abs(e.x - p.x), dy = Math.abs(e.y - p.y);
      if (dx > G.VW * 1.2 && dy > G.VH) continue; // dormidos fuera de pantalla: ahorro de batería
      e.update(dt, r, p);
      if (e.alive && e.stun <= 0 && G.overlap(e.contactBox(), p)) p.hurt(e.dmg, e.x + e.w / 2, { src: e });
    }
    this.enemies = this.enemies.filter(e => e.alive || false);
    if (this.boss && this.boss.alive && this.bossShown) this.boss.update(dt, r, p);
    G.updateShots(dt, r, p); G.updatePickups(dt, r, p);
    G.FX.update(dt);
    for (const n of this.npcs) n.t += dt;
    this.updateInteract(); if (this.trial) G.Trials.update(dt);
    if (this.locked && !(this.boss && this.boss.alive)) this.openBars(); // seguro: sin jefe no hay rejas
    if (!this.cutscene) this.checkStory();
    this.checkExit();
    this.updateCam(dt);
  },
  checkStory() {
    const r = this.room, k = r.o.story;
    if (k && !this.save.flags['s:' + k] && this.roomT > 0.5 && this.player.onGround) {
      this.save.flags['s:' + k] = 1; this.writeSave();
      this.playScene(G.SCENES[k]);
    }
    // aviso de puertas bloqueadas
    const p = this.player, gen = r.gen, c = p.center();
    for (const gt of gen.gates) {
      if (gen.t[gt.y * gen.W + gt.x] === TT.EMPTY) continue;
      if (G.dist(c.x, c.y, gt.x * TILE + 16, gt.y * TILE + 16) < 60) {
        const key = 'hint' + gt.type; if (this[key] && this.t - this[key] < 20) break; this[key] = this.t;
        const msg = { [TT.CRYSTAL]: ['Cristal de sal ámbar', this.save.ab.dash ? 'Lánzate contra él con DASH.' : 'Necesitas más impulso para romperlo.'], [TT.CRACK]: ['Suelo agrietado', this.save.ab.slam ? 'Desde el aire: ABAJO + DASH.' : 'Un golpe muy fuerte desde arriba podría romperlo.'], [TT.SALVIVA]: ['Sal Viva', this.save.ab.deep ? 'Usa tu ECO cerca de ella.' : 'Tu eco aún no es lo bastante profundo.'], [TT.SEAL]: ['Sello del Latido', 'Se abre con la llave del Consejo.'] }[gt.type];
        if (msg) this.showToast(msg[0], msg[1]);
        break;
      }
    }
  },

  // ---------- render ----------
  render(ctx) {
    const VW = G.VW, VH = G.VH;
    ctx.setTransform(G.S, 0, 0, G.S, 0, 0);
    if (this.state === 'title' || this.state === 'credits' || this.state === 'intro' || this.state === 'ending' || this.state === 'boot') { this.renderCards(ctx); return; }
    // menús abiertos desde el título: aún no hay sala que dibujar detrás
    if (!this.room) { drawTitleScene(ctx, this.t, false); if (this.menu) this.menu.draw(ctx); return; }
    const r = this.room, cam = this.cam;
    let sx = 0, sy = 0; if (G.FX.shake > 0) { sx = (Math.random() - 0.5) * G.FX.shake; sy = (Math.random() - 0.5) * G.FX.shake; }
    G.drawBackground(ctx, r.biome, r.x * CW * TILE + cam.x, r.y * CH * TILE + cam.y, this.t);
    ctx.save(); ctx.translate(Math.round(-cam.x + sx), Math.round(-cam.y + sy));
    G.drawTiles(ctx, r, cam, this.echoT, this.t);
    G.drawDecor(ctx, r, cam, this.t);
    // anillas
    for (const rg of r.gen.rings) { ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(rg.x, rg.y - 40); ctx.lineTo(rg.x, rg.y - 8); ctx.stroke(); ctx.strokeStyle = this.save.ab.hook ? '#8ffff0' : '#c9a24a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(rg.x, rg.y, 8, 0, 7); ctx.stroke(); if (this.save.ab.hook) G.glow(ctx, rg.x, rg.y, 22, 'rgba(140,255,240,1)', 0.4); }
    for (const it of this.items) this.drawItem(ctx, it);
    for (const n of this.npcs) drawNPC(ctx, n, this.player, this.t);
    for (const e of this.enemies) e.draw(ctx, this.t);
    if (this.boss && this.boss.alive && this.bossShown) this.boss.draw(ctx, this.t);
    G.drawPickups(ctx, this.t);
    this.player.draw(ctx);
    G.drawShots(ctx, this.t);
    G.FX.draw(ctx);
    ctx.restore();
    if (!G.lowFx) G.ambient(ctx, r.biome, 1 / 60, this.t, this.wind);
    G.drawVignette(ctx);
    if (this.echoT > 0) { ctx.fillStyle = 'rgba(20,80,90,' + Math.min(0.18, this.echoT * 0.1) + ')'; ctx.fillRect(0, 0, VW, VH); }
    if (G.FX.flash > 0) { ctx.globalAlpha = Math.min(0.7, G.FX.flash); ctx.fillStyle = G.FX.flashCol; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
    G.drawHUD(ctx, this, this.t); if (this.trial) G.Trials.hud(ctx);
    G.Touch.draw(ctx);
    if (this.state === 'dialog' && this.dialog) this.dialog.draw(ctx, this.t);
    if (this.state === 'map') G.drawMap(ctx, this, this.t);
    if (this.state === 'menu' && this.menu) this.menu.draw(ctx);
    if (this.state === 'dead') { ctx.fillStyle = 'rgba(240,240,250,' + Math.min(1, this.deadT / 1.5) + ')'; ctx.fillRect(0, 0, VW, VH); ctx.fillStyle = 'rgba(60,60,80,' + Math.min(1, this.deadT / 1.5) + ')'; ctx.font = G.italic() + '16px ' + FONT_T; ctx.textAlign = 'center'; ctx.fillText('La sal te cubre... pero tu eco sigue sonando.', VW / 2, VH / 2); }
    if (this.fade > 0) { ctx.fillStyle = 'rgba(0,0,0,' + this.fade + ')'; ctx.fillRect(0, 0, VW, VH); }
  },
  drawItem(ctx, it) {
    const t = this.t;
    if (it.kind === 'bell') {
      const on = this.save.bell === this.room.id;
      ctx.fillStyle = '#3a2418'; ctx.fillRect(it.x - 22, it.y - 64, 44, 6); ctx.fillRect(it.x - 20, it.y - 64, 5, 64); ctx.fillRect(it.x + 15, it.y - 64, 5, 64);
      ctx.save(); ctx.translate(it.x, it.y - 58); ctx.rotate(Math.sin(t * 1.5) * 0.08);
      ctx.fillStyle = on ? '#ffd36b' : '#c9a24a'; ctx.strokeStyle = '#120a14'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-12, 28); ctx.quadraticCurveTo(-12, 2, 0, 2); ctx.quadraticCurveTo(12, 2, 12, 28); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      G.glow(ctx, it.x, it.y - 40, 50, 'rgba(255,211,107,1)', on ? 0.55 : 0.3);
    } else if (it.kind === 'bigbell') {
      ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(-0.25);
      ctx.fillStyle = '#8a6a2a'; ctx.strokeStyle = '#120a14'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-70, 0); ctx.quadraticCurveTo(-64, -120, 0, -130); ctx.quadraticCurveTo(30, -128, 40, -110); ctx.lineTo(10, -70); ctx.lineTo(30, -40); ctx.lineTo(5, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#8a6a2a'; ctx.beginPath(); ctx.moveTo(it.x + 40, it.y); ctx.lineTo(it.x + 60, it.y - 40); ctx.lineTo(it.x + 90, it.y); ctx.fill(); ctx.stroke();
    } else if (it.kind === 'egg') {
      const pulse = 1 + Math.sin(t * 1.8) * 0.02;
      G.glow(ctx, it.x, it.y - 90, 160, 'rgba(255,140,200,1)', 0.35 + 0.15 * Math.sin(t * 1.8));
      ctx.fillStyle = '#f2e6ee'; ctx.strokeStyle = '#120a14'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(it.x, it.y - 90 * pulse, 70 * pulse, 92 * pulse, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,106,213,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(it.x - 30, it.y - 150); ctx.lineTo(it.x - 10, it.y - 110); ctx.lineTo(it.x - 24, it.y - 70); ctx.stroke();
    } else if (it.kind === 'echo') {
      if (it.taken) return; const y = it.y + Math.sin(t * 2) * 4;
      G.glow(ctx, it.x, y, 36, 'rgba(120,255,240,1)', 0.6);
      ctx.strokeStyle = '#bffff6'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(it.x, y, 4 + ((t * 12 + i * 6) % 18), 0, 7); ctx.globalAlpha = 1 - ((t * 12 + i * 6) % 18) / 18; ctx.stroke(); } ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(it.x, y, 4, 0, 7); ctx.fill();
    } else if (it.kind === 'reach' && !it.taken) {
      // eslabón dorado: un tramo de bastón con anillas, girando despacio
      const y = it.y + Math.sin(t * 2.5) * 4;
      G.glow(ctx, it.x, y, 44, 'rgba(255,214,110,1)', 0.65);
      ctx.save(); ctx.translate(it.x, y); ctx.rotate(-0.6 + Math.sin(t * 1.6) * 0.25);
      ctx.strokeStyle = '#120a14'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(15, 0); ctx.stroke();
      ctx.strokeStyle = '#c98a3a'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(15, 0); ctx.stroke();
      ctx.fillStyle = '#ffcf5a'; ctx.strokeStyle = '#120a14'; ctx.lineWidth = 2;
      for (const x of [-15, 15]) { ctx.beginPath(); ctx.ellipse(x, 0, 4.5, 6.5, 0, 0, 7); ctx.fill(); ctx.stroke(); }
      ctx.restore();
      ctx.fillStyle = 'rgba(255,240,200,' + (0.5 + 0.5 * Math.sin(t * 5)) + ')'; ctx.fillRect(it.x + 10, y - 14, 2, 2);
    } else if ((it.kind === 'heart' || it.kind === 'bowl') && !it.taken) {
      const y = it.y + Math.sin(t * 2.5) * 4;
      G.glow(ctx, it.x, y, 40, it.kind === 'heart' ? 'rgba(255,170,70,1)' : 'rgba(100,240,220,1)', 0.6);
      ctx.fillStyle = it.kind === 'heart' ? '#ffb347' : '#5fe0d0'; ctx.strokeStyle = '#120a14'; ctx.lineWidth = 2;
      if (it.kind === 'heart') { ctx.beginPath(); ctx.moveTo(it.x, y + 9); ctx.bezierCurveTo(it.x - 14, y - 2, it.x - 8, y - 12, it.x, y - 5); ctx.bezierCurveTo(it.x + 8, y - 12, it.x + 14, y - 2, it.x, y + 9); ctx.fill(); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(it.x, y - 2, 10, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    }
  },
  renderCards(ctx) {
    const VW = G.VW, VH = G.VH, t = this.t;
    drawTitleScene(ctx, t, this.state === 'ending' && this.endKind === 'true');
    ctx.textAlign = 'center';
    if (this.state === 'title') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, VW, VH);
      ctx.font = 'bold 46px ' + FONT_T; ctx.fillStyle = '#120a14'; ctx.fillText('ECO DE SAL', VW / 2 + 2, 84);
      const gr = ctx.createLinearGradient(0, 50, 0, 90); gr.addColorStop(0, '#fff3c8'); gr.addColorStop(1, '#ffb347'); ctx.fillStyle = gr; ctx.fillText('ECO DE SAL', VW / 2, 82);
      ctx.font = G.italic() + '13px ' + FONT_T; ctx.fillStyle = '#f2e6ff'; const quote = '«Durante mil años os he llevado. Nadie me preguntó adónde.»'; let qs = 13; while (qs > 9 && ctx.measureText(quote).width > VW - 24) { qs -= 0.5; ctx.font = G.italic() + qs + 'px ' + FONT_T; } ctx.fillText(quote, VW / 2, 110);
      if (this.menu) { this.menu.opts.noBg = true; ctx.save(); ctx.translate(0, 50); this.menu.draw(ctx); ctx.restore(); this.menu.rects.forEach(r => r.y += 50); }
      ctx.font = '9px ' + FONT; ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillText('v1.3 · Un juego original', VW / 2, VH - 8);
    } else if (this.state === 'intro' || this.state === 'ending') {
      const cards = this.state === 'intro' ? G.PROLOGUE : G.ENDINGS[this.endKind];
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, VW, VH);
      const txt = cards[Math.min(this.introI, cards.length - 1)] || '';
      ctx.globalAlpha = Math.min(1, this.introT * 1.5); ctx.fillStyle = '#fff3e0'; ctx.font = G.italic() + '17px ' + FONT_T;
      const lines = G.wrap(ctx, txt, Math.min(520, VW - 60)); lines.forEach((l, i) => ctx.fillText(l, VW / 2, VH / 2 - (lines.length - 1) * 12 + i * 24));
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 4); ctx.font = '10px ' + FONT; ctx.fillStyle = '#ffd36b'; ctx.fillText('toca o pulsa para continuar', VW / 2, VH - 20); ctx.globalAlpha = 1;
    } else if (this.state === 'credits') {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, VW, VH);
      const L = ['ECO DE SAL', '', 'Diseño, historia, código, arte procedural y música generativa', 'creados para este proyecto', '', 'Iru · Tula · Kesh · Mabu · Doa · Oyamá · Kayra', '', this.save && this.save.cleared ? ('Tiempo: ' + fmtTime(this.save.time) + ' · Ecos: ' + Object.keys(this.save.echoes).length + '/20 · Muertes: ' + (this.stats.deaths || 0) + ' · Paradas: ' + (this.stats.parries || 0)) : '', '', 'Gracias por escuchar.'];
      ctx.fillStyle = '#fff3e0'; L.forEach((l, i) => { ctx.font = (i === 0 ? 'bold 26px ' : '13px ') + FONT_T; ctx.fillText(l, VW / 2, 70 + i * 22); });
    }
  }
};
const fmtTime = s => { s = Math.floor(s || 0); return Math.floor(s / 3600) + 'h ' + String(Math.floor(s / 60) % 60).padStart(2, '0') + 'm'; };

// ---------- NPCs ----------
const NPC_LOOK = {
  tula: { robe: '#d9822b', skin: '#b07a50', hat: 'wide', h: 46, acc: '#ffd36b' },
  kesh: { robe: '#4a8a3a', skin: '#7a4a2a', hat: 'scarf', h: 38, acc: '#9be86a' },
  mabu: { robe: '#5a4a8a', skin: '#a07858', hat: 'hood', h: 42, acc: '#c7b8ff', cane: 1 },
  doa: { robe: '#3a6a8a', skin: '#c08a60', hat: 'wrap', h: 48, acc: '#7fd0ff', pack: 1 }
};
function drawNPC(ctx, n, p, t) {
  const L = NPC_LOOK[n.who], x = n.x, y = n.y, f = p.x > x ? 1 : -1, OUT = '#120a14', h = L.h;
  ctx.lineWidth = 2; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  if (L.pack) { ctx.fillStyle = '#7a5a3a'; ctx.fillRect(x - f * 14 - 8, y - h + 10, 16, 22); ctx.strokeRect(x - f * 14 - 8, y - h + 10, 16, 22); }
  ctx.fillStyle = L.robe; ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.lineTo(x - 7, y - h + 14); ctx.lineTo(x + 7, y - h + 14); ctx.lineTo(x + 10, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = L.skin; ctx.beginPath(); ctx.arc(x + f, y - h + 6, 7, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = OUT; ctx.fillRect(x + f * 3 - 1, y - h + 5, 2, 2);
  if (L.hat === 'wide') { ctx.fillStyle = '#7a3a1a'; ctx.beginPath(); ctx.ellipse(x, y - h + 1, 15, 4, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillRect(x - 6, y - h - 6, 12, 7); ctx.fillStyle = L.acc; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(x + i * 11, y - h + 5 + Math.sin(t * 3 + i) * 1, 2, 0, 7); ctx.fill(); } }
  if (L.hat === 'scarf') { ctx.fillStyle = L.acc; ctx.beginPath(); ctx.arc(x + f, y - h + 3, 7.5, Math.PI, 0); ctx.fill(); ctx.stroke(); }
  if (L.hat === 'hood') { ctx.fillStyle = L.robe; ctx.beginPath(); ctx.arc(x + f, y - h + 5, 9, Math.PI * 0.9, Math.PI * 2.1); ctx.fill(); ctx.stroke(); }
  if (L.hat === 'wrap') { ctx.fillStyle = '#e8dcc8'; ctx.fillRect(x - 8 + f, y - h - 1, 16, 6); ctx.strokeRect(x - 8 + f, y - h - 1, 16, 6); }
  if (L.cane) { ctx.strokeStyle = '#cfc6b0'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x + f * 12, y); ctx.lineTo(x + f * 10, y - h + 18); ctx.stroke(); }
  // manos que signan
  const s = (n.who === 'kesh' || n.who === 'mabu') ? Math.sin(t * 6) * 3 : Math.sin(t * 2) * 1;
  ctx.fillStyle = L.skin; ctx.beginPath(); ctx.arc(x + f * 9, y - h + 22 + s, 2.8, 0, 7); ctx.arc(x + f * 5, y - h + 24 - s, 2.8, 0, 7); ctx.fill();
}

// ---------- escena de título (Kayra caminando) ----------
G.drawTitleScene = (ctx, t, hatched) => drawTitleScene(ctx, t, hatched);
function drawTitleScene(ctx, t, hatched) {
  const VW = G.VW, VH = G.VH;
  const gr = ctx.createLinearGradient(0, 0, 0, VH); gr.addColorStop(0, '#2b1b4a'); gr.addColorStop(0.5, '#b0587a'); gr.addColorStop(0.8, '#f0b07a'); gr.addColorStop(1, '#f6e6d0');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, VW, VH);
  G.glow(ctx, VW * 0.7, VH * 0.6, 200, 'rgba(255,220,160,1)', 0.5);
  // planicie de sal
  ctx.fillStyle = '#f2e9dc'; ctx.fillRect(0, VH * 0.78, VW, VH);
  ctx.fillStyle = 'rgba(200,190,220,0.5)'; for (let i = 0; i < 12; i++) { ctx.fillRect(((i * 97 - t * 20) % (VW + 100) + VW + 100) % (VW + 100) - 50, VH * 0.8 + (i % 4) * 14, 60, 2); }
  // Kayra
  const kx = VW * 0.35 + Math.sin(t * 0.1) * 20, ky = VH * 0.72, step = Math.sin(t * 0.8);
  ctx.fillStyle = '#4a2a44';
  for (let i = 0; i < 4; i++) { const lx = kx - 120 + i * 80, lift = (i % 2 ? step : -step) * 8; ctx.fillRect(lx - 14, ky - 30 - lift, 28, 60 + VH * 0.06 + lift); }
  ctx.beginPath(); ctx.ellipse(kx, ky - 40, 190, 70, 0, Math.PI, 0); ctx.fill();
  ctx.beginPath(); ctx.ellipse(kx + 200, ky - 40 + Math.sin(t * 0.8) * 3, 40, 26, -0.2, 0, 7); ctx.fill();
  // ciudad sobre el caparazón
  for (let i = 0; i < 16; i++) { const bx = kx - 150 + i * 19, bh = 20 + ((i * 37) % 40), by = ky - 40 - Math.sqrt(Math.max(0, 1 - ((bx - kx) / 190) ** 2)) * 70; ctx.fillRect(bx, by - bh, 14, bh + 4); if (i % 3 === 0) { ctx.beginPath(); ctx.arc(bx + 7, by - bh, 7, Math.PI, 0); ctx.fill(); } }
  ctx.fillStyle = 'rgba(255,210,140,0.8)'; for (let i = 0; i < 10; i++) { const bx = kx - 140 + i * 30; ctx.fillRect(bx, ky - 100 - (i * 13) % 30, 3, 4); }
  if (hatched) { ctx.fillStyle = '#6a3a5a'; ctx.beginPath(); ctx.ellipse(kx + 300, ky - 10, 50, 22, 0, Math.PI, 0); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.4)'; for (let i = 0; i < 30; i++) ctx.fillRect(((i * 53 + t * 60) % VW), (i * 31) % VH, 2, 1);
}

// ---------- arranque ----------
G.resize = function () {
  const c = G.canvas, w = window.innerWidth, h = window.innerHeight;
  const aspect = w / h; G.VH = 360; G.VW = Math.round(G.clamp(360 * aspect, 480, 800));
  const cssW = Math.min(w, h * G.VW / G.VH), cssH = cssW * G.VH / G.VW;
  c.style.width = cssW + 'px'; c.style.height = cssH + 'px';
  const dpr = Math.min(window.devicePixelRatio || 1, G.lowFx ? 1.25 : 2);
  G.S = Math.min(cssH * dpr / G.VH, G.lowFx ? 2 : 3);
  c.width = Math.round(G.VW * G.S); c.height = Math.round(G.VH * G.S);
  G.clearRenderCaches(); G.Touch.layout();
};
// Android: botón atrás y pausa de la app
G.backPressed = function () {
  if (G.Store.closeCode()) return true;
  const st = g.state;
  if (st === 'play') { g.pauseMenu(); return true; }
  if (st === 'map') { G.MapView.close(); return true; }
  if (st === 'menu' && g.menu) { if (g.menu.opts.back) g.menu.opts.back(); else { g.menu = null; g.state = 'play'; } return true; }
  if (st === 'dialog' || st === 'dead' || st === 'boot') return true; // nunca cerrar la app a media escena
  if (st === 'credits' || st === 'intro' || st === 'ending') { g.toTitle(); return true; }
  return false; // en el título: salir
};
G.onAppPause = function () { if (g.save && g.state !== 'title') g.writeSave(); if (g.state === 'play' && !g.auto) g.pauseMenu(); if (G.Audio.ctx) G.Audio.ctx.suspend(); };
G.boot = function () {
  G.canvas = document.getElementById('game'); const ctx = G.canvas.getContext('2d', { alpha: false });
  try { const o = JSON.parse(localStorage.getItem('ecodesal_opts')); if (o) Object.assign(g.opts, o); } catch (e) { }
  G.i18nCanvas(ctx); G.setLang(g.opts.lang || G.detectLang());
  G.lowFx = g.opts.lowFx; G.Audio.vol.music = g.opts.music; G.Audio.vol.sfx = g.opts.sfx;
  G.buildWorld(); G.Store.init(); I.init(); G.Touch.init(G.canvas);
  window.addEventListener('resize', G.resize); G.resize();
  let paused = false;
  document.addEventListener('visibilitychange', () => {
    paused = document.hidden;
    if (G.Audio.ctx) { if (paused) G.Audio.ctx.suspend(); else G.Audio.ctx.resume(); }
    if (paused && g.save && g.state !== 'title') g.writeSave();
    if (paused && g.state === 'play' && !g.auto) g.pauseMenu();
  });
  g.toTitle();
  if (G.Auto && /^#(prueba|auto|demo)$/i.test(location.hash)) G.Auto.start();
  let last = performance.now(), acc = 0; const STEP = 1 / 60;
  const frame = now => {
    requestAnimationFrame(frame);
    if (paused) { last = now; return; }
    acc += Math.min(0.1, (now - last) / 1000); last = now;
    let n = 0; while (acc >= STEP && n < 4) { const k = g.auto && !G.Auto.manual ? G.Auto.speed : 1; for (let i = 0; i < k; i++) g.update(STEP); acc -= STEP; n++; }
    if (n) g.render(ctx);
  };
  requestAnimationFrame(frame);
  G.__ready = true;
};
})();
