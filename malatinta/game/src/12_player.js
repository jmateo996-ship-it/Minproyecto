// MALA TINTA — física compartida y jugadora (Lía)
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
  oneway(room, tx, ty) { const v = this.tile(room, tx, ty); return v === TT.PLAT || v === TT.SILENT; },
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
  touchesType(e, room, type) {
    const x0 = Math.floor((e.x + 2) / TILE), x1 = Math.floor((e.x + e.w - 2) / TILE), y0 = Math.floor((e.y + 2) / TILE), y1 = Math.floor((e.y + e.h - 1) / TILE);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (this.tile(room, x, y) === type) return { x, y };
    return null;
  }
};

// ---------- jugadora ----------
const C = { run: 160, accG: 2600, accA: 1700, grav: 1750, maxFall: 720, jumpV: 645, djV: 590, dashV: 560, dashT: 0.17, dashCD: 0.42, coyote: 0.1, buffer: 0.13 };
G.PCONST = C;

class Player {
  constructor(save) {
    this.w = 16; this.h = 40; this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.face = 1;
    this.onGround = false; this.coyote = 0; this.jumpBuf = 0; this.canDJ = true; this.airDash = true;
    this.dashT = 0; this.dashCD = 0; this.atkT = 0; this.atkCombo = 0; this.atkChain = 0; this.atkDir = 'f'; this.hitSet = new Set();
    this.runT = 0; this.charge = 0; this.heavy = false;
    this.ink = 12; this.inkCD = 0; this.fireCD = 0; this.shotT = 0; this.aimT = 0; this.aim = 'f'; this.rollT = 0; this.rollCD = 0; this.rollDir = 1; this.drinkT = 0; this.flasks = this.flaskMax();
    this.parryT = 0; this.parryCD = 0; this.iT = 0; this.hurtT = 0; this.healT = 0; this.echoHold = 0; this.echoCD = 0;
    this.slam = false; this.hook = null; this.hang = null; this.anim = 0; this.land = 0; this.dead = false; this.drop = 0;
    this.lastSafe = null; this.res = 0; this.spikeCD = 0;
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

  hurt(d, sx, opts) {
    opts = opts || {};
    if (this.dead) return false;
    if (G.game.auto && !G.Auto.manual) d = Math.min(d, this.hp - 1); // modo prueba: nunca muere
    if (this.parryT > 0 && opts.parryable !== false) { this.parrySuccess(opts.src); return 'parry'; }
    if (this.iT > 0 || (this.dashT > 0 && !opts.unblockable && this.dashT > C.dashT - 0.1)) return false;
    if (G.game.loseStreak) G.game.loseStreak();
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
    this.gainRes(25); G.Audio.sfx('parry'); G.FX.hitstop = 0.12; G.FX.shake = 5; G.game.slowT = 0.9; // tiempo bala
    const c = this.center();
    G.FX.ring(c.x + this.face * 14, c.y, 6, 60, 'rgba(255,240,180,1)', 0.35, 4);
    G.FX.burst(c.x + this.face * 14, c.y, 16, '#fff2b0', 300, { glow: 'rgba(255,230,140,1)', g: 0 });
    G.FX.text(c.x, c.y - 30, '¡ESQUIVA PERFECTA!', '#ffe9a0');
    G.game.stats.parries = (G.game.stats.parries || 0) + 1;
    if (src && src.onParried) src.onParried(this);
  }
  update(dt, room) {
    const g = G.game;
    if (g.autoGlide) { this.anim += dt; this.ropes(dt); return; } // planeo del modo prueba
    this.anim += dt;
    if (this.iT > 0) this.iT -= dt; if (this.hurtT > 0) this.hurtT -= dt;
    if (this.dashCD > 0) this.dashCD -= dt; if (this.parryCD > 0) this.parryCD -= dt; if (this.echoCD > 0) this.echoCD -= dt;
    if (this.parryT > 0) this.parryT -= dt; if (this.spikeCD > 0) this.spikeCD -= dt; if (this.drop > 0) this.drop -= dt;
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
      if (I.pressed('hook') && this.tryHook(room, this.hang)) this.hang = null;
      if (this.hang) { this.ropes(dt); return; }
    }
    if (!locked && I.pressed('hook') && this.has('hook') && !this.hook) this.tryHook(room, null);

    // ----- rodada (esquiva): los primeros instantes son esquiva perfecta -----
    if (this.rollCD > 0) this.rollCD -= dt;
    if (!locked && I.pressed('parry') && this.rollCD <= 0 && this.onGround && this.rollT <= 0) {
      this.rollT = 0.3; this.rollCD = 0.55; this.rollDir = mx || this.face; this.face = this.rollDir;
      this.parryT = 0.14 + (this.S.up.parry ? 0.06 : 0); this.iT = Math.max(this.iT, 0.3); G.Audio.sfx('dash');
      G.FX.burst(this.x + 8, this.y + this.h, 6, 'rgba(255,255,255,0.4)', 90, { g: 0, life: 0.3 });
    }
    if (this.rollT > 0) { this.rollT -= dt; this.vx = this.rollDir * 330; this.wallLock = Math.max(this.wallLock || 0, dt * 1.5); }
    // ----- eco / canto -----
    if (!locked && I.down('echo')) {
      this.echoHold += dt;
      if (this.echoHold > 0.5 && this.res >= 66 && !this.cantoDone) { this.cantoDone = true; this.res -= 66; g.canto(this); }
    } else {
      if (this.echoHold > 0 && this.echoHold <= 0.5 && this.echoCD <= 0 && !this.cantoDone) { g.echo(this); this.echoCD = 0.7; }
      this.echoHold = 0; this.cantoDone = false;
    }
    // ----- trago: una botella cura 2 vidas; se rellenan en las farolas -----
    if (this.drinkT > 0) {
      this.drinkT -= dt; this.vx *= 0.8;
      if (this.drinkT <= 0) { this.flasks--; this.hp = Math.min(this.S.maxHp, this.hp + 2); G.Audio.sfx('heal'); G.FX.ring(this.x + 8, this.y + 20, 5, 40, 'rgba(255,61,110,1)', 0.5); G.FX.text(this.x + 8, this.y - 10, '+2 ♥', '#ff3d6e'); G.haptic && G.haptic(30); }
      this.ropes(dt); this.physics(dt, room, 0, false, false); return;
    }
    if (!locked && I.pressed('heal') && this.onGround && this.flasks > 0 && this.hp < this.S.maxHp && this.dashT <= 0) { this.drinkT = this.S.up.heal ? 0.35 : 0.55; G.Audio.sfx('ui'); }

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
    // ----- máquina de tatuar: agujas de tinta (munición que se recarga) y tatuaje cargado que marca -----
    if (this.fireCD > 0) this.fireCD -= dt; if (this.shotT > 0) this.shotT -= dt; if (this.aimT > 0) this.aimT -= dt;
    if (this.inkCD > 0) this.inkCD -= dt; else if (this.ink < this.inkMax()) this.ink = Math.min(this.inkMax(), this.ink + dt * 7);
    this.aim = down && !this.onGround ? 'd' : 'f'; // sin disparo hacia arriba
    if (!locked && I.pressed('attack') && this.fireCD <= 0 && this.dashT <= 0 && this.rollT <= 0) {
      if (this.ink >= 1) { this.ink -= 1; this.fireNeedle(this.aim, false); }
      else if (this.fireCD <= 0) { this.fireCD = 0.25; G.Audio.sfx('block'); G.FX.text(this.x + 8, this.y - 12, 'SIN TINTA', '#a99cb8'); }
    }
    if (!locked && I.down('attack') && this.dashT <= 0 && this.rollT <= 0) {
      this.charge += dt;
      if (this.charge > (this.chargeNeed || 0.42) + 0.15 && !this.chargeFx) { this.chargeFx = 1; G.Audio.sfx('block'); G.FX.ring(this.x + 8, this.y + 20, 4, 30, 'rgba(255,61,110,1)', 0.3, 2); }
    }
    if (I.released('attack')) {
      if (this.charge > (this.chargeNeed || 0.42) + 0.15 && !locked && this.ink >= 3) { this.ink -= 3; this.fireNeedle(this.aim, true); }
      this.charge = 0; this.chargeFx = 0;
    }

    if (this.dashT > 0) {
      this.dashT -= dt; this.vx = this.face * C.dashV; this.vy = 0;
      if (Math.random() < 0.7) G.FX.add({ x: this.x + 8, y: this.y + 10 + Math.random() * 28, vx: -this.face * 40, vy: 0, life: 0.25, max: 0.25, col: 'rgba(255,110,150,0.6)', size: 3, g: 0, drag: 0.9 });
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
  wallAt(room, dir) {
    const px = dir < 0 ? this.x - 2 : this.x + this.w + 2;
    for (const py of [this.y + 10, this.y + this.h - 10]) { const v = Phys.tile(room, Math.floor(px / TILE), Math.floor(py / TILE)); if (v !== -1 && v !== TT.BARS && G.isSolidType(v)) return true; }
    return false;
  }
  physics(dt, room, mx, up, down) {
    const g = G.game;
    if (this.slam) {
      this.vy = 950; this.vx = 0;
    } else if (this.dashT <= 0 && !this.hook) {
      // carrera con inercia: tras medio segundo corriendo, Lía esprinta
      if (this.onGround) { if (mx && Math.sign(this.vx) === mx && Math.abs(this.vx) > C.run * 0.85) this.runT += dt; else if (!mx || Math.sign(this.vx) !== mx) this.runT = 0; }
      const sprint = this.runT > 0.45;
      if (sprint && this.onGround && Math.random() < 0.4) G.FX.add({ x: this.x + 8, y: this.y + this.h - 2, vx: -this.face * 60, vy: -20, life: 0.3, max: 0.3, col: 'rgba(200,200,220,0.5)', size: 2, g: 0, drag: 0.9 });
      const target = mx * C.run * (sprint ? 1.25 : 1);
      const acc = this.onGround ? C.accG : C.accA;
      if (this.atkT > 0 && this.onGround) this.vx = G.approach(this.vx, 0, 1400 * dt);
      else if (this.wallLock > 0) this.wallLock -= dt; // tras el impulso de pared, el mando no frena la patada
      else this.vx = G.approach(this.vx, target, acc * dt);
      // pared: Lía se agarra y se desliza; desde ahí puede saltar a la pared de enfrente
      const wd = this.onGround ? 0 : (this.wallAt(room, -1) ? -1 : this.wallAt(room, 1) ? 1 : 0);
      this.wall = wd && mx === wd ? wd : 0;
      if (this.wall && this.vy > 110) { this.vy = 110; if (Math.random() < 0.3) G.FX.add({ x: this.x + (wd > 0 ? this.w : 0), y: this.y + 30, vx: 0, vy: -20, life: 0.3, max: 0.3, col: 'rgba(200,200,220,0.6)', size: 2, g: 0, drag: 1 }); }
      if (mx && this.atkT <= 0) this.face = mx;
      // salto
      if (this.jumpBuf > 0 && !g.cutscene) {
        if (this.onGround && down && this.standingOnPlatform(room)) { this.drop = 0.25; this.jumpBuf = 0; }
        else if (this.onGround || this.coyote > 0) {
          this.vy = -C.jumpV; this.onGround = false; this.coyote = 0; this.jumpBuf = 0; G.Audio.sfx('jump');
          G.FX.burst(this.x + 8, this.y + this.h, 6, 'rgba(255,255,255,0.5)', 80, { g: 0, life: 0.3 });
        } else if (this.wall && this.vy > 0) {
          this.vy = -C.jumpV * 0.9; this.vx = -this.wall * 330; this.face = -this.wall; this.wallLock = 0.16; this.jumpBuf = 0; G.Audio.sfx('jump');
          G.FX.burst(this.x + (this.wall > 0 ? this.w : 0), this.y + 24, 6, 'rgba(255,255,255,0.5)', 80, { g: 0, life: 0.3 });
        } else if (this.canDJ && this.has('djump')) {
          this.vy = -C.djV; this.canDJ = false; this.jumpBuf = 0; G.Audio.sfx('djump');
          G.FX.ring(this.x + 8, this.y + this.h, 4, 26, 'rgba(120,255,230,1)', 0.35, 2);
        }
      }
      if (I.released('jump') && this.vy < -200) this.vy *= 0.45;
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
  inkMax() { return 12 + this.reach() * 3; }
  flaskMax() { return 2 + ((this.S && this.S.bowls) || 0); }
  range() { return 170 + this.reach() * 35; }
  fireNeedle(dir, charged) {
    const g = G.game, c = this.center(), pl = this, base = this.dmg();
    let ang = dir === 'u' ? -Math.PI / 2 : dir === 'd' ? Math.PI / 2 : (this.face > 0 ? 0 : Math.PI);
    // puntería asistida: la aguja se inclina hacia el enemigo que tienes delante (ratas, perros y bichos bajos incluidos)
    if (dir === 'f') { let best = null, bd = 1e9; const rg = this.range();
      for (const e of g.hittables()) { const hb = e.hurtbox && e.hurtbox(); if (!hb) continue; const ex = hb.x + hb.w / 2, ey = hb.y + hb.h / 2, dx = (ex - c.x) * this.face, dy = ey - (c.y - 4);
        if (dx < 6 || dx > rg + 20 || Math.abs(dy) > Math.max(70, dx * (e.spec || e.boss ? 0.8 : 0.5))) continue; const lvl = Math.abs(dy) < hb.h / 2, d = dx + (lvl ? 0 : Math.abs(dy) * 2); if (d < bd) { bd = d; best = { dx, dy: lvl ? 0 : dy }; } }
      if (best) ang = Math.atan2(best.dy, best.dx * this.face); }
    const spd = charged ? 540 : 800, range = charged ? this.range() * 0.9 : this.range();
    this.heavy = charged; this.atkDir = dir; this.atkCombo = 0; this.shotT = 0.08; this.aimT = 0.7; this.inkCD = 0.45; this.fireCD = charged ? 0.3 : 0.14;
    g.shot({ owner: 'player', kind: charged ? 'tattoo' : 'needle', x: c.x + Math.cos(ang) * 16, y: c.y - 4 + Math.sin(ang) * 16, aimAng: ang, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      r: charged ? 10 : 4, life: range / spd, pierce: charged, dmg: 1, ang,
      dmgFn(e) {
        let d = Math.round(base * (charged ? 2.2 : 0.55)); const hb = e.hurtbox(), pc = pl.center();
        this.close = hb && G.dist(hb.x + hb.w / 2, hb.y + hb.h / 2, pc.x, pc.y) < 80;
        if (this.close) d = Math.round(d * 1.5);
        if (e.markUntil > g.t) d = Math.round(d * 1.6);
        return g.learnMod ? g.learnMod(e, pl, d) : d;
      },
      onHit(e, res) {
        if (res === false) return;
        g.addStreak(); pl.gainRes(4); G.FX.hitstop = Math.max(G.FX.hitstop, charged ? 0.09 : 0.03);
        if (this.close && g.t - (g.qrT || -9) > 1.2) { g.qrT = g.t; G.FX.text(e.x + (e.w || 20) / 2, e.y - 8, '¡A QUEMARROPA!', '#ff3d6e'); G.haptic && G.haptic(22); }
        if (charged) { e.markUntil = g.t + 6; G.FX.text(e.x + (e.w || 20) / 2, e.y - 18, 'MARCADO', '#ffd36b'); G.FX.shake = 6; G.haptic && G.haptic(45); }
        if (!e.alive && e.markUntil > g.t) { const hb = e.hurtbox ? e.hurtbox() : null, x = hb ? hb.x + hb.w / 2 : e.x, y = hb ? hb.y + hb.h / 2 : e.y; e.markUntil = 0;
          G.FX.ring(x, y, 8, 80, 'rgba(255,61,110,1)', 0.4, 4); G.FX.burst(x, y, 24, '#1a0a14', 260); G.Audio.sfx('boom'); g.areaDamage(x, y, 80, Math.round(base * 1.4), pl); }
        if (charged && !e.alive && g.onHeavyKill) g.onHeavyKill();
      } });
    G.Audio.sfx(charged ? 'dash' : 'swing');
    if (dir === 'd' && !this.onGround) {
      this.vy = Math.min(this.vy, -230);
      const tx = Math.floor(c.x / TILE); for (let k = 1; k <= 4; k++) { const v = Phys.tile(G.game.room, tx, Math.floor((this.y + this.h) / TILE) + k - 1); if (v === TT.SPIKE) { this.vy = -480; this.canDJ = true; this.airDash = true; break; } if (v !== TT.EMPTY && v !== -1) break; }
    } else if (dir === 'f' && this.onGround && !charged) this.vx -= this.face * 30;
  }
  attackBox() {
    const c = this.center(), r = this.reach();
    if (this.atkDir === 'u') return { x: c.x - 30 - r * 4, y: this.y - 54 - r * 12, w: 60 + r * 8, h: 60 + r * 12 };
    if (this.atkDir === 'd') return { x: c.x - 25 - r * 3, y: this.y + this.h - 6, w: 50 + r * 6, h: 50 + r * 10 };
    if (this.heavy) { const w = 118 + r * 20; return { x: this.face > 0 ? c.x : c.x - w, y: this.y - 10, w, h: 56 }; }
    const w = (this.atkCombo === 2 ? 76 : 66) + r * 16;
    return { x: this.face > 0 ? c.x : c.x - w, y: this.y - 4, w, h: 46 };
  }
  attackHits(room) {
    const tot = this.heavy ? 0.4 : this.atkCombo === 2 ? 0.34 : 0.26, el = tot - this.atkT;
    if (el < (this.heavy ? 0.06 : 0.04) || el > (this.heavy ? 0.22 : 0.17)) return;
    const box = this.attackBox(), g = G.game, c0 = this.center();
    let d0 = this.dmg(); if (this.heavy) d0 = Math.round(d0 * 2.6); else if (this.atkCombo === 2) d0 = Math.round(d0 * 1.6);
    let d = d0;
    for (const e of g.hittables()) {
      if (this.hitSet.has(e) || !e.alive) continue;
      const hb = e.hurtbox(); if (!hb || !G.overlap(box, hb)) continue;
      this.hitSet.add(e);
      // punta de la cadena: el golpe que entra con el extremo hace más daño
      d = d0; const tip = this.atkDir === 'f' && Math.abs(hb.x + hb.w / 2 - c0.x) > box.w * 0.62;
      if (tip) d = Math.round(d0 * 1.5);
      if (g.learnMod) d = g.learnMod(e, this, d);
      const res = e.takeHit(d, this.atkDir === 'f' ? (this.heavy ? -this.face : this.face) : 0, this);
      if (res !== false) {
        g.addStreak(); if (tip) { G.FX.text(hb.x + hb.w / 2, hb.y - 6, '¡PUNTA!', '#ff3d6e'); G.haptic && G.haptic(22); }
        if (this.heavy) { G.FX.hitstop = Math.max(G.FX.hitstop, 0.11); G.FX.shake = 7; G.haptic && G.haptic(45); if (!e.alive && g.onHeavyKill) g.onHeavyKill(); }
        this.gainRes(6); G.FX.hitstop = Math.max(G.FX.hitstop, 0.05);
        if (this.atkDir === 'd') { this.vy = -520; this.canDJ = true; this.airDash = true; }
        else if (this.atkDir === 'f') this.vx -= this.face * 60;
      }
    }
    // proyectiles reflejables por golpe
    for (const s of g.shots) if (s.owner === 'enemy' && s.reflect && G.overlap(box, { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 })) { s.owner = 'player'; s.vx = -s.vx * 1.4; s.vy = -Math.abs(s.vy) * 0.5; s.dmg = d * 2; G.Audio.sfx('parry'); }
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
  ropes(dt) {
    const c = this.center(), f = this.face, t = this.anim;
    const wind = (G.game.wind || 0) * 0.02;
    const anchor = { x: c.x - f * 2, y: this.y + 10 };
    const pts = this.scarf;
    pts[0].x = anchor.x; pts[0].y = anchor.y;
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i], q = pts[i - 1];
      const tx = q.x - f * 5 + wind * 4 - this.vx * 0.012, ty = q.y + 1.5 + Math.sin(t * 9 + i) * 1.2;
      p.x += (tx - p.x) * Math.min(1, dt * 22); p.y += (ty - p.y) * Math.min(1, dt * 22);
    }
    const cp = this.cape;
    cp[0].x = c.x - f * 3; cp[0].y = this.y + 12;
    for (let i = 1; i < cp.length; i++) {
      const p = cp[i], q = cp[i - 1];
      const tx = q.x - f * (1.5 + Math.abs(this.vx) * 0.012) + wind * 3, ty = q.y + 6 - Math.min(4, Math.abs(this.vx) * 0.012) + (this.vy < 0 ? 1.5 : 0);
      p.x += (tx - p.x) * Math.min(1, dt * 16); p.y += (ty - p.y) * Math.min(1, dt * 16);
    }
  }
  draw(ctx) {
    if (this.dead) return;
    if (this.iT > 0 && Math.floor(this.iT * 20) % 2 === 0 && this.hurtT <= 0) ctx.globalAlpha = 0.45;
    G.drawIru(ctx, this);
    ctx.globalAlpha = 1;
    if (this.hook) { const c = this.center(); ctx.strokeStyle = 'rgba(255,90,130,0.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(c.x, c.y - 6); ctx.lineTo(this.hook.x, this.hook.y); ctx.stroke(); }
    if (this.parryT > 0) { const c = this.center(); G.glow(ctx, c.x + this.face * 12, c.y, 34, 'rgba(255,240,170,1)', 0.7); }
  }
}
G.Player = Player;

// ---------- dibujo de Iru ----------
G.drawIru = function (ctx, p) { // Lía "Aguja" (el diseño nuevo está en 22_tinta.js)
  if (G.drawLia) { G.drawLia(ctx, p); G.drawGunArm(ctx, p); return; }
  const f = p.face, cx = p.x + p.w / 2, fy = p.y + p.h, t = p.anim;
  const running = p.onGround && Math.abs(p.vx) > 30 && p.atkT <= 0, air = !p.onGround && !p.hang;
  const ph = t * 13;
  const OUT = '#07060a', SKIN = '#d9a07a', INK = '#1f2a44';
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // faldón del abrigo largo (usa la física de la capa)
  ctx.fillStyle = '#17141c'; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - f * 2, p.y + 14); ctx.lineTo(cx + f * 5, p.y + 16);
  for (let i = Math.min(p.cape.length - 1, 4); i >= 1; i--) ctx.lineTo(p.cape[i].x - f * (i * 0.4), Math.min(p.cape[i].y, fy - 6));
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // piernas: vaqueros oscuros y botas
  const hipY = fy - 16;
  const leg = (s, col) => {
    let kx, ky, ax, ay;
    if (p.slam) { kx = cx + s * 3; ky = hipY + 6; ax = cx + s * 2; ay = fy - 2; }
    else if (air) { const k = p.vy < 0 ? 1 : 0.4; kx = cx + f * (s > 0 ? 6 : -2); ky = hipY + 6 - k * 3; ax = cx + f * (s > 0 ? 2 : -6); ay = fy - 3 - k * 3; }
    else if (running) { const a = Math.sin(ph + (s > 0 ? 0 : Math.PI)); kx = cx + f * (a * 6 + 2); ky = hipY + 7 - Math.max(0, -a) * 2; ax = cx + f * (a * 9 - 1); ay = fy - Math.max(0, Math.cos(ph + (s > 0 ? 0 : Math.PI))) * 5; }
    else { const crouch = p.land > 0 ? 3 : 0; kx = cx + s * 3 + f * 2; ky = hipY + 8 + crouch * 0.3; ax = cx + s * 4; ay = fy; }
    ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(cx + s * 2, hipY); ctx.lineTo(kx, ky); ctx.lineTo(ax, ay); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 3.8; ctx.beginPath(); ctx.moveTo(cx + s * 2, hipY); ctx.lineTo(kx, ky); ctx.lineTo(ax, ay); ctx.stroke();
    ctx.fillStyle = OUT; ctx.fillRect(ax - 3.5 + f * 1, ay - 4, 8, 5.5); // bota
  };
  leg(-1, '#1c2436'); leg(1, '#2a3550');
  // torso: camiseta de tirantes roja bajo el abrigo
  const bob = running ? Math.abs(Math.sin(ph)) * 1.5 : (p.onGround ? Math.sin(t * 2.5) * 0.6 : 0);
  const ty = p.y + 8 - bob + (p.land > 0 ? 2 : 0);
  ctx.fillStyle = '#9a1022'; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - 6, ty + 4); ctx.lineTo(cx + 6, ty + 4); ctx.lineTo(cx + 7, hipY + 3); ctx.lineTo(cx - 7, hipY + 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  // solapas del abrigo
  ctx.fillStyle = '#211c28'; ctx.beginPath(); ctx.moveTo(cx - f * 7, ty + 3); ctx.lineTo(cx - f * 1, ty + 5); ctx.lineTo(cx - f * 2, hipY + 4); ctx.lineTo(cx - f * 9, hipY + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c9c4d0'; ctx.fillRect(cx - 7, hipY - 2, 14, 2.5); // cinturón
  ctx.fillStyle = '#e8d070'; ctx.fillRect(cx + f * 1 - 1.5, hipY - 2.5, 3, 3.5);
  // coleta (usa la física de la bufanda), puntas teñidas de rojo
  ctx.strokeStyle = OUT; ctx.lineWidth = 5.5; ctx.beginPath(); ctx.moveTo(p.scarf[0].x, p.scarf[0].y - 9); for (let i = 0; i < Math.min(4, p.scarf.length); i++) ctx.lineTo(p.scarf[i].x, p.scarf[i].y - 9 + i * 2); ctx.stroke();
  ctx.strokeStyle = '#141018'; ctx.lineWidth = 3.4; ctx.stroke();
  const tip = p.scarf[Math.min(3, p.scarf.length - 1)]; ctx.fillStyle = '#ff3d6e'; ctx.beginPath(); ctx.arc(tip.x, tip.y - 3, 2.2, 0, 7); ctx.fill();
  // cabeza
  const hx = cx + f * 1, hy = ty - 3;
  ctx.fillStyle = SKIN; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(hx, hy, 7, 0, 7); ctx.fill(); ctx.stroke();
  // pelo negro con flequillo y mechón rojo
  ctx.fillStyle = '#141018'; ctx.beginPath(); ctx.arc(hx - f * 1, hy - 2, 7.6, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx + f * 7, hy - 3); ctx.lineTo(hx + f * 2, hy + 1); ctx.lineTo(hx - f * 4, hy - 4); ctx.fill();
  ctx.fillStyle = '#ff3d6e'; ctx.fillRect(hx + f * 2 - 1, hy - 8, 2, 6);
  // ojo con raya negra y cicatriz
  ctx.fillStyle = OUT; ctx.fillRect(hx + f * 3 - 1.5, hy, 3, 1.6);
  ctx.strokeStyle = '#a0504a'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(hx + f * 5, hy - 1); ctx.lineTo(hx + f * 4, hy + 4); ctx.stroke();
  // brazo con tatuajes y la máquina de tatuar (pistola de agujas)
  const aiming = p.aimT > 0 || p.charge > 0.1 || p.aim !== 'f';
  let ang = !aiming ? (f > 0 ? 0.95 + (running ? Math.sin(ph) * 0.15 : Math.sin(t * 2) * 0.04) : Math.PI - 0.95 - (running ? Math.sin(ph) * 0.15 : 0))
    : p.aim === 'u' ? -Math.PI / 2 : p.aim === 'd' ? Math.PI / 2 : (f > 0 ? 0 : Math.PI);
  if (p.hang) ang = -Math.PI / 2;
  const sx = cx + f * 3 + Math.cos(ang) * 7, sy = ty + 8 + Math.sin(ang) * 5;
  ctx.strokeStyle = OUT; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(cx + f * 1, ty + 5); ctx.lineTo(sx, sy); ctx.stroke();
  ctx.strokeStyle = SKIN; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = INK; ctx.fillRect((cx + sx) / 2 - 1, (ty + 5 + sy) / 2 - 1, 2, 2); // tatuaje en el brazo
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang); if (Math.cos(ang) < -0.01) ctx.scale(1, -1);
  const kick = p.shotT > 0 ? -2 : 0; ctx.translate(kick, 0);
  ctx.fillStyle = OUT; ctx.fillRect(-2, -4, 17, 7); ctx.fillRect(1, 2, 4, 6);          // cuerpo y empuñadura
  ctx.fillStyle = '#3a3a46'; ctx.fillRect(-1, -3, 15, 5); ctx.fillStyle = '#5a5a68'; ctx.fillRect(2, 3, 2, 4);
  ctx.fillStyle = '#c9a227'; ctx.fillRect(3, -6, 5, 3); ctx.fillRect(3, 2, 5, 2);         // bobinas de latón
  ctx.fillStyle = '#d8dce6'; ctx.fillRect(14, -1, 7, 1.5);                                 // aguja
  const inkK = G.clamp(p.ink / p.inkMax(), 0, 1); ctx.fillStyle = OUT; ctx.fillRect(7, -9, 5, 6); ctx.fillStyle = '#1a0a14'; ctx.fillRect(8, -8, 3, 4); ctx.fillStyle = '#d7263d'; ctx.fillRect(8, -8 + 4 * (1 - inkK), 3, 4 * inkK); // tintero
  ctx.restore();
  if (p.shotT > 0) { const mx = sx + Math.cos(ang) * 24, my = sy + Math.sin(ang) * 24; G.glow(ctx, mx, my, 12, 'rgba(255,61,110,1)', 0.8); ctx.fillStyle = '#ffd0dc'; ctx.beginPath(); ctx.arc(mx, my, 2.5, 0, 7); ctx.fill(); }
  if (p.charge > 0.15) { const k = Math.min(1, p.charge / ((p.chargeNeed || 0.42) + 0.15)); G.glow(ctx, sx + Math.cos(ang) * 18, sy + Math.sin(ang) * 18, 8 + k * 14, k >= 1 ? 'rgba(255,211,107,1)' : 'rgba(255,61,110,1)', 0.5 + k * 0.4); }
  ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(sx, sy, 2.6, 0, 7); ctx.fill();
  // ojo tatuado en la palma cuando usa la Mirada
  if (G.game && G.game.echoT > 0) G.glow(ctx, sx, sy, 16, 'rgba(255,61,110,1)', Math.min(0.6, G.game.echoT * 0.3));
};
})();
