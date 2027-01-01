// MALA TINTA — MODO PRUEBA: el juego se juega solo.
// Piloto automático con la física real: elige el siguiente jefe u objeto, traza la ruta entre salas,
// navega por las plataformas (saltos, doble salto, caídas), pelea, recoge ecos y corazones y avanza los diálogos.
// Si un tramo se atasca, usa un "planeo de eco" para no quedarse bloqueado. No toca la partida guardada.
(function () {
'use strict';
const G = globalThis.G, TT = G.TT, TILE = G.TILE, I = G.Input, Phys = G.Phys;
const g = G.game;

const A = G.Auto = {
  on: false, speed: 2, v: {}, last: {}, t: 0,
  start() {
    this.on = true; this.speed = this.speed || 2; this.reset(); this.manual = false; this.menuOpen = false; this.snaps = []; this.snapIdx = -1; this.snapRoom = null;
    g.auto = true; g.save = G.newSave(); g.stats = {}; g.menu = null;
    I.clear(); g.startPlay(true);
  },
  stop() {
    this.on = false; this.manual = false; this.menuOpen = false; g.auto = false; g.autoGlide = false; this.v = {}; I.clear(); g.toTitle();
  },
  reset() { this.stats = { rooms: 0, glides: 0 }; this.abN = -1; this.roomId = null; this.goal = null; this.plan = null; this.glide = null; this.cardT = 0; this.dlgT = 0; this.bossHp = 0; this.bossT = 0; this.fightT = 0; },

  // ---------- botones virtuales ----------
  press(a) { this.v[a] = !this.last[a]; }, // alterna para generar pulsaciones nuevas
  hold(a) { this.v[a] = true; },

  tick(dt) {
    this.last = this.v; this.v = {}; this.t += dt;
    if (this.menuOpen) { if (g.state === 'menu') return; this.menuOpen = false; }
    // botones del panel (entrada real); en modo manual, el resto de toques sigue al juego
    let tap; const rest = []; while ((tap = G.Touch.takeTap())) if (!this.onTap(tap)) rest.push(tap);
    if (!this.on || this.menuOpen) return;
    if (this.manual) G.Touch.taps.push(...rest);
    this.snapTick();
    if (this.manual) return; // juegas tú: el juego responde a tus controles con normalidad
    if ((I.keys.pause || I.keys.back) && !this.escHeld) { this.escHeld = true; this.stop(); return; }
    if (!(I.keys.pause || I.keys.back)) this.escHeld = false;
    const st = g.state;
    if (st === 'intro' || st === 'ending') { if (g.introT > 3.4) this.press('ok'); return; }
    if (st === 'credits') { this.cardT += dt; if (this.cardT > 7) this.stop(); return; }
    if (st === 'dialog') { const d = g.dialog; this.dlgT += dt; if (d && d.chars >= d.lines[d.i][1].length && this.dlgT > 1.6) { this.press('ok'); this.dlgT = 0; } return; }
    this.dlgT = 0;
    if (st === 'menu') { g.menu = null; g.state = 'play'; return; }
    if (st === 'map') { g.state = 'play'; return; }
    if (st !== 'play' || !g.player) return;
    this.play(dt);
  },
  onTap(p) {
    for (const r of this.rects || []) if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
      G.Audio.sfx('ui');
      if (r.id === 'exit') this.stop();
      else if (r.id === 'speed') { if (!this.manual) this.speed = this.speed >= 4 ? 1 : this.speed * 2; }
      else if (r.id === 'mode') this.setManual(!this.manual);
      else if (r.id === 'rew') this.rewind();
      else if (r.id === 'list') this.openList();
      return true;
    }
    return false;
  },
  setManual(m) {
    this.manual = m; this.v = {}; this.glide = null; g.autoGlide = false; this.plan = null; I.clear();
    if (m) g.showToast('Juegas tú', 'Toca AUTO cuando quieras que el juego siga solo.');
    else { this.goal = g.room ? this.pickGoal() : null; this.roomId = g.room && g.room.id; g.showToast('Piloto automático', 'El juego vuelve a jugarse solo.'); }
  },

  // ---------- puntos de retroceso (uno por sala, al pisar suelo) ----------
  snapTick() {
    if (g.state !== 'play' || !g.player || !g.room) return;
    if (g.room.id !== this.snapRoom) { this.snapRoom = g.room.id; this.snapPending = true; }
    const p = g.player;
    if (this.snapPending && p.onGround && !g.autoGlide && !g.cutscene && !p.dead) {
      this.snapPending = false;
      this.snaps.length = this.snapIdx + 1;
      this.snaps.push({ save: JSON.stringify(g.save), stats: JSON.stringify(g.stats || {}), room: g.room.id, x: p.x, y: p.y, hp: p.hp, res: p.res, at: this.t, time: g.save.time || 0 });
      if (this.snaps.length > 80) this.snaps.shift();
      this.snapIdx = this.snaps.length - 1;
    }
  },
  rewind() {
    if (this.snapIdx < 0 || !this.snaps.length) return;
    const cur = this.snaps[this.snapIdx];
    // primer toque: reinicia la sala actual; si se acaba de retroceder, va a la anterior
    this.restore(this.t - cur.at > 4 || this.snapIdx === 0 ? this.snapIdx : this.snapIdx - 1);
  },
  restore(i) {
    const s = this.snaps[i]; if (!s) return;
    for (const r of G.world.list) { delete r.gen; delete r._nav; }
    G.clearRenderCaches();
    g.save = JSON.parse(s.save); g.stats = JSON.parse(s.stats);
    g.timers = []; g.dialog = null; g.menu = null; g.boss = null; g.cutscene = false; g.locked = null; g.state = 'play'; g.toast = null;
    g.player = new G.Player(g.save); G.Touch.layout();
    g.loadRoom(s.room);
    const p = g.player; p.place(s.x, s.y); p.vx = p.vy = 0; p.hp = s.hp; p.res = s.res; p.lastSafe = { x: s.x, y: s.y };
    g.fade = 0.9; g.snapCam();
    s.at = this.t; this.snapIdx = i; this.snapRoom = s.room; this.snapPending = false;
    this.roomId = s.room; this.plan = null; this.glide = null; g.autoGlide = false; this.exitT = 0; this.abN = -1; this.goal = this.pickGoal(); this.v = {}; I.clear();
    g.showToast('◀◀ ' + G.world.rooms[s.room].name, 'Escenario ' + (i + 1) + ' de ' + this.snaps.length + (this.manual ? ' · juegas tú' : ' · piloto automático'), 2.4);
  },
  openList() {
    if (!this.snaps.length) return;
    const fmt = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
    const items = this.snaps.map((s, i) => {
      const r = G.world.rooms[s.room], k = r.o.boss || r.o.mini, done = JSON.parse(s.save).flags['b:' + r.id];
      return { label: (i + 1) + '. ' + r.name + (k && !done ? ' ⚔' : '') + (i === this.snapIdx ? '  ◀' : ''), right: fmt(s.time), action: () => { this.closeList(); this.restore(i); } };
    }).reverse();
    this.menuOpen = true; this.wasState = g.state;
    g.menu = new G.Menu('Repetir un escenario', items, { back: () => this.closeList(), w: 380, ih: 22, footer: () => '⚔ = jefe aún sin vencer · elige y se repite desde ahí' });
    g.state = 'menu';
  },
  closeList() { g.menu = null; g.state = this.wasState === 'dialog' && g.dialog ? 'dialog' : 'play'; this.menuOpen = false; I.clear(); },

  // ---------- objetivos ----------
  passable(L, from) {
    const s = g.save, gt = L.gate;
    if (!gt || s.gates[L.key]) return true;
    if (gt === 'slam') return !!s.ab.slam && (L.kind !== 'v' || from === L.top);
    return !!s.ab[gt];
  },
  roomPath(from, to) {
    const prev = { [from]: null }, q = [from];
    while (q.length) {
      const id = q.shift(); if (id === to) break;
      for (const d of G.world.rooms[id].doors) if (!(d.to in prev) && this.passable(d.link, id)) { prev[d.to] = id; q.push(d.to); }
    }
    if (!(to in prev)) return null;
    const path = []; for (let c = to; c; c = prev[c]) path.unshift(c);
    return path;
  },
  pickGoal() {
    const s = g.save, here = g.room.id; let best = null, bl = 1e9;
    const left = G.world.list.filter(r => (r.o.boss || r.o.mini) && !s.flags['b:' + r.id] && r.o.boss !== 'campana');
    const cands = left.concat(G.world.list.filter(r => r.o.item && !s.items[r.id]));
    // antes del final: reunir ecos hasta 16 para ver el final verdadero
    if (!left.length && Object.keys(s.echoes).length < 16) cands.push(...G.world.list.filter(r => r.o.echo !== undefined && !s.echoes[r.o.echo]));
    if (!left.length && (Object.keys(s.echoes).length >= 16 || !cands.some(r => this.roomPath(here, r.id)))) cands.push(G.world.rooms.K2);
    for (const r of cands) {
      if (r.o.boss === 'campana' && s.flags['b:' + r.id]) continue;
      const p = this.roomPath(here, r.id); if (p && p.length < bl) { bl = p.length; best = { id: r.id, path: p }; }
    }
    return best;
  },
  goalDone(r) { const s = g.save; return (r.o.boss || r.o.mini) ? !!s.flags['b:' + r.id] : r.o.item ? !!s.items[r.id] : r.o.echo !== undefined ? !!s.echoes[r.o.echo] : true; },
  goalLabel() {
    if (!this.goal) return 'Explorando';
    const r = G.world.rooms[this.goal.id], k = r.o.boss || r.o.mini;
    if (k && !g.save.flags['b:' + r.id]) return (r.o.boss ? 'Jefe: ' : 'Minijefe: ') + G.BOSS_TITLES[k][0];
    if (r.o.item) return (r.o.item === 'reach' ? 'Tramo de cadena · ' : 'Cicatriz · ') + r.name;
    if (r.o.echo !== undefined && !g.save.echoes[r.o.echo]) return 'Recuerdo de Teo · ' + r.name;
    return r.name;
  },

  // ---------- grafo de navegación de la sala ----------
  graph(room) {
    if (room._nav && room._navAb === this.abKey()) return room._nav;
    const gen = room.gen, W = gen.W, H = gen.H, dj = !!g.save.ab.djump;
    const tile = (x, y) => Phys.tile(room, x, y);
    const solid = (x, y) => { const v = tile(x, y); return v !== -1 && G.isSolidType(v); };
    const supp = (x, y) => { const v = tile(x, y); return (G.isSolidType(v) && v !== TT.BARS) || v === TT.PLAT || v === TT.SILENT; };
    const nodes = new Map();
    for (let y = 2; y < H; y++) for (let x = 1; x < W - 1; x++) if (supp(x, y) && !solid(x, y - 1) && !solid(x, y - 2) && tile(x, y - 1) !== TT.SPIKE) nodes.set(y * W + x, { x, y, id: y * W + x, e: [] });
    const clearRow = (y, x0, x1) => { for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) if (solid(x, y)) return false; return true; };
    const clearCol = (x, y0, y1) => { for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) if (solid(x, y)) return false; return true; };
    for (const a of nodes.values()) for (let dy = -7; dy <= 10; dy++) for (let dx = -8; dx <= 8; dx++) {
      if (!dx && !dy) continue;
      const bx = a.x + dx; if (bx < 0 || bx >= W) continue;
      const b = nodes.get((a.y + dy) * W + bx); if (!b) continue;
      const rise = -dy, adx = Math.abs(dx); let c = 0;
      if (rise === 0 && adx === 1) c = 1;
      else if (rise >= 0) {
        const maxX = rise <= 1 ? 5 : rise <= 3 ? 4 : (dj && rise <= 6 ? 5 : -1);
        if (adx > maxX) continue;
        if (!clearCol(a.x, a.y - 1, b.y - 2) || !clearRow(b.y - 1, a.x, b.x) || !clearRow(b.y - 2, a.x, b.x)) continue;
        c = adx + 2 + rise * 0.8 + (rise > 3 ? 3 : 0);
      } else {
        const drop = -rise, maxX = Math.min(8, 2 + (drop >> 1) + (dj ? 2 : 0));
        if (adx > maxX) continue;
        const onPlat = tile(a.x, a.y) === TT.PLAT || tile(a.x, a.y) === TT.SILENT;
        if (adx === 0 && !onPlat) continue;
        if (!clearRow(a.y - 1, a.x, b.x) || !clearRow(a.y - 2, a.x, b.x) || !clearCol(b.x, a.y - 1, b.y - 1)) continue;
        c = adx + 1.5 + drop * 0.3;
      }
      a.e.push({ to: b.id, c });
    }
    room._nav = { nodes, W }; room._navAb = this.abKey();
    return room._nav;
  },
  abKey() { return g.save.ab.djump ? 'dj' : '-'; },
  nodeAtPlayer(nav) {
    const p = g.player, cx = p.x + p.w / 2, ty = Math.floor((p.y + p.h + 3) / TILE);
    for (const ox of [0, -6, 6, -20, 20]) { const n = nav.nodes.get(ty * nav.W + Math.floor((cx + ox) / TILE)); if (n) return n; }
    return null;
  },
  route(nav, start, goals) {
    const dist = new Map([[start.id, 0]]), prev = new Map(), done = new Set(), open = [start.id];
    let hit = null;
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (dist.get(open[i]) < dist.get(open[bi])) bi = i;
      const id = open.splice(bi, 1)[0]; if (done.has(id)) continue; done.add(id);
      if (goals.has(id)) { hit = id; break; }
      for (const e of nav.nodes.get(id).e) {
        const d = dist.get(id) + e.c;
        if (!dist.has(e.to) || d < dist.get(e.to)) { dist.set(e.to, d); prev.set(e.to, id); open.push(e.to); }
      }
    }
    let glideTo = null;
    if (!hit) { // inalcanzable: llegar lo más cerca posible y planear el resto
      const G0 = [...goals].map(id => nav.nodes.get(id)); let bd = 1e9;
      for (const id of done) { const n = nav.nodes.get(id); for (const q of G0) { const d = Math.hypot(n.x - q.x, n.y - q.y); if (d < bd) { bd = d; hit = id; glideTo = q; } } }
    }
    const path = []; for (let c = hit; c !== undefined; c = prev.get(c)) path.unshift(nav.nodes.get(c));
    return { path, i: 0, glideTo, edgeT: 0, replans: 0 };
  },

  // ---------- objetivo dentro de la sala ----------
  roomTarget() {
    const r = g.room, gen = r.gen;
    // objetos sueltos de esta sala
    for (const it of g.items) if ((it.kind === 'echo' || it.kind === 'heart' || it.kind === 'bowl' || it.kind === 'reach') && !it.taken && !(this.skipItem && this.skipItem === it)) return { kind: 'item', it, x: Math.floor(it.x / TILE), y: Math.round((it.y + (it.kind === 'echo' ? 24 : 20)) / TILE) };
    if (!this.goal) return null;
    if (this.goal.id === r.id) return { kind: 'stay' };
    const k = this.goal.path.indexOf(r.id), next = k >= 0 ? this.goal.path[k + 1] : null;
    const d = next && r.doors.find(q => q.to === next);
    return d ? { kind: 'door', d } : null;
  },
  goalSet(nav, tg) {
    const set = new Set(), gen = g.room.gen, W = gen.W;
    const add = (x, y) => { const n = nav.nodes.get(y * W + x); if (n) set.add(n.id); };
    if (tg.kind === 'item') { for (let r = 0; r <= 3 && !set.size; r++) for (let y = tg.y - r; y <= tg.y + r; y++) for (let x = tg.x - r; x <= tg.x + r; x++) add(x, y); }
    else if (tg.kind === 'door') {
      const d = tg.d;
      if (d.side === 'L' || d.side === 'R') { const fy = (d.idx + 1) * G.CH - 2; for (let k = 1; k <= 6; k++) add(d.side === 'L' ? k : W - 1 - k, fy); }
      else if (d.side === 'U') { const ox = d.idx * G.CW + 10; for (let y = 2; y <= 5; y++) for (let x = ox - 1; x <= ox + 3; x++) add(x, y); }
      else { const ox = d.idx * G.CW + 10, fr = gen.floorRow; for (const x of [ox - 3, ox - 2, ox - 1, ox, ox + 1, ox + 2, ox + 3, ox + 4, ox + 5]) add(x, fr); }
    }
    return set;
  },

  // ---------- comportamiento ----------
  play(dt) {
    const p = g.player, r = g.room;
    if (p.hp <= 1) { p.hp = g.save.maxHp; G.FX.text(p.x + 8, p.y - 14, 'MODO PRUEBA: vida', '#ffc07a'); }
    const abN = Object.keys(g.save.ab).length;
    if (this.roomId !== r.id) {
      const h = this.hist = (this.hist || []).concat(r.id).slice(-6);
      if (h.length === 6 && h[0] === h[2] && h[2] === h[4] && h[1] === h[3] && h[3] === h[5]) { for (const e of g.enemies) if (e.alive) e.takeHit(999, 0, p); this.hist = []; G.FX.text(p.x + 8, p.y - 14, 'MODO PRUEBA: sala despejada', '#ffc07a'); }
    }
    if (this.roomId !== r.id) { this.roomId = r.id; this.plan = null; this.glide = null; g.autoGlide = false; this.exitT = 0; this.skipItem = null; this.waitT = 0; this.goal = this.pickGoal(); this.stats.rooms++; }
    if (abN !== this.abN) { this.abN = abN; this.goal = this.pickGoal(); this.plan = null; }
    if (this.glide) { this.doGlide(dt); return; }
    if (!p.onGround && p.vy < 0 && this.last.jump) this.hold('jump'); // soltar el salto corta la subida
    if (r.o.silent && g.echoT < 1) this.press('echo');
    // jefe
    if (g.boss && g.boss.alive) { if (g.bossShown) this.fightBoss(dt); return; }
    if (g.pendingBoss) { this.walkTo(r.gen.W * TILE / 2); return; }
    if (this.goal && this.goal.id === r.id && this.goalDone(r)) { this.goal = this.pickGoal(); this.plan = null; }
    // curarse si hace falta y no hay peligro
    const foe = this.nearFoe();
    if (p.hp <= 2 && p.flasks > 0 && p.drinkT <= 0 && !foe && p.onGround && !this.last.heal) { this.press('heal'); return; }
    if (foe && this.fightT < 4) { this.fightT += dt; this.attackFoe(foe); return; }
    if (foe && this.fightT >= 4) { // ayuda del modo prueba: el enemigo que bloquea el paso cae con un eco dirigido
      const c = p.center(); this.beam = { x0: c.x, y0: c.y, x1: foe.x + foe.w / 2, y1: foe.y + foe.h / 2, t: 0.3 };
      G.Audio.sfx('echo'); foe.takeHit(999, 0, p); this.fightT = 0; return;
    }
    if (!foe) this.fightT = 0;
    // si el plan no avanza en 3 s, despeja al enemigo más cercano que esté empujando
    const pi = this.plan ? this.plan.i : -1;
    if (pi !== this.lastPi) { this.lastPi = pi; this.stallT = 0; } else if ((this.stallT = (this.stallT || 0) + dt) > 3) {
      this.stallT = 0; const c = p.center(); let best = null, bd = 260;
      for (const e of g.enemies) if (e.alive) { const d = G.dist(e.x + e.w / 2, e.y + e.h / 2, c.x, c.y); if (d < bd) { bd = d; best = e; } }
      if (best) { this.beam = { x0: c.x, y0: c.y, x1: best.x + best.w / 2, y1: best.y + best.h / 2, t: 0.3 }; G.Audio.sfx('echo'); best.takeHit(999, 0, p); }
    }
    this.navigate(dt);
  },
  nearFoe() {
    const p = g.player, c = p.center(); let best = null, bd = 1e9;
    for (const e of g.enemies) if (e.alive) { const ex = e.x + e.w / 2, ey = e.y + e.h / 2, dx = Math.abs(ex - c.x), dy = ey - c.y; if (dx < 95 && dy > -90 && dy < 50) { const d = dx + Math.abs(dy); if (d < bd) { bd = d; best = e; } } }
    return best;
  },
  attackFoe(e) {
    const p = g.player, c = p.center(), ex = e.x + e.w / 2, ey = e.y + e.h / 2, dx = ex - c.x;
    if (Math.abs(dx) > 34) { if (dx > 0) this.hold('right'); else this.hold('left'); }
    else if (Math.sign(dx) !== p.face && Math.abs(dx) > 4) this.hold(dx > 0 ? 'right' : 'left');
    if (ey < c.y - 40 && Math.abs(dx) < 50) { this.hold('up'); if (p.onGround) this.hold('jump'); }
    this.press('attack');
    if (p.res >= 66 && Math.random() < 0.02) this.hold('echo');
  },
  fightBoss(dt) {
    const p = g.player, c = p.center(), b = g.boss;
    const hs = b.hittables().map(h => ({ h, hb: h.hurtbox && h.hurtbox() })).filter(o => o.hb);
    if (!hs.length) { this.walkTo(g.room.gen.W * TILE / 2); return; }
    hs.sort((a, q) => Math.abs(a.hb.x + a.hb.w / 2 - c.x) - Math.abs(q.hb.x + q.hb.w / 2 - c.x));
    const hb = hs[0].hb, tx = hb.x + hb.w / 2, ty = hb.y + hb.h / 2, dx = tx - c.x;
    const want = tx - Math.sign(dx || 1) * (hb.w / 2 + 26);
    if (Math.abs(want - c.x) > 10) this.hold(want > c.x ? 'right' : 'left'); else if (Math.sign(dx) !== p.face) this.hold(dx > 0 ? 'right' : 'left');
    if (ty < c.y - 50 && Math.abs(dx) < hb.w / 2 + 70) { if (p.onGround || p.vy < 0) this.hold('jump'); if (ty < c.y - 70) this.hold('up'); }
    if (Math.abs(dx) < hb.w / 2 + 70) this.press('attack');
    for (const s of g.shots) if (s.owner === 'enemy' && G.dist(s.x, s.y, c.x, c.y) < 60) { this.press('parry'); break; }
    if (b.teleT > 0 && b.teleT < 0.12 && Math.abs(dx) < 170 && p.onGround) this.press('parry');
    for (const f of G.R ? G.R.fx : []) if (f.kind === 'fall' && !f.hit && f.warn - f.t < 0.35 && Math.abs(f.x - c.x) < f.w / 2 + 14) { this.hold(f.x > c.x ? 'left' : 'right'); if (f.warn - f.t < 0.12 && p.onGround) this.press('parry'); }
    for (const z of g.zones) if (z.t < z.warn && z.warn - z.t < 0.3 && c.x > z.x - 10 && c.x < z.x + z.w + 10 && c.y > z.y - 20 && z.w < 400) { this.hold(c.x < z.x + z.w / 2 ? 'left' : 'right'); if (z.warn - z.t < 0.12 && p.onGround) this.press('parry'); }
    if (p.res >= 66) this.hold('echo');
    else if (p.hp <= 2 && p.flasks > 0 && p.drinkT <= 0 && p.onGround && Math.abs(dx) > 140 && !this.last.heal) this.press('heal');
    // ayuda del modo prueba: si el jefe no recibe daño en un rato, un eco dirigido lo alcanza
    const hp = b.hittables().reduce((s, h) => s + (h.hp || 0), 0) + (b.hp || 0);
    if (hp < this.bossHp - 0.1) this.bossT = 0; else this.bossT += dt;
    this.bossHp = hp;
    if (this.bossT > 2.2) {
      this.bossT = 0;
      const tgt = hs[Math.floor(Math.random() * hs.length)];
      G.FX.ring(c.x, c.y, 6, 90, 'rgba(255,61,110,1)', 0.5, 3); G.FX.ring(tgt.hb.x + tgt.hb.w / 2, tgt.hb.y + tgt.hb.h / 2, 6, 70, 'rgba(255,240,180,1)', 0.5, 4);
      this.beam = { x0: c.x, y0: c.y, x1: tgt.hb.x + tgt.hb.w / 2, y1: tgt.hb.y + tgt.hb.h / 2, t: 0.3 };
      G.Audio.sfx('echo'); tgt.h.takeHit(Math.round(p.dmg() * 2.5), 0, p);
    }
  },
  walkTo(x) { const p = g.player, c = p.x + p.w / 2; if (Math.abs(x - c) > 12) this.hold(x > c ? 'right' : 'left'); },

  navigate(dt) {
    const p = g.player, r = g.room, nav = this.graph(r), tg = this.roomTarget();
    if (!tg || tg.kind === 'stay') { this.waitT += dt; if (this.waitT > 2) { this.goal = this.pickGoal(); this.waitT = 0; } return; }
    const cur = p.onGround ? this.nodeAtPlayer(nav) : null;
    if (!this.plan || this.plan.tg !== (tg.it || tg.d)) {
      if (!cur) { this.airT = (this.airT || 0) + dt; if (this.airT > 2.5) this.glideToNearest(nav); else this.steerAir(); return; }
      const goals = this.goalSet(nav, tg);
      if (!goals.size) { if (tg.kind === 'item') { this.skipItem = tg.it; } else this.finalAction(tg, dt); return; }
      if (this.lastTg !== (tg.it || tg.d)) { this.lastTg = tg.it || tg.d; this.tgGlides = 0; }
      this.plan = this.route(nav, cur, goals); this.plan.tg = tg.it || tg.d; this.plan.kind = tg.kind;
    }
    this.airT = 0;
    const pl = this.plan;
    if (cur) {
      let j = pl.path.findIndex(n => n.id === cur.id);
      if (j < 0) for (let k = pl.path.length - 1; k >= pl.i; k--) { const n = pl.path[k]; if (n.y === cur.y && Math.abs(n.x - cur.x) <= 1) { j = k; break; } }
      if (j > pl.i) { pl.i = j; pl.edgeT = 0; }
      else if (j < 0) { // fuera de la ruta: recalcular
        pl.replans++; const goals = this.goalSet(nav, tg);
        if (pl.replans > 6) { this.startGlide(this.nodePos(pl.path[pl.path.length - 1])); return; }
        const np = this.route(nav, cur, goals); Object.assign(pl, { path: np.path, i: 0, glideTo: np.glideTo, edgeT: 0 });
      }
    }
    if (pl.i >= pl.path.length - 1) { // en la meta de la sala
      if (pl.glideTo) { const q = pl.glideTo; pl.glideTo = null; this.startGlide(this.nodePos(q)); return; }
      if (tg.kind === 'item') { this.itemT = (this.itemT || 0) + dt; this.walkTo(tg.it.x); if (this.itemT > 3) { this.startGlide({ x: tg.it.x - 8, y: tg.it.y - 30 }); this.itemT = 0; } return; }
      this.itemT = 0;
      this.finalAction(tg, dt); return;
    }
    pl.edgeT += dt;
    const a = pl.path[pl.i], b = pl.path[pl.i + 1];
    if (pl.edgeT > 3.2) {
      pl.edgeT = 0; this.tgGlides = (this.tgGlides || 0) + 1;
      // atascado varias veces con el mismo objetivo: planear hasta un nodo bastante más adelante (o la meta)
      const far = this.tgGlides >= 2 ? pl.path[pl.path.length - 1] : pl.path[Math.min(pl.path.length - 1, pl.i + 4)];
      this.startGlide(this.nodePos(this.tgGlides >= 2 && pl.glideTo ? pl.glideTo : far)); if (this.tgGlides >= 2 && pl.glideTo) this.tgGlides = 0;
      return;
    }
    this.followEdge(a, b);
  },
  nodePos(n) { return { x: n.x * TILE + 16 - 8, y: n.y * TILE - 40 }; },
  steerAir() {
    const p = g.player, r = g.room, gen = r.gen, cx = p.x + p.w / 2;
    if (p.vy < 0) this.hold('jump'); // no cortar el impulso al cruzar un hueco hacia arriba
    // recién entrado por un hueco del suelo: apartarse para no volver a caer por él
    for (const d of r.doors) if (d.side === 'D') {
      const ox = d.idx * G.CW + 10;
      if (cx > (ox - 1) * TILE && cx < (ox + 4) * TILE && p.y > (gen.floorRow - 9) * TILE) { this.hold(cx < (ox + 1.5) * TILE || (ox + 6) >= gen.W ? (ox - 3 > 1 ? 'left' : 'right') : 'right'); return; }
    }
    if (this.plan) { const b = this.plan.path[Math.min(this.plan.i + 1, this.plan.path.length - 1)]; this.walkTo(b.x * TILE + 16); } },
  followEdge(a, b) {
    const pp = g.player;
    if (pp.onGround && Math.abs(pp.vx) < 25 && (this.last.left || this.last.right)) this.pushT = (this.pushT || 0) + 1 / 60; else this.pushT = 0;
    if (this.pushT > 0.2) { this.pushT = 0; this.hold('jump'); this.hold(b.x * TILE + 16 > pp.x + 8 ? 'right' : 'left'); return; }
    const p = g.player, cx = p.x + p.w / 2, feet = p.y + p.h, tx = b.x * TILE + 16, dx = tx - cx, rise = a.y - b.y, adx = Math.abs(b.x - a.x);
    const room = g.room;
    if (Math.abs(dx) > 5) this.hold(dx > 0 ? 'right' : 'left');
    // sin suelo delante (hueco o pinchos) y el destino no está más abajo: saltar
    if (p.onGround && Math.abs(dx) > 12) {
      const dir = Math.sign(dx), tv = Phys.tile(room, Math.floor((cx + dir * 14) / TILE), Math.floor((feet + 4) / TILE));
      if ((tv === TT.SPIKE) || (rise >= 0 && (tv === TT.EMPTY || tv === -1))) { this.hold('jump'); return; }
    }
    if (rise > 0) {
      if (p.onGround) { if (Math.abs(dx) <= 30 + Math.max(0, 4 - rise) * 22 || adx <= 1) this.hold('jump'); }
      else if (p.vy < 0) this.hold('jump');
      else if (rise > 3 && p.canDJ && feet > b.y * TILE - 6 && g.save.ab.djump) this.press('jump');
    } else if (rise === 0) {
      if (adx > 1 && p.onGround) {
        const dir = Math.sign(dx), fx = Math.floor((cx + dir * 20) / TILE), fy = Math.floor((feet + 4) / TILE), tv = Phys.tile(room, fx, fy);
        if (tv === TT.SPIKE || tv === TT.EMPTY || tv === -1) this.hold('jump');
      } else if (!p.onGround && p.vy < 0) this.hold('jump');
      if (!p.onGround && p.vy > 0 && feet > b.y * TILE + 4 && p.canDJ && g.save.ab.djump) this.press('jump');
    } else {
      const t0 = Phys.tile(room, Math.floor(cx / TILE), Math.floor((feet + 3) / TILE));
      if (Math.abs(dx) < 14 && p.onGround && (t0 === TT.PLAT || t0 === TT.SILENT)) { this.hold('down'); this.press('jump'); }
      else if (p.onGround) { // no saltar a pinchos
        const dir = Math.sign(dx), fx = Math.floor((cx + dir * 22) / TILE), fy = Math.floor((feet + 4) / TILE);
        if (Phys.tile(room, fx, fy) === TT.SPIKE) this.hold('jump');
      }
    }
  },
  finalAction(tg, dt) {
    const p = g.player, r = g.room, gen = r.gen, cx = p.x + p.w / 2, d = tg.d;
    this.exitT = (this.exitT || 0) + dt;
    const gateLeft = () => gen.gates.filter(q => q.key === d.link.key && gen.t[q.y * gen.W + q.x] !== TT.EMPTY);
    const gates = gateLeft();
    if (gates.length) {
      const q = gates[0], ab = g.save.ab;
      if (q.type === TT.SALVIVA && ab.deep && G.dist(cx, p.y + 20, q.x * TILE + 16, q.y * TILE + 16) < 130) { const gy = q.y * TILE + 16 - (p.y + 20); this.inkC = (this.inkC || 0) + dt; if (this.inkC < 0.75) { this.hold('attack'); if (gy < -40) this.hold('up'); else if (Math.sign(q.x * TILE + 16 - cx) !== p.face) this.hold(q.x * TILE + 16 > cx ? 'right' : 'left'); return; } this.inkC = 0; return; }
      if (this.exitT > 3) { g.openGateAt(r, q.x, q.y); G.FX.ring(q.x * TILE + 16, q.y * TILE + 16, 6, 80, 'rgba(255,220,150,1)', 0.5, 4); }
    }
    if (d.side === 'L' || d.side === 'R') {
      this.hold(d.side === 'L' ? 'left' : 'right');
      if (gates.length && gates[0].type === TT.CRYSTAL && g.save.ab.dash) this.press('dash');
      if (this.exitT > 6) this.startGlide({ x: d.side === 'L' ? -40 : gen.W * TILE + 30, y: ((d.idx + 1) * G.CH - 2) * TILE - 44 });
    } else if (d.side === 'U') {
      const ox = d.idx * G.CW + 10, tx = (ox + 1.5) * TILE;
      if (Math.abs(tx - cx) > 6) this.hold(tx > cx ? 'right' : 'left');
      if (p.onGround && Math.abs(tx - cx) < 20) this.hold('jump');
      else if (!p.onGround && p.vy < 0) this.hold('jump');
      else if (!p.onGround && p.vy > -20 && p.canDJ && g.save.ab.djump) this.press('jump');
      if (this.exitT > 5) this.startGlide({ x: tx - 8, y: -90 });
    } else {
      const ox = d.idx * G.CW + 10, tx = (ox + 1.5) * TILE;
      if (gates.length && gates[0].type === TT.CRACK && g.save.ab.slam) {
        if (Math.abs(tx - cx) > 8) this.hold(tx > cx ? 'right' : 'left');
        if (p.onGround && Math.abs(tx - cx) < 24) this.hold('jump'); else if (!p.onGround && p.vy > -100) { this.hold('down'); this.press('dash'); }
      } else this.walkTo(tx);
      if (this.exitT > 6) this.startGlide({ x: tx - 8, y: gen.H * TILE + 50 });
    }
  },

  // ---------- planeo de eco (desatasco) ----------
  glideToNearest(nav) {
    const p = g.player, c = p.center(); let best = null, bd = 1e9;
    for (const n of nav.nodes.values()) { const d = Math.hypot(n.x * TILE + 16 - c.x, n.y * TILE - 20 - c.y); if (d < bd) { bd = d; best = n; } }
    this.airT = 0; if (best) this.startGlide(this.nodePos(best));
  },
  startGlide(to) {
    const p = g.player, d = Math.hypot(to.x - p.x, to.y - p.y);
    const ring = g.save.ab.hook ? g.room.gen.rings.slice().sort((a, b) => G.dist(a.x, a.y, (p.x + to.x) / 2, (p.y + to.y) / 2) - G.dist(b.x, b.y, (p.x + to.x) / 2, (p.y + to.y) / 2))[0] : null;
    this.glide = { x0: p.x, y0: p.y, x1: to.x, y1: to.y, t: 0, dur: Math.max(0.35, d / 380), arc: 30 + d * 0.18, ring: ring && G.dist(ring.x, ring.y, p.x, p.y) < 400 ? ring : null, room: g.room.id };
    g.autoGlide = true; this.stats.glides++; p.hook = null; p.hang = null; p.slam = false; p.dashT = 0;
    G.Audio.sfx(this.glide.ring ? 'hook' : 'dash'); this.plan = null; this.exitT = 0;
  },
  doGlide(dt) {
    const gl = this.glide, p = g.player;
    if (g.room.id !== gl.room) { this.glide = null; g.autoGlide = false; return; }
    gl.t += dt; const k = Math.min(1, gl.t / gl.dur), e = k * k * (3 - 2 * k);
    p.x = G.lerp(gl.x0, gl.x1, e); p.y = G.lerp(gl.y0, gl.y1, e) - Math.sin(Math.PI * k) * gl.arc;
    p.vx = 0; p.vy = 0; p.face = gl.x1 >= gl.x0 ? 1 : -1;
    if (Math.random() < 0.6) G.FX.add({ x: p.x + 8, y: p.y + 20, vx: 0, vy: 0, life: 0.35, max: 0.35, col: 'rgba(255,110,150,0.7)', size: 3, g: 0, drag: 1, glow: 'rgba(255,61,110,1)' });
    if (k >= 1) { this.glide = null; g.autoGlide = false; p.vy = 0; p.lastSafe = { x: p.x, y: p.y }; }
  },

  // ---------- capa visual ----------
  draw(ctx) {
    const VW = G.VW, VH = G.VH, gl = this.glide;
    if (g.room && g.state === 'play') {
      if (gl && gl.ring) { const p = g.player; ctx.strokeStyle = 'rgba(255,110,150,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo((p.x + 8 - g.cam.x) * G.ZOOM, (p.y + 12 - g.cam.y) * G.ZOOM); ctx.lineTo((gl.ring.x - g.cam.x) * G.ZOOM, (gl.ring.y - g.cam.y) * G.ZOOM); ctx.stroke(); }
      if (this.beam && this.beam.t > 0) { const b = this.beam; b.t -= 1 / 60; ctx.globalAlpha = Math.max(0, b.t / 0.3); ctx.strokeStyle = '#ffd0dc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo((b.x0 - g.cam.x) * G.ZOOM, (b.y0 - g.cam.y) * G.ZOOM); ctx.lineTo((b.x1 - g.cam.x) * G.ZOOM, (b.y1 - g.cam.y) * G.ZOOM); ctx.stroke(); ctx.globalAlpha = 1; }
    }
    if (g.state === 'menu' || g.state === 'map') { this.rects = []; return; } // no tapar menús ni mapa
    const w = Math.min(272, VW - 16), h = 58, x = VW - w - 8, y = 44;
    ctx.fillStyle = 'rgba(10,6,14,0.8)'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = 'rgba(255,211,107,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = this.manual ? '#ffc07a' : '#ffd36b'; ctx.font = 'bold 10px ' + G.FONT; ctx.fillText(this.manual ? '● MODO PRUEBA · juegas tú' : '● MODO PRUEBA · juega solo', x + 8, y + 13);
    ctx.fillStyle = '#e8e0f0'; ctx.font = '10px ' + G.FONT;
    const s = g.save, sub = g.state === 'intro' ? 'Prólogo' : g.state === 'ending' || g.state === 'credits' ? 'Final' : this.goalLabel() + ' · Recuerdos ' + Object.keys(s ? s.echoes : {}).length + '/20';
    let txt = sub; while (txt.length > 4 && ctx.measureText(txt).width > w - 16) txt = txt.slice(0, -2) + '…';
    ctx.fillText(txt, x + 8, y + 26);
    const ids = [['rew', '◀◀'], ['list', 'LISTA'], ['mode', this.manual ? 'AUTO' : 'JUGAR'], ['speed', '×' + this.speed], ['exit', 'SALIR']];
    const gap = 4, bw = (w - 12 - gap * (ids.length - 1)) / ids.length, by = y + 32;
    this.rects = ids.map(([id, label], i) => ({ id, label, x: x + 6 + i * (bw + gap), y: by, w: bw, h: 21 }));
    ctx.textAlign = 'center'; ctx.font = 'bold 10px ' + G.FONT;
    for (const r of this.rects) {
      const off = (r.id === 'speed' && this.manual) || ((r.id === 'rew' || r.id === 'list') && !this.snaps.length);
      ctx.fillStyle = r.id === 'exit' ? 'rgba(160,40,60,0.85)' : r.id === 'mode' ? (this.manual ? 'rgba(255,211,107,0.35)' : 'rgba(80,200,170,0.45)') : 'rgba(255,211,107,0.18)';
      ctx.globalAlpha = off ? 0.35 : 1; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      ctx.fillStyle = '#fff'; ctx.fillText(r.label, r.x + r.w / 2, r.y + 14); ctx.globalAlpha = 1;
    }
  }
};

// ---------- enganches con el juego ----------
const iu = I.update;
I.update = function () { iu.call(this); if (A.on && !A.manual && !A.menuOpen) for (const a in this.cur) this.cur[a] = !!A.v[a]; };
const gu = g.update;
g.update = function (dt) { if (A.on) A.tick(dt); gu.call(this, dt); };
const gr = g.render;
g.render = function (ctx) { gr.call(this, ctx); if (A.on) { ctx.setTransform(G.S, 0, 0, G.S, 0, 0); A.draw(ctx); } };
const bp = G.backPressed;
G.backPressed = function () { if (A.on && A.menuOpen) { A.closeList(); return true; } if (A.on && !A.manual) { A.stop(); return true; } return bp(); };
const tt = g.toTitle;
g.toTitle = function () { if (A.on) { A.on = false; A.manual = false; A.menuOpen = false; g.auto = false; g.autoGlide = false; A.v = {}; } return tt.call(this); };
})();
