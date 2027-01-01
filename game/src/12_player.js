// ECO DE SAL — física compartida y jugadora (Iru)
(function () {
'use strict';
const G = globalThis.G, TT = G.TT, TILE = G.TILE, I = G.Input;

// ---------- física ----------
const Phys = G.Phys = {
  tile(room, tx, ty) { const g = room.gen; if (tx < 0 || ty < 0 || tx >= g.W || ty >= g.H) return -1; return g.t[ty * g.W + tx]; },
  solid(room, tx, ty, who) {
    const v = this.tile(room, tx, ty);
    if (v === -1) return !!(who && who.contain);
    return G.isSolidType(v);
  },
  oneway(room, tx, ty) { const v = this.tile(room, tx, ty); return v === TT.PLAT || (v === TT.SILENT && G.game && G.game.echoT > 0); },
  move(e, room, dt) {
    const r = { hitX: 0, hitY: 0, ground: false, ceil: false };
    // X
    e.x += e.vx * dt;
    const y0 = Math.floor(e.y / TILE), y1 = Math.floor((e.y + e.h - 0.01) / TILE);
    if (e.vx > 0) { const tx = Math.floor((e.x + e.w - 0.01) / TILE); for (let y = y0; y <= y1; y++) if (this.solid(room, tx, y, e)) { e.x = tx * TILE - e.w; r.hitX = 1; e.vx = 0; break; } }
    else if (e.vx < 0) { const tx = Math.floor(e.x / TILE); for (let y = y0; y <= y1; y++) if (this.solid(room, tx, y, e)) { e.x = (tx + 1) * TILE; r.hitX = -1; e.vx = 0; break; } }
    // Y
    const prevBottom = e.y + e.h;
    e.y += e.vy * dt;
    const x0 = Math.floor(e.x / TILE), x1 = Math.floor((e.x + e.w - 0.01) / TILE);
    if (e.vy > 0) {
      const ty = Math.floor((e.y + e.h - 0.01) / TILE);
      for (let x = x0; x <= x1; x++) {
        if (this.solid(room, x, ty, e) || (!e.drop && this.oneway(room, x, ty) && prevBottom <= ty * TILE + 0.5)) {
          e.y = ty * TILE - e.h; r.hitY = 1; r.ground = true; e.vy = 0; break;
        }
      }
    } else if (e.vy < 0) {
      const ty = Math.floor(e.y / TILE);
      for (let x = x0; x <= x1; x++) if (this.solid(room, x, ty, e)) { e.y = (ty + 1) * TILE; r.hitY = -1; r.ceil = true; e.vy = 0; break; }
    }
    if (!r.ground && e.vy >= 0) { // sonda de suelo
      const ty = Math.floor((e.y + e.h + 1) / TILE);
      if (Math.abs((e.y + e.h) - ty * TILE) < 1.5) for (let x = x0; x <= x1; x++) if (this.solid(room, x, ty, e) || (!e.drop && this.oneway(room, x, ty))) { r.ground = true; break; }
    }
    return r;
  },
  // ¿hay suelo delante? (para IA)
  groundAhead(e, room, dir) {
    const tx = Math.floor((dir > 0 ? e.x + e.w + 2 : e.x - 2) / TILE), ty = Math.floor((e.y + e.h + 4) / TILE);
    const v = this.tile(room, tx, ty);
    return (G.isSolidType(v) || v === TT.PLAT) && !this.solid(room, tx, Math.floor((e.y + e.h - 8) / TILE));
  },
  // casillas seguidas por las que un enemigo puede andar desde (tx, ty = fila de los pies); pocas = hueco o repisa sin salida
  span(room, tx, ty, max) {
    const ok = x => { const v = this.tile(room, x, ty + 1), a = this.tile(room, x, ty); return (G.isSolidType(v) || v === TT.PLAT) && a !== -1 && a !== TT.SPIKE && !G.isSolidType(a) && !this.solid(room, x, ty - 1); };
    if (!ok(tx)) return 0;
    let n = 1; for (let x = tx - 1; n < max && ok(x); x--) n++; for (let x = tx + 1; n < max && ok(x); x++) n++;
    return n;
  },
  touchesType(e, room, type) {
    const x0 = Math.floor((e.x + 2) / TILE), x1 = Math.floor((e.x + e.w - 2) / TILE), y0 = Math.floor((e.y + 2) / TILE), y1 = Math.floor((e.y + e.h - 1) / TILE);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (this.tile(room, x, y) === type) return { x, y };
    return null;
  }
};

// ---------- jugadora ----------
const C = { run: 205, accG: 2600, accA: 1700, grav: 1750, maxFall: 720, jumpV: 645, djV: 590, dashV: 560, dashT: 0.17, dashCD: 0.42, coyote: 0.1, buffer: 0.13 };
G.PCONST = C;

class Player {
  constructor(save) {
    this.w = 16; this.h = 40; this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.face = 1;
    this.onGround = false; this.coyote = 0; this.jumpBuf = 0; this.cutT = 0; this.canDJ = true; this.airDash = true;
    this.dashT = 0; this.dashCD = 0; this.atkT = 0; this.atkCombo = 0; this.atkChain = 0; this.atkDir = 'f'; this.hitSet = new Set();
    this.parryT = 0; this.parryCD = 0; this.iT = 0; this.hurtT = 0; this.healT = 0; this.echoHold = 0; this.echoCD = 0;
    this.slam = false; this.hook = null; this.hang = null; this.anim = 0; this.land = 0; this.dead = false; this.drop = 0;
    this.lastSafe = null; this.res = 0; this.spikeCD = 0; this.atkBuf = 0;
    this.stam = 100; this.guarding = false; this.guardLock = 0; this.guardI = 0; this.stamRest = 0; this.counterT = 0; this.counterSwing = false;
    this.scarf = Array.from({ length: 7 }, () => ({ x: 0, y: 0 }));
    this.cape = Array.from({ length: 5 }, () => ({ x: 0, y: 0 }));
    this.hp = save.maxHp;
  }
  get S() { return G.game.save; }
  has(a) { return !!this.S.ab[a]; }
  center() { return { x: this.x + this.w / 2, y: this.y + this.h / 2 }; }
  place(x, y) { this.x = x; this.y = y; for (const p of this.scarf) { p.x = x; p.y = y; } for (const p of this.cape) { p.x = x; p.y = y; } }
  dmg() { const base = 10 * Math.pow(1.3, this.S.up.dmg || 0); return Math.round(base); }
  gainRes(v) { this.res = Math.min(100, this.res + v * (1 + 0.35 * (this.S.bowls || 0))); }

  // badajo elegido en la campana (el de bronce si no hay otro o ya no se tiene)
  clap() { const s = G.game.save, c = s && s.clap && G.CLAPPERS[s.clap]; return c && G.hasClapper(s.clap) ? c : G.CLAPPERS.bronce; }
  // escudo mantenido: solo para golpes de frente; gasta aguante
  guardHit(sx, opts) {
    const c = this.center(), dir = Math.sign(sx - c.x);
    if (!this.guarding || opts.unblockable || opts.zone || (Math.abs(sx - c.x) > 8 && dir !== this.face)) return false;
    this.stam -= opts.parryable === false ? 45 : 30; this.stamRest = 0.7; this.guardI = 0.35; this.vx = -this.face * 170;
    const x = c.x + this.face * 16;
    if (this.stam <= 0) { this.stam = 0; this.guarding = false; this.guardLock = 1.3; G.Audio.sfx('break'); G.FX.shake = 7; G.FX.burst(x, c.y, 18, '#ffe9a0', 260); G.FX.text(c.x, c.y - 30, '¡GUARDIA ROTA!', '#ff9a8a'); }
    else { G.Audio.sfx('block'); G.FX.shake = 2; G.FX.burst(x, c.y, 7, '#fff2b0', 170, { g: 0 }); }
    if (opts.src && opts.src.shove) opts.src.shove(this.face, 0.35);
    return true;
  }
  hurt(d, sx, opts) {
    opts = opts || {};
    if (this.dead) return false;
    if (G.game.auto && !G.Auto.manual) d = Math.min(d, this.hp - 1); // modo prueba: nunca muere
    if (this.parryT > 0 && opts.parryable !== false) { this.parrySuccess(opts.src); return 'parry'; }
    if (this.iT > 0 || (this.guardI > 0 && !opts.unblockable) || (this.dashT > 0 && !opts.unblockable && this.dashT > C.dashT - 0.1)) return false;
    if (this.guardHit(sx, opts)) return 'block';
    this.hp -= d; this.iT = 1.1; this.hurtT = 0.3; this.slam = false; this.hook = null; this.hang = null; this.healT = 0;
    this.vx = (this.x + this.w / 2 < sx ? -1 : 1) * 240; this.vy = -330;
    G.FX.shake = 8; G.FX.hitstop = 0.08; G.FX.flash = 0.4; G.FX.flashCol = '#ff3050';
    G.Audio.sfx('hurt');
    G.FX.burst(this.x + 8, this.y + 20, 14, '#ff6080', 220);
    if (this.hp <= 0) { this.hp = 0; this.dead = true; G.game.onDeath(); }
    return true;
  }
  parrySuccess(src) {
    this.parryT = 0; this.parryCD = 0; this.iT = Math.max(this.iT, 0.35);
    this.gainRes(25); G.Audio.sfx('parry'); G.FX.hitstop = 0.12; G.FX.shake = 5;
    const c = this.center();
    G.FX.ring(c.x + this.face * 14, c.y, 6, 60, 'rgba(255,240,180,1)', 0.35, 4);
    G.FX.burst(c.x + this.face * 14, c.y, 16, '#fff2b0', 300, { glow: 'rgba(255,230,140,1)', g: 0 });
    G.FX.text(c.x, c.y - 30, '¡PARADA!', '#ffe9a0');
    G.game.stats.parries = (G.game.stats.parries || 0) + 1;
    if (src && src.onParried) src.onParried(this);
    // onda: empuja y aturde a los que estén cerca · contragolpe: el siguiente golpe hace el triple
    G.FX.ring(c.x, c.y, 10, 130, 'rgba(255,220,130,1)', 0.45, 3);
    for (const e of G.game.enemies) if (e.alive && G.dist(c.x, c.y, e.x + e.w / 2, e.y + e.h / 2) < 130) e.shove(Math.sign(e.x + e.w / 2 - c.x) || this.face, 1);
    this.counterT = 1.6; this.stam = 100; this.guardLock = 0;
  }
  update(dt, room) {
    const g = G.game;
    if (g.autoGlide) { this.anim += dt; this.ropes(dt); return; } // planeo del modo prueba
    this.anim += dt;
    if (this.iT > 0) this.iT -= dt; if (this.hurtT > 0) this.hurtT -= dt;
    if (this.dashCD > 0) this.dashCD -= dt; if (this.parryCD > 0) this.parryCD -= dt; if (this.echoCD > 0) this.echoCD -= dt;
    if (this.parryT > 0) this.parryT -= dt; if (this.spikeCD > 0) this.spikeCD -= dt; if (this.drop > 0) this.drop -= dt;
    if (this.guardLock > 0) this.guardLock -= dt; if (this.guardI > 0) this.guardI -= dt; if (this.counterT > 0) this.counterT -= dt;
    if (this.stamRest > 0) this.stamRest -= dt; else if (!this.guarding) this.stam = Math.min(100, this.stam + 45 * dt);
    this.atkBuf = I.pressed('attack') ? 0.14 : Math.max(0, this.atkBuf - dt);
    this.jumpBuf = I.pressed('jump') ? C.buffer : Math.max(0, this.jumpBuf - dt);
    const locked = this.hurtT > 0.15 || g.cutscene;
    const mx = locked ? 0 : (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0);
    const up = !locked && I.down('up'), down = !locked && I.down('down');

    // ----- gancho -----
    if (this.hook) {
      const h = this.hook, c = this.center(), dx = h.x - c.x, dy = h.y + 16 - c.y, d = Math.hypot(dx, dy);
      if (d < 14 || h.t > 0.6) { this.hook = null; this.hang = h; this.vx = 0; this.vy = 0; this.canDJ = true; this.airDash = true; }
      else { h.t += dt; this.vx = dx / d * 720; this.vy = dy / d * 720; }
    }
    if (this.hang) {
      this.x = this.hang.x - this.w / 2; this.y = this.hang.y + 4; this.vx = this.vy = 0;
      if (this.jumpBuf > 0 && !locked) { this.hang = null; this.jumpBuf = 0; this.vy = -C.jumpV * 0.95; this.vx = mx * C.run; G.Audio.sfx('jump'); }
      else if (down || (I.pressed('dash'))) { this.hang = null; this.vy = 50; }
      if (this.hang && I.pressed('hook') && this.tryHook(room, this.hang.r)) this.hang = null; // .r = la anilla: excluirla para pasar a la siguiente
      if (this.hang) { this.ropes(dt); return; }
    }
    if (!locked && I.pressed('hook') && this.has('hook') && !this.hook) this.tryHook(room, null);

    // ----- parada -----
    if (!locked && I.pressed('parry') && this.parryCD <= 0) {
      this.parryT = 0.2 + (this.S.up.parry ? 0.08 : 0); this.parryCD = 0.5; G.Audio.sfx('block');
    }
    this.guarding = !locked && I.down('parry') && this.guardLock <= 0 && this.stam > 0 && this.atkT <= 0 && this.dashT <= 0 && !this.slam && !this.hook;
    if (this.guarding && this.parryT <= 0) { this.stam -= 14 * dt; this.stamRest = 0.4; if (this.stam <= 0) { this.stam = 0; this.guarding = false; this.guardLock = 0.8; } }
    // ----- eco / canto -----
    if (!locked && I.down('echo')) {
      this.echoHold += dt;
      if (this.echoHold > 0.5 && this.res >= 66 && !this.cantoDone) { this.cantoDone = true; this.res -= 66; g.canto(this); }
    } else {
      if (this.echoHold > 0 && this.echoHold <= 0.5 && this.echoCD <= 0 && !this.cantoDone) { g.echo(this); this.echoCD = 0.7; }
      this.echoHold = 0; this.cantoDone = false;
    }
    // ----- curar -----
    if (!locked && I.down('heal') && this.onGround && this.res >= 33 && this.hp < this.S.maxHp && this.dashT <= 0) {
      this.healT += dt; this.vx *= 0.8;
      if (Math.random() < 0.4) G.FX.add({ x: this.x + Math.random() * 16, y: this.y + 40, vx: 0, vy: -60, life: 0.6, max: 0.6, col: '#9fffe0', size: 2, g: 0, glow: 'rgba(120,255,220,1)', drag: 1 });
      if (this.healT >= (this.S.up.heal ? 0.45 : 0.75)) { this.healT = 0; this.res -= 33; this.hp++; G.Audio.sfx('heal'); G.FX.ring(this.x + 8, this.y + 20, 5, 40, 'rgba(140,255,220,1)', 0.5); G.FX.text(this.x + 8, this.y - 10, '+1', '#9fffe0'); }
      this.ropes(dt); this.physics(dt, room, 0, false, false); return;
    } else this.healT = 0;

    // ----- dash / golpe de campana -----
    if (!locked && I.pressed('dash')) {
      if (!this.onGround && down && this.has('slam') && !this.slam) { this.slam = true; this.dashT = 0; this.vy = 200; this.vx = 0; G.Audio.sfx('dash'); }
      else if (this.has('dash') && this.dashCD <= 0 && (this.onGround || this.airDash) && !this.slam) {
        this.dashT = C.dashT; this.dashCD = C.dashCD; if (!this.onGround) this.airDash = false;
        if (mx) this.face = mx; G.Audio.sfx('dash'); this.hitSet.clear();
      }
    }
    // ----- ataque -----
    if (this.atkT > 0) this.atkT -= dt;
    if (this.atkChain > 0) this.atkChain -= dt;
    if (!locked && this.atkBuf > 0 && this.atkT <= 0.06 && this.dashT <= 0) { // atkBuf: pulsar un poco antes también cuenta
      const cl = this.clap(); this.atkBuf = 0; this.guarding = false;
      this.atkDir = up ? 'u' : (down && !this.onGround ? 'd' : 'f');
      this.atkCombo = (this.atkChain > 0 && this.atkDir === 'f') ? (this.atkCombo + 1) % 3 : 0;
      this.atkDur = this.atkT = (this.atkCombo === 2 ? 0.34 : 0.26) * cl.spd; this.atkChain = this.atkT + 0.19; this.hitSet.clear(); this.counterSwing = false; G.Audio.sfx('swing');
      if (cl.wave) { const c = this.center(), v = this.atkDir === 'f' ? [this.face, 0] : [0, this.atkDir === 'u' ? -1 : 1]; g.shot({ owner: 'player', kind: 'song', x: c.x + v[0] * 24, y: c.y - 4 + v[1] * 24, vx: v[0] * 430, vy: v[1] * 430, r: 11, dmg: Math.max(1, Math.round(this.dmg() * cl.wave)), life: 0.45 }); }
      if (this.onGround && this.atkDir === 'f') this.vx = this.face * (this.atkCombo === 2 ? 220 : 90);
    }
    if (this.atkT > 0) this.attackHits(room);

    if (this.dashT > 0) {
      this.dashT -= dt; this.vx = this.face * C.dashV; this.vy = 0;
      if (Math.random() < 0.7) G.FX.add({ x: this.x + 8, y: this.y + 10 + Math.random() * 28, vx: -this.face * 40, vy: 0, life: 0.25, max: 0.25, col: 'rgba(160,255,240,0.6)', size: 3, g: 0, drag: 0.9 });
      this.dashHits(room);
      if (this.dashT <= 0) this.vx = this.face * C.run * 0.8;
    }
    this.physics(dt, room, mx, up, down);
    this.ropes(dt);
  }
  tryHook(room, exclude) {
    const c = this.center(); let best = null, bd = 230;
    for (const r of room.gen.rings) {
      if (r === exclude) continue;
      const d = G.dist(c.x, c.y, r.x, r.y);
      if (d < bd && r.y < c.y + 40 && (Math.sign(r.x - c.x) === this.face || Math.abs(r.x - c.x) < 60 || r.y < c.y - 40)) { bd = d; best = r; }
    }
    if (!best) return false;
    this.hook = { x: best.x, y: best.y, t: 0, r: best }; this.slam = false; this.dashT = 0; this.face = best.x > c.x ? 1 : -1;
    G.Audio.sfx('hook'); return true;
  }
  physics(dt, room, mx, up, down) {
    const g = G.game;
    if (this.slam) {
      this.vy = 950; this.vx = 0;
    } else if (this.dashT <= 0 && !this.hook) {
      const target = mx * C.run * (this.guarding ? 0.4 : 1);
      const acc = this.onGround ? C.accG : C.accA;
      if (this.atkT > 0 && this.onGround) this.vx = G.approach(this.vx, 0, 1400 * dt);
      else this.vx = G.approach(this.vx, target, acc * dt);
      if (mx && this.atkT <= 0) this.face = mx;
      // salto
      if (this.jumpBuf > 0 && !g.cutscene) {
        if (this.onGround && down && this.standingOnPlatform(room)) { this.drop = 0.25; this.jumpBuf = 0; }
        else if (this.onGround || this.coyote > 0) {
          this.vy = -C.jumpV; this.onGround = false; this.coyote = 0; this.jumpBuf = 0; G.Audio.sfx('jump');
          G.FX.burst(this.x + 8, this.y + this.h, 6, 'rgba(255,255,255,0.5)', 80, { g: 0, life: 0.3 });
        } else if (this.canDJ && this.has('djump')) {
          this.vy = -C.djV; this.canDJ = false; this.jumpBuf = 0; G.Audio.sfx('djump');
          G.FX.ring(this.x + 8, this.y + this.h, 4, 26, 'rgba(120,255,230,1)', 0.35, 2);
        }
      }
      // soltar pronto = salto bajo. En el joystick se espera un instante: bajar el pulgar puede ser el inicio del doble salto
      if (I.pressed('jump')) this.cutT = 0;
      else if (I.released('jump')) this.cutT = G.Touch.stick && this.canDJ && this.has('djump') ? 0.12 : dt;
      if (this.cutT > 0 && (this.cutT -= dt) <= 0 && this.vy < -200) this.vy *= 0.45;
      const grav = (this.vy > 0 ? 1.15 : 1) * C.grav * (this.atkT > 0 && this.atkDir !== 'd' && this.vy > 0 ? 0.6 : 1);
      this.vy = Math.min(C.maxFall, this.vy + grav * dt);
      if (g.wind && !this.onGround) this.vx += g.wind * dt;
      else if (g.wind) this.vx += g.wind * 0.35 * dt;
    }
    this.drop = this.drop > 0 ? this.drop : 0;
    const wasG = this.onGround;
    const r = Phys.move(this, room, dt);
    this.onGround = r.ground;
    if (this.onGround) {
      this.coyote = C.coyote; this.canDJ = true; this.airDash = true;
      if (!wasG) { this.land = 0.12; if (this.slam) this.slamLand(room); else G.Audio.sfx('land'); }
      if (!this.slam) this.recordSafe(room);
      this.slam = false;
    } else if (this.coyote > 0) this.coyote -= dt;
    if (this.land > 0) this.land -= dt;
    // peligros
    if (this.spikeCD <= 0 && Phys.touchesType(this, room, TT.SPIKE)) {
      this.spikeCD = 0.6;
      const hit = this.hurt(1, this.x + 8, { parryable: false, unblockable: true });
      if (!this.dead && hit !== false && this.lastSafe) { G.game.respawnSafe(); }
    }
  }
  standingOnPlatform(room) {
    const ty = Math.floor((this.y + this.h + 2) / TILE);
    const a = Phys.tile(room, Math.floor(this.x / TILE), ty), b = Phys.tile(room, Math.floor((this.x + this.w) / TILE), ty);
    return (a === TT.PLAT || a === TT.SILENT || a === -2) && (b === TT.PLAT || b === TT.SILENT || G.isSolidType(b) === false);
  }
  recordSafe(room) {
    const ty = Math.floor((this.y + this.h + 2) / TILE);
    const xs = [Math.floor((this.x - 10) / TILE), Math.floor((this.x + this.w + 10) / TILE)];
    for (const x of xs) { const v = Phys.tile(room, x, ty); if (v === TT.SPIKE || v === -1 || v === 0) return; }
    if (Phys.touchesType(this, room, TT.SPIKE)) return;
    this.lastSafe = { x: this.x, y: this.y };
  }
  slamLand(room) {
    G.Audio.sfx('slam'); G.FX.shake = 10;
    const c = this.center();
    G.FX.ring(c.x, this.y + this.h, 6, 90, 'rgba(255,220,150,1)', 0.4, 5);
    G.FX.burst(c.x, this.y + this.h, 20, '#ffe0a0', 260, { dir: -Math.PI / 2, spread: 2.6 });
    // romper suelos agrietados
    const ty = Math.floor((this.y + this.h + 4) / TILE);
    for (let dx = -1; dx <= 1; dx++) {
      const tx = Math.floor((c.x + dx * 16) / TILE);
      if (Phys.tile(room, tx, ty) === TT.CRACK) { G.game.openGateAt(room, tx, ty); break; }
    }
    G.game.areaDamage(c.x, this.y + this.h - 10, 80, Math.round(this.dmg() * 1.5), this);
  }
  reach() { const s = G.game.save; return Math.min(G.REACH_MAX, (s && s.reach) || 0); } // eslabones de alcance recogidos
  attackBox() {
    const c = this.center(), r = this.reach();
    if (this.atkDir === 'u') return { x: c.x - 30 - r * 4, y: this.y - 54 - r * 12, w: 60 + r * 8, h: 60 + r * 12 };
    if (this.atkDir === 'd') return { x: c.x - 25 - r * 3, y: this.y + this.h - 6, w: 50 + r * 6, h: 50 + r * 10 };
    const w = (this.atkCombo === 2 ? 76 : 66) + r * 16;
    return { x: this.face > 0 ? c.x : c.x - w, y: this.y - 4, w, h: 46 };
  }
  attackHits(room) {
    const cl = this.clap(), el = (G.atkDur(this) - this.atkT) / cl.spd;
    if (el < 0.04 || el > 0.17) return;
    const box = this.attackBox(), g = G.game;
    const base = this.dmg() * cl.dmg * (this.atkCombo === 2 ? 1.6 : 1); let d = Math.round(base);
    for (const e of g.hittables()) {
      if (this.hitSet.has(e) || !e.alive) continue;
      const hb = e.hurtbox(); if (!hb || !G.overlap(box, hb)) continue;
      this.hitSet.add(e); const boost = this.counterT > 0 || this.counterSwing; d = Math.round(base * (boost ? 3 : 1));
      const res = e.takeHit(d, this.atkDir === 'f' ? this.face : 0, this);
      if (res !== false) {
        if (boost) { if (!this.counterSwing) { G.FX.text(hb.x + hb.w / 2, hb.y - 20, '¡CONTRAGOLPE!', '#ffd36b'); G.FX.ring(hb.x + hb.w / 2, hb.y + hb.h / 2, 6, 70, 'rgba(255,211,107,1)', 0.35, 5); G.FX.shake = 7; G.Audio.sfx('slam'); } this.counterSwing = true; this.counterT = 0; }
        this.gainRes(6 * cl.spd); G.FX.hitstop = Math.max(G.FX.hitstop, 0.05);
        if (this.atkDir === 'd') { this.vy = -520; this.canDJ = true; this.airDash = true; }
        else if (this.atkDir === 'f') this.vx -= this.face * 60;
      }
    }
    // proyectiles reflejables por golpe
    for (const s of g.shots) if (s.owner === 'enemy' && s.reflect && G.overlap(box, { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 })) { s.owner = 'player'; s.vx = -s.vx * 1.4; s.vy = -Math.abs(s.vy) * 0.5; s.dmg = Math.round(base * 2); G.Audio.sfx('parry'); }
    // pogo sobre pinchos
    if (this.atkDir === 'd') {
      const tx = Math.floor((box.x + box.w / 2) / TILE), ty = Math.floor((box.y + box.h - 8) / TILE);
      if (Phys.tile(room, tx, ty) === TT.SPIKE && this.vy > 0) { this.vy = -480; this.canDJ = true; this.airDash = true; G.Audio.sfx('block'); }
    }
  }
  dashHits(room) {
    // romper cristales de sal ámbar
    const tx = Math.floor((this.face > 0 ? this.x + this.w + 6 : this.x - 6) / TILE);
    for (const ty of [Math.floor((this.y + 6) / TILE), Math.floor((this.y + this.h - 6) / TILE)])
      if (Phys.tile(room, tx, ty) === TT.CRYSTAL) { G.game.openGateAt(room, tx, ty); }
  }
  // La capa y la bufanda viajan con Iru al cambiar de sala o de sitio (si no, se estiraban de una punta a otra)
  ropesFollow() {
    const c = this.center(), dx = c.x - this.face * 2 - this.scarf[0].x, dy = this.y + 10 - this.scarf[0].y;
    if (Math.hypot(dx, dy) > 40) for (const q of [...this.scarf, ...this.cape]) { q.x += dx; q.y += dy; }
  }
  ropes(dt) {
    this.ropesFollow();
    const link = (p, q, max) => { const x = p.x - q.x, y = p.y - q.y, d = Math.hypot(x, y); if (d > max) { p.x = q.x + x / d * max; p.y = q.y + y / d * max; } }; // la tela no es de goma
    const c = this.center(), f = this.face, t = this.anim;
    const wind = (G.game.wind || 0) * 0.02;
    const anchor = { x: c.x - f * 2, y: this.y + 10 };
    const pts = this.scarf;
    pts[0].x = anchor.x; pts[0].y = anchor.y;
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i], q = pts[i - 1];
      const tx = q.x - f * 5 + wind * 4 - this.vx * 0.012, ty = q.y + 1.5 + Math.sin(t * 9 + i) * 1.2;
      p.x += (tx - p.x) * Math.min(1, dt * 22); p.y += (ty - p.y) * Math.min(1, dt * 22); link(p, q, 11);
    }
    const cp = this.cape;
    cp[0].x = c.x - f * 3; cp[0].y = this.y + 12;
    for (let i = 1; i < cp.length; i++) {
      const p = cp[i], q = cp[i - 1];
      const tx = q.x - f * (1.5 + Math.abs(this.vx) * 0.012) + wind * 3, ty = q.y + 6 - Math.min(4, Math.abs(this.vx) * 0.012) + (this.vy < 0 ? 1.5 : 0);
      p.x += (tx - p.x) * Math.min(1, dt * 16); p.y += (ty - p.y) * Math.min(1, dt * 16); link(p, q, 12);
    }
  }
  draw(ctx) {
    if (this.dead) return;
    if (this.iT > 0 && Math.floor(this.iT * 20) % 2 === 0 && this.hurtT <= 0) ctx.globalAlpha = 0.45;
    G.drawIru(ctx, this);
    ctx.globalAlpha = 1;
    if (this.hook) { const c = this.center(); ctx.strokeStyle = 'rgba(140,255,240,0.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(c.x, c.y - 6); ctx.lineTo(this.hook.x, this.hook.y); ctx.stroke(); }
    if (this.parryT > 0) { const c = this.center(); G.glow(ctx, c.x + this.face * 12, c.y, 34, 'rgba(255,240,170,1)', 0.7); }
    G.drawGuard(ctx, this);
  }
}
G.Player = Player;

G.atkDur = p => p.atkDur || (p.atkCombo === 2 ? 0.34 : 0.26);
// escudo de sonido delante de Iru y su aguante
G.drawGuard = function (ctx, p) {
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
  if (p.guarding) {
    const k = p.stam / 100, col = k > 0.35 ? '255,225,140' : '255,130,100', a0 = p.face > 0 ? -1.15 : Math.PI - 1.15;
    ctx.save(); ctx.lineCap = 'round';
    for (const [r, w, a] of [[24, 5, 0.85], [30, 2, 0.45], [35, 1.2, 0.25]]) { ctx.strokeStyle = 'rgba(' + col + ',' + a + ')'; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(cx, cy, r + Math.sin(p.anim * 9) * 0.8, a0, a0 + 2.3); ctx.stroke(); }
    ctx.restore(); G.glow(ctx, cx + p.face * 22, cy, 30, 'rgba(255,225,140,1)', 0.35);
  }
  if (p.stam < 99) { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(cx - 15, p.y - 13, 30, 4); ctx.fillStyle = p.guardLock > 0 ? '#ff7a6a' : '#ffe08a'; ctx.fillRect(cx - 14, p.y - 12, 28 * Math.max(0, p.stam) / 100, 2); }
};

// ---------- dibujo de Iru ----------
G.drawIru = function (ctx, p) {
  const f = p.face, cx = p.x + p.w / 2, fy = p.y + p.h, t = p.anim;
  const running = p.onGround && Math.abs(p.vx) > 30 && p.atkT <= 0, air = !p.onGround && !p.hang;
  const ph = t * 13;
  const OUT = '#1b1022';
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // capa
  ctx.fillStyle = '#c45a2c'; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - f * 1, p.y + 9); ctx.lineTo(cx + f * 5, p.y + 11);
  for (let i = p.cape.length - 1; i >= 1; i--) ctx.lineTo(p.cape[i].x - f * (i * 0.6), p.cape[i].y);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // piernas
  const hipY = fy - 16;
  const leg = (s, col) => {
    let kx, ky, ax, ay;
    if (p.slam) { kx = cx + s * 3; ky = hipY + 6; ax = cx + s * 2; ay = fy - 2; }
    else if (air) { const k = p.vy < 0 ? 1 : 0.4; kx = cx + f * (s > 0 ? 6 : -2); ky = hipY + 6 - k * 3; ax = cx + f * (s > 0 ? 2 : -6); ay = fy - 3 - k * 3; }
    else if (running) { const a = Math.sin(ph + (s > 0 ? 0 : Math.PI)); kx = cx + f * (a * 6 + 2); ky = hipY + 7 - Math.max(0, -a) * 2; ax = cx + f * (a * 9 - 1); ay = fy - Math.max(0, Math.cos(ph + (s > 0 ? 0 : Math.PI))) * 5; }
    else { const crouch = p.land > 0 ? 3 : 0; kx = cx + s * 3 + f * 2; ky = hipY + 8 + crouch * 0.3; ax = cx + s * 4; ay = fy; }
    ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(cx + s * 2, hipY); ctx.lineTo(kx, ky); ctx.lineTo(ax, ay); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.moveTo(cx + s * 2, hipY); ctx.lineTo(kx, ky); ctx.lineTo(ax, ay); ctx.stroke();
    ctx.fillStyle = OUT; ctx.fillRect(ax - 3 + f * 1, ay - 2.5, 7, 4);
  };
  leg(-1, '#3d2a4a'); leg(1, '#5a3d66');
  // torso (túnica)
  const bob = running ? Math.abs(Math.sin(ph)) * 1.5 : (p.onGround ? Math.sin(t * 2.5) * 0.6 : 0);
  const ty = p.y + 8 - bob + (p.land > 0 ? 2 : 0);
  ctx.fillStyle = '#efe0c0'; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - 6, ty + 4); ctx.lineTo(cx + 6, ty + 4); ctx.lineTo(cx + 8, hipY + 4); ctx.lineTo(cx - 8, hipY + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c45a2c'; ctx.fillRect(cx - 7, hipY - 3, 14, 3.5); // fajín
  ctx.fillStyle = '#ffd36b'; ctx.beginPath(); ctx.arc(cx + f * 4, hipY - 1.5, 1.8, 0, 7); ctx.fill(); // cascabel
  // bufanda
  ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(p.scarf[0].x, p.scarf[0].y); for (const s of p.scarf) ctx.lineTo(s.x, s.y); ctx.stroke();
  ctx.strokeStyle = '#2fc4b2'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(p.scarf[0].x, p.scarf[0].y); for (const s of p.scarf) ctx.lineTo(s.x, s.y); ctx.stroke();
  // cabeza
  const hx = cx + f * 1, hy = ty - 3;
  ctx.fillStyle = '#8a5a3c'; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(hx, hy, 7, 0, 7); ctx.fill(); ctx.stroke();
  // capucha/pelo
  ctx.fillStyle = '#2a1a36'; ctx.beginPath(); ctx.arc(hx - f * 1.5, hy - 1.5, 7.5, Math.PI * (f > 0 ? 0.75 : -0.75 + 1), Math.PI * (f > 0 ? 2.05 : 1.25 + 1), false); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx - f * 6, hy - 3); ctx.quadraticCurveTo(hx - f * 13, hy + 4, hx - f * 10, hy + 10); ctx.lineTo(hx - f * 5, hy + 3); ctx.fill();
  // venda en los ojos
  ctx.fillStyle = '#f6f1e4'; ctx.fillRect(hx - 6.5, hy - 2, 13.5, 3.6);
  const tie = hx - f * 7;
  ctx.strokeStyle = '#f6f1e4'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(tie, hy); ctx.quadraticCurveTo(tie - f * 6, hy + 2 + Math.sin(t * 8) * 2, tie - f * 10, hy + 5 + Math.sin(t * 8 + 1) * 3); ctx.stroke();
  // bastón-campana
  let ang;
  if (p.atkT > 0) {
    const tot = G.atkDur(p), k = G.clamp(1 - p.atkT / tot, 0, 1), e = G.easeOut(Math.min(1, k * 1.6));
    if (p.atkDir === 'u') ang = -Math.PI * 0.95 + e * Math.PI * 0.9 * f;
    else if (p.atkDir === 'd') ang = Math.PI / 2 + (e - 0.5) * 1.6 * f;
    else ang = f > 0 ? (-1.9 + e * 2.6) * (p.atkCombo === 1 ? -1 : 1) : (Math.PI + 1.9 - e * 2.6) * (p.atkCombo === 1 ? -1 : 1);
  } else ang = f > 0 ? -1.2 + (running ? Math.sin(ph) * 0.15 : 0) : Math.PI + 1.2 - (running ? Math.sin(ph) * 0.15 : 0);
  if (p.hang) ang = -Math.PI / 2;
  const sx = cx + f * 3, sy = ty + 8, L = 36 + p.reach() * 9;
  const ex = sx + Math.cos(ang) * L, ey = sy + Math.sin(ang) * L, bx = sx - Math.cos(ang) * 10, by = sy - Math.sin(ang) * 10;
  ctx.strokeStyle = OUT; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
  const tip = G.game.save ? p.clap() : G.CLAPPERS.bronce;
  ctx.fillStyle = tip.col; ctx.strokeStyle = OUT; ctx.lineWidth = 1.8;
  ctx.save(); ctx.translate(ex, ey); ctx.rotate(ang + Math.PI / 2); ctx.scale(tip.size, tip.size);
  ctx.beginPath(); ctx.moveTo(-6, 7); ctx.quadraticCurveTo(-6, -5, 0, -6); ctx.quadraticCurveTo(6, -5, 6, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  G.glow(ctx, ex, ey, p.counterT > 0 ? 30 : 14, 'rgba(255,210,110,1)', p.counterT > 0 ? 0.9 : 0.45);
  // mano
  ctx.fillStyle = '#8a5a3c'; ctx.beginPath(); ctx.arc(sx, sy, 2.6, 0, 7); ctx.fill();
  // estela del ataque
  if (p.atkT > 0) {
    const tot = G.atkDur(p), k = 1 - p.atkT / tot;
    if (k > 0.1 && k < 0.75) {
      ctx.strokeStyle = 'rgba(255,240,190,' + (0.8 - k) + ')'; ctx.lineWidth = (p.atkCombo === 2 ? 7 : 5) + p.reach();
      ctx.beginPath();
      if (p.atkDir === 'f') { const a0 = f > 0 ? -1.6 : Math.PI + 1.6, a1 = f > 0 ? 0.9 : Math.PI - 0.9; ctx.arc(sx, sy, L + 4, Math.min(a0, a1), Math.max(a0, a1)); }
      else if (p.atkDir === 'u') ctx.arc(sx, sy, L + 4, -Math.PI * 0.95, -Math.PI * 0.05);
      else ctx.arc(sx, sy, L + 4, Math.PI * 0.1, Math.PI * 0.9);
      ctx.stroke();
    }
  }
};
})();
