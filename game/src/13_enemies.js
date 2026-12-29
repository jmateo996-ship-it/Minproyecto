// ECO DE SAL — enemigos comunes, proyectiles, zonas y recogibles
(function () {
'use strict';
const G = globalThis.G, Phys = G.Phys, TILE = G.TILE;

const CFG = {
  crawler: { hp: 20, w: 26, h: 18, sp: 55, salt: 3 },
  hopper: { hp: 26, w: 24, h: 22, sp: 160, salt: 4 },
  flyer: { hp: 16, w: 22, h: 18, sp: 90, fly: 1, salt: 3 },
  spitter: { hp: 28, w: 24, h: 26, sp: 24, salt: 4 },
  charger: { hp: 36, w: 34, h: 24, sp: 60, salt: 5 },
  shield: { hp: 44, w: 22, h: 34, sp: 45, salt: 6 },
  bomber: { hp: 18, w: 26, h: 18, sp: 80, fly: 1, salt: 4 },
  turret: { hp: 30, w: 24, h: 24, sp: 0, fly: 1, salt: 5 },
  ghost: { hp: 24, w: 22, h: 26, sp: 45, fly: 1, salt: 5, noclip: 1 }
};
G.ENEMY_CFG = CFG;
G.ENEMY_ROOM = 4; // casillas mínimas para que un enemigo de suelo pueda patrullar

const LEAPS = []; for (const vy of [-420, -560, -700, -840, -980]) for (const vx of [90, -90, 170, -170, 260, -260]) LEAPS.push([vy, vx]);

class Enemy {
  constructor(type, x, y, biome) {
    const c = CFG[type], tier = G.BIOMES[biome].tier;
    this.type = type; this.biome = biome; this.tier = tier; this.c = c;
    this.w = c.w; this.h = c.h; this.x = x - c.w / 2; this.y = y - c.h; this.vx = 0; this.vy = 0;
    this.hp = this.maxHp = Math.round(c.hp * (1 + (tier - 1) * 0.42)); this.alive = true; this.contain = true;
    this.face = Math.random() < 0.5 ? -1 : 1; this.t = Math.random() * 2; this.state = 'idle'; this.st = 0; this.stun = 0; this.flash = 0;
    this.homeX = this.x; this.homeY = this.y; this.onGround = false; this.anim = Math.random() * 10; this.dmg = 1;
    this.sp = c.sp * (1 + (tier - 1) * 0.08);
  }
  hurtbox() { return this; }
  takeHit(d, dir, src) {
    if (!this.alive) return false;
    const pc = src.center ? src.center() : src;
    const heavy = src instanceof G.Player && src.clap().breaks;
    if (this.type === 'shield' && !heavy && this.stun <= 0 && dir !== 0 && Math.sign(pc.x - (this.x + this.w / 2)) === this.face) {
      G.Audio.sfx('block'); G.FX.burst(this.x + this.w / 2 + this.face * 10, this.y + 14, 6, '#ffffff', 160, { g: 0 });
      if (src.vx !== undefined) src.vx = -dir * 260;
      return false;
    }
    if (this.type === 'ghost' && G.game.echoT > 0) d *= 2;
    this.hp -= d; this.flash = 0.12; G.Audio.sfx('hit');
    this.leap = 0;
    if (!this.c.fly || this.type !== 'turret') { this.vx = dir * 160; if (!this.c.fly) this.vy = -120; else this.vy = -40; }
    if (this.state === 'charge') { this.state = 'stun'; this.st = 0.5; }
    if (heavy) this.stun = Math.max(this.stun, 0.4);
    G.FX.burst(this.x + this.w / 2, this.y + this.h / 2, 8, G.BIOMES[this.biome].accent, 200, { g: 200 });
    G.FX.text(this.x + this.w / 2, this.y - 4, String(d), '#fff');
    if (this.hp <= 0) this.die();
    return true;
  }
  // empujón de la guardia o de la onda de parada
  shove(dir, t) { this.stun = Math.max(this.stun, t); if (this.type === 'turret') return; this.leap = 0; this.vx = dir * 240; if (!this.c.fly) { this.vy = -120; if (this.state !== 'idle') { this.state = 'idle'; this.t = 0; } } }
  onParried() { this.stun = 1.2; this.vx = -this.face * 200; this.state = 'stun'; this.st = 1.2; }
  die() {
    this.alive = false; G.Audio.sfx('kill');
    const cx = this.x + this.w / 2, cy = this.y + this.h / 2;
    G.FX.burst(cx, cy, 22, G.BIOMES[this.biome].accent, 260, { glow: G.rgba(G.BIOMES[this.biome].accent, 1) });
    G.FX.ring(cx, cy, 4, 40, G.rgba(G.BIOMES[this.biome].accent, 1), 0.35);
    G.game.dropSalt(cx, cy, this.c.salt + this.tier);
    G.game.stats.kills = (G.game.stats.kills || 0) + 1;
  }
  // Atrapado en un hueco o una repisa mínima: busca un salto que lo lleve a un sitio amplio (lo ensaya antes de darlo).
  // Prueba un salto por fotograma para no dar tirones en móviles modestos. Devuelve true mientras le queden por probar.
  tryLeap(room, n) {
    const feet = e => [Math.floor((e.x + e.w / 2) / TILE), Math.floor((e.y + e.h - 4) / TILE)];
    if (n === 0 && Phys.span(room, ...feet(this), G.ENEMY_ROOM) >= G.ENEMY_ROOM) return false;
    if (n >= LEAPS.length) return false;
    const [vy, vx] = LEAPS[n], dir = Math.sign(vx), sp = Math.abs(vx);
    const e = { x: this.x, y: this.y, w: this.w, h: this.h, vx: 0, vy, contain: true };
    for (let i = 0; i < 80; i++) {
      e.vx = dir * sp; e.vy = Math.min(700, e.vy + 1600 / 60);
      const r = Phys.move(e, room, 1 / 60);
      if (Phys.touchesType(e, room, G.TT.SPIKE)) break;
      if (r.ground && e.vy >= 0) { if (Phys.span(room, ...feet(e), G.ENEMY_ROOM) >= G.ENEMY_ROOM) { this.leap = dir * sp; this.vy = vy; this.face = dir; this.onGround = false; G.Audio.sfx('jump'); return false; } break; }
    }
    return true;
  }
  canSee(p, range) {
    const dx = p.x - this.x, dy = p.y - this.y;
    return Math.abs(dx) < range && Math.abs(dy) < range * 0.6;
  }
  update(dt, room, p) {
    this.anim += dt; this.t += dt; if (this.flash > 0) this.flash -= dt;
    if (this.stun > 0) { this.stun -= dt; this.vx *= 0.9; if (!this.c.fly) { this.vy += 1600 * dt; Phys.move(this, room, dt); } else { this.x += this.vx * dt; this.y += this.vy * dt; this.vy *= 0.9; } return; }
    if (this.onGround && !this.c.fly && this.state === 'idle' && (this.chk = (this.chk || 0) + dt) > 1.5) { this.leapN = this.leapN || 0; if (this.tryLeap(room, this.leapN)) this.leapN++; else { this.leapN = 0; this.chk = 0; } }
    const pc = p.center(), cx = this.x + this.w / 2, cy = this.y + this.h / 2, dx = pc.x - cx, dy = pc.y - cy;
    switch (this.type) {
      case 'crawler': {
        if (this.onGround) {
          this.vx = G.approach(this.vx, this.face * this.sp, 600 * dt);
          if (!Phys.groundAhead(this, room, this.face)) this.face *= -1;
        }
        break;
      }
      case 'hopper': {
        if (this.onGround) {
          this.vx = G.approach(this.vx, 0, 900 * dt);
          if (this.t > 1.3 && this.canSee(p, 280)) { this.t = 0; this.face = Math.sign(dx) || 1; this.vy = -500; this.vx = this.face * this.sp; }
          else if (this.t > 2.4) { // paseo: sigue en la misma dirección mientras haya donde caer
            this.t = 0; const ahead = d => Phys.span(room, Math.floor((cx + d * 40) / TILE), Math.floor((this.y + this.h - 4) / TILE), 1) > 0;
            if (!ahead(this.face)) this.face *= -1;
            this.vy = -360; this.vx = ahead(this.face) ? this.face * 80 : 0;
          }
        }
        break;
      }
      case 'flyer': case 'bomber': case 'ghost': {
        const near = this.canSee(p, this.type === 'ghost' ? 400 : 240);
        let tx, ty;
        if (this.type === 'bomber') { tx = near ? pc.x : this.homeX + Math.sin(this.t * 0.6) * 80; ty = (near ? pc.y - 120 : this.homeY) + Math.sin(this.t * 2) * 10; }
        else if (near) { tx = pc.x; ty = pc.y - 6 + Math.sin(this.t * 3) * 20; }
        else { tx = this.homeX + Math.sin(this.t * 0.7) * 60; ty = this.homeY + Math.sin(this.t * 1.3) * 24; }
        const ax = tx - cx, ay = ty - cy, d = Math.hypot(ax, ay) || 1, sp = near ? this.sp * (this.type === 'flyer' ? 1.4 : 1) : this.sp * 0.6;
        this.vx = G.approach(this.vx, ax / d * sp, 300 * dt); this.vy = G.approach(this.vy, ay / d * sp, 300 * dt);
        this.face = Math.sign(this.vx) || this.face;
        if (this.type === 'bomber' && near && this.t > 2.2 && Math.abs(ax) < 50) { this.t = 0; G.game.shot({ from: this, x: cx, y: cy + 10, vx: 0, vy: 60, r: 7, grav: 600, kind: 'bomb', col: '#ff9a3a', reflect: true }); G.Audio.sfx('shoot'); }
        if (this.c.noclip) { this.x += this.vx * dt; this.y += this.vy * dt; } else Phys.move(this, room, dt);
        return;
      }
      case 'turret': {
        this.face = Math.sign(dx) || 1;
        this.y = this.homeY + Math.sin(this.t * 1.5) * 6;
        if (this.t > 2.6 && this.canSee(p, 380)) {
          this.t = 0; const d = Math.hypot(dx, dy) || 1;
          G.game.shot({ from: this, x: cx, y: cy, vx: dx / d * 170, vy: dy / d * 170, r: 9, kind: 'ring', col: G.BIOMES[this.biome].accent, reflect: true, life: 4, noclip: 1 });
          G.Audio.sfx('tele');
        }
        return;
      }
      case 'spitter': {
        if (this.canSee(p, 380)) this.face = Math.sign(dx) || 1;
        if (this.onGround) { // se arrastra; si te acercas, retrocede para seguir disparando
          const dir = this.canSee(p, 150) ? -this.face : this.face, go = this.state === 'idle' && Phys.groundAhead(this, room, dir);
          if (!go && this.state === 'idle' && !this.canSee(p, 380)) this.face *= -1;
          this.vx = G.approach(this.vx, go && !(this.canSee(p, 380) && !this.canSee(p, 150)) ? dir * this.sp : 0, 400 * dt);
        }
        if (this.state === 'idle' && this.t > 2.2 && this.canSee(p, 380)) { this.state = 'wind'; this.st = 0.45; }
        if (this.state === 'wind') { this.st -= dt; if (this.st <= 0) {
          this.state = 'idle'; this.t = 0;
          const tt = 0.9, vx = dx / tt, vy = (dy - 0.5 * 700 * tt * tt) / tt;
          G.game.shot({ from: this, x: cx, y: this.y + 4, vx: G.clamp(vx, -300, 300), vy: G.clamp(vy, -620, 0), r: 7, grav: 700, kind: 'glob', col: G.BIOMES[this.biome].accent, reflect: true });
          G.Audio.sfx('shoot');
        } }
        break;
      }
      case 'charger': {
        if (this.state === 'idle') {
          if (this.onGround) { this.vx = G.approach(this.vx, this.face * this.sp, 500 * dt); if (!Phys.groundAhead(this, room, this.face)) this.face *= -1; }
          if (this.canSee(p, 280) && Math.abs(dy) < 50 && this.t > 1) { this.face = Math.sign(dx) || 1; this.state = 'wind'; this.st = 0.55; this.vx = 0; }
        } else if (this.state === 'wind') { this.st -= dt; this.vx = 0; if (this.st <= 0) { this.state = 'charge'; this.st = 1.3; G.Audio.sfx('dash'); } }
        else if (this.state === 'charge') {
          this.st -= dt; this.vx = this.face * 400;
          if (this.onGround && !Phys.groundAhead(this, room, this.face) && !Phys.solid(room, Math.floor((cx + this.face * (this.w / 2 + 2)) / TILE), Math.floor(cy / TILE), this)) { this.vx = 0; this.state = 'stun'; this.st = 0.7; } // frena al borde: buen momento para golpearlo
          else if (this.st <= 0) { this.state = 'idle'; this.t = 0; }
        } else if (this.state === 'stun') { this.st -= dt; this.vx *= 0.9; if (this.st <= 0) { this.state = 'idle'; this.t = 0; } }
        break;
      }
      case 'shield': {
        if (this.state === 'idle') {
          if (this.onGround) {
            if (this.canSee(p, 260)) { this.face = Math.sign(dx) || 1; this.vx = G.approach(this.vx, Math.abs(dx) > 40 ? this.face * this.sp : 0, 500 * dt); }
            else { this.vx = G.approach(this.vx, this.face * this.sp * 0.6, 500 * dt); if (!Phys.groundAhead(this, room, this.face)) this.face *= -1; }
            if (Math.abs(dx) < 60 && Math.abs(dy) < 40 && this.t > 1.4) { this.state = 'wind'; this.st = 0.45; this.vx = 0; }
          }
        } else if (this.state === 'wind') { this.st -= dt; if (this.st <= 0) { this.state = 'strike'; this.st = 0.2; this.vx = this.face * 260; } }
        else if (this.state === 'strike') {
          this.st -= dt; const box = { x: this.face > 0 ? this.x + this.w : this.x - 34, y: this.y + 6, w: 34, h: 22 };
          if (G.overlap(box, p)) p.hurt(1, this.x + this.w / 2, { src: this });
          if (this.st <= 0) { this.state = 'idle'; this.t = 0; }
        } else if (this.state === 'stun') { this.st -= dt; if (this.st <= 0) { this.state = 'idle'; this.t = 0; } }
        break;
      }
    }
    if (!this.c.fly) {
      this.vy = Math.min(700, this.vy + 1600 * dt);
      if (this.leap) this.vx = this.leap;
      const r = Phys.move(this, room, dt);
      if (r.ground) this.leap = 0;
      if (r.hitX && !this.leap) { this.face = -r.hitX; if (this.state === 'charge') { this.state = 'stun'; this.st = 0.9; G.FX.shake = 4; G.Audio.sfx('slam'); } }
      this.onGround = r.ground;
      if (Phys.touchesType(this, room, G.TT.SPIKE)) { // rebota hacia el suelo firme más cercano (si no, botaría ahí para siempre)
        const tx = Math.floor((this.x + this.w / 2) / TILE), ty = Math.floor((this.y + this.h - 4) / TILE); let dir = this.face;
        for (let k = 1; k < 12; k++) { const l = Phys.span(room, tx - k, ty, 1), r = Phys.span(room, tx + k, ty, 1); if (l || r) { dir = r && (!l || this.face > 0) ? 1 : -1; break; } }
        this.y -= 4; this.vy = -420; this.face = dir; this.leap = dir * 140;
      }
    }
  }
  contactBox() { return { x: this.x + 3, y: this.y + 3, w: this.w - 6, h: this.h - 4 }; }
  draw(ctx, time) {
    const B = G.BIOMES[this.biome], x = this.x, y = this.y, w = this.w, h = this.h, cx = x + w / 2, f = this.face, a = this.anim;
    const body = G.shade(B.tile, -0.45), shell = B.top, eye = B.accent, OUT = '#120a14';
    ctx.save();
    if (this.type === 'ghost') ctx.globalAlpha = G.game.echoT > 0 ? 0.95 : 0.1 + 0.05 * Math.sin(a * 3);
    if (this.flash > 0) ctx.filter = 'brightness(2.5)';
    ctx.lineWidth = 2; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
    const tele = this.state === 'wind';
    if (tele) G.glow(ctx, cx, y + h / 2, 30, 'rgba(255,80,60,1)', 0.5 + 0.3 * Math.sin(a * 30));
    switch (this.type) {
      case 'crawler': {
        for (let i = 0; i < 3; i++) { const lx = x + 6 + i * 7, s = Math.sin(a * 12 + i * 2) * 3; ctx.beginPath(); ctx.moveTo(lx, y + h - 6); ctx.lineTo(lx + s, y + h); ctx.stroke(); }
        ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(cx, y + h - 7, w / 2, h / 2 + 2, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = shell; ctx.globalAlpha *= 0.6; ctx.beginPath(); ctx.ellipse(cx - 3, y + h - 12, w / 3, 4, 0, Math.PI, 0); ctx.fill(); ctx.globalAlpha = this.type === 'ghost' ? ctx.globalAlpha : 1;
        ctx.fillStyle = eye; ctx.beginPath(); ctx.arc(cx + f * (w / 2 - 4), y + h - 9, 2.5, 0, 7); ctx.fill();
        G.glow(ctx, cx + f * (w / 2 - 4), y + h - 9, 8, G.rgba(eye, 1), 0.6);
        break;
      }
      case 'hopper': {
        const sq = this.onGround ? 1 + Math.sin(a * 6) * 0.05 : 0.85;
        ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(cx, y + h - 10 * sq, w / 2, 11 * sq, 0, 0, 7); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - 8, y + h - 6); ctx.lineTo(cx - 12, y + h); ctx.moveTo(cx + 8, y + h - 6); ctx.lineTo(cx + 12, y + h); ctx.stroke();
        ctx.fillStyle = shell; ctx.beginPath(); ctx.arc(cx + f * 5, y + h - 16, 5, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = eye; ctx.beginPath(); ctx.arc(cx + f * 6, y + h - 16, 2, 0, 7); ctx.fill();
        break;
      }
      case 'flyer': case 'ghost': {
        const fl = Math.sin(a * 18) * 8;
        if (this.type === 'flyer') {
          ctx.fillStyle = G.rgba(eye, 0.55); ctx.beginPath(); ctx.ellipse(cx - 8, y + 6 - fl * 0.3, 10, 5 + fl * 0.3, -0.4, 0, 7); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(cx + 8, y + 6 - fl * 0.3, 10, 5 + fl * 0.3, 0.4, 0, 7); ctx.fill(); ctx.stroke();
          ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(cx, y + h / 2 + 2, 6, 9, 0, 0, 7); ctx.fill(); ctx.stroke();
          ctx.fillStyle = eye; ctx.beginPath(); ctx.arc(cx + f * 2, y + h / 2, 2, 0, 7); ctx.fill();
        } else {
          ctx.fillStyle = '#e8e0ff'; ctx.beginPath(); ctx.moveTo(cx - 10, y + 10); ctx.quadraticCurveTo(cx, y - 6, cx + 10, y + 10);
          for (let i = 0; i < 4; i++) ctx.lineTo(cx + 10 - i * 6.6, y + h + Math.sin(a * 6 + i) * 4);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#1a0a2a'; ctx.beginPath(); ctx.ellipse(cx - 4, y + 10, 2, 3.5, 0, 0, 7); ctx.ellipse(cx + 4, y + 10, 2, 3.5, 0, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.ellipse(cx, y + 17, 3, 2 + Math.sin(a * 4), 0, 0, 7); ctx.fill();
          G.glow(ctx, cx, y + 12, 24, 'rgba(200,180,255,1)', 0.4);
        }
        break;
      }
      case 'bomber': {
        const fl = Math.sin(a * 14) * 10;
        ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(cx - 14, y + 6 + fl); ctx.lineTo(cx, y + 10); ctx.lineTo(cx + 14, y + 6 + fl); ctx.lineTo(cx, y + 14); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = shell; ctx.beginPath(); ctx.ellipse(cx, y + 12, 7, 6, 0, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ff9a3a'; ctx.beginPath(); ctx.moveTo(cx + f * 6, y + 11); ctx.lineTo(cx + f * 12, y + 13); ctx.lineTo(cx + f * 6, y + 15); ctx.fill();
        break;
      }
      case 'turret': {
        ctx.strokeStyle = OUT; ctx.beginPath(); ctx.moveTo(cx, y - 30); ctx.lineTo(cx, y + 2); ctx.stroke();
        ctx.fillStyle = '#c9a24a'; ctx.beginPath(); ctx.moveTo(cx - 12, y + h); ctx.quadraticCurveTo(cx - 12, y, cx, y); ctx.quadraticCurveTo(cx + 12, y, cx + 12, y + h); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = eye; ctx.beginPath(); ctx.arc(cx, y + h - 2, 4, 0, 7); ctx.fill();
        G.glow(ctx, cx, y + h, 16, G.rgba(eye, 1), 0.3 + Math.max(0, this.t - 2) * 0.8);
        break;
      }
      case 'spitter': {
        const pulse = this.state === 'wind' ? 1.2 : 1 + Math.sin(a * 3) * 0.05;
        ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(cx - 10, y + h); ctx.quadraticCurveTo(cx - 14 * pulse, y + 8, cx, y + 2); ctx.quadraticCurveTo(cx + 14 * pulse, y + 8, cx + 10, y + h); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = eye; ctx.beginPath(); ctx.ellipse(cx + f * 3, y + 7, 5, 3 * pulse, 0, 0, 7); ctx.fill();
        G.glow(ctx, cx + f * 3, y + 7, 14, G.rgba(eye, 1), 0.5);
        break;
      }
      case 'charger': {
        const shake = this.state === 'wind' ? Math.sin(a * 60) * 1.5 : 0;
        ctx.translate(shake, 0);
        ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(x + 2, y + h - 4); ctx.lineTo(x + 4, y + 6); ctx.quadraticCurveTo(cx, y - 4, x + w - 4, y + 6); ctx.lineTo(x + w - 2, y + h - 4); ctx.closePath(); ctx.fill(); ctx.stroke();
        for (let i = 0; i < 4; i++) { const lx = x + 6 + i * 7; ctx.beginPath(); ctx.moveTo(lx, y + h - 4); ctx.lineTo(lx + Math.sin(a * (this.state === 'charge' ? 30 : 10) + i) * 3, y + h); ctx.stroke(); }
        ctx.fillStyle = shell; const hx = f > 0 ? x + w - 4 : x + 4;
        ctx.beginPath(); ctx.moveTo(hx, y + 8); ctx.lineTo(hx + f * 12, y + 2); ctx.lineTo(hx + f * 2, y + 14); ctx.fill(); ctx.stroke();
        ctx.fillStyle = eye; ctx.beginPath(); ctx.arc(hx - f * 4, y + 10, 2.5, 0, 7); ctx.fill();
        break;
      }
      case 'shield': {
        ctx.fillStyle = body; ctx.fillRect(cx - 7, y + 8, 14, h - 12); ctx.strokeRect(cx - 7, y + 8, 14, h - 12);
        ctx.fillStyle = shell; ctx.beginPath(); ctx.arc(cx, y + 6, 7, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = eye; ctx.fillRect(cx + f * 1 - 3, y + 4, 6, 2);
        const lk = Math.sin(a * 8) * (Math.abs(this.vx) > 5 ? 3 : 0);
        ctx.beginPath(); ctx.moveTo(cx - 3, y + h - 4); ctx.lineTo(cx - 3 + lk, y + h); ctx.moveTo(cx + 3, y + h - 4); ctx.lineTo(cx + 3 - lk, y + h); ctx.stroke();
        // escudo-campana
        const sx = cx + f * (this.state === 'strike' ? 16 : 10);
        ctx.fillStyle = '#c9a24a'; ctx.beginPath(); ctx.ellipse(sx, y + 18, 5, 13, 0, 0, 7); ctx.fill(); ctx.stroke();
        if (this.state === 'strike') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx, y + 18); ctx.lineTo(sx + f * 28, y + 18); ctx.stroke(); }
        break;
      }
    }
    ctx.restore();
    if (this.stun > 0) { ctx.fillStyle = '#ffe9a0'; for (let i = 0; i < 3; i++) { const an = a * 5 + i * 2.1; ctx.fillRect(cx + Math.cos(an) * 10 - 1.5, y - 6 + Math.sin(an) * 3, 3, 3); } }
  }
}
G.Enemy = Enemy;

// ---------- proyectiles ----------
G.updateShots = function (dt, room, p) {
  const g = G.game;
  for (const s of g.shots) {
    s.life -= dt; s.t = (s.t || 0) + dt;
    if (s.grav) s.vy += s.grav * dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.kind === 'wave') { s.h = s.h || 26; }
    if (!s.noclip) {
      const tx = Math.floor(s.x / TILE), ty = Math.floor(s.y / TILE);
      if (Phys.solid(room, tx, ty)) {
        if (s.kind === 'bomb' || s.kind === 'glob') { s.life = 0; G.FX.burst(s.x, s.y, 10, s.col, 180); if (s.kind === 'bomb') { G.Audio.sfx('boom'); if (G.dist(s.x, s.y, p.x + 8, p.y + 20) < 50) p.hurt(1, s.x, { parryable: false }); G.FX.ring(s.x, s.y, 4, 46, 'rgba(255,170,80,1)', 0.3); } }
        else s.life = 0;
      }
    }
    const box = s.kind === 'wave' ? { x: s.x - s.r, y: s.y - s.h, w: s.r * 2, h: s.h } : { x: s.x - s.r * 0.8, y: s.y - s.r * 0.8, w: s.r * 1.6, h: s.r * 1.6 };
    if (s.owner === 'enemy') {
      if (G.overlap(box, p) && !p.dead) {
        const r = p.hurt(s.dmg || 1, s.x, { parryable: s.parryable !== false, src: s });
        if (r === 'parry' && s.kind !== 'wave' && s.kind !== 'beam') { s.owner = 'player'; const src = s.from; if (src) { const d = Math.hypot(src.x - s.x, src.y - s.y) || 1; s.vx = (src.x + (src.w || 0) / 2 - s.x) / d * 520; s.vy = (src.y + (src.h || 0) / 2 - s.y) / d * 520; } else { s.vx = -s.vx * 1.5; s.vy = -Math.abs(s.vy); } s.grav = 0; s.dmg = Math.round(p.dmg() * 2.5); s.life = 2; s.noclip = 1; }
        else if (r !== false && s.kind !== 'wave' && s.kind !== 'beam') s.life = 0;
      }
    } else {
      for (const e of g.hittables()) {
        if (!e.alive) continue; const hb = e.hurtbox(); if (!hb) continue;
        if (G.overlap(box, hb)) { e.takeHit(s.dmg, Math.sign(s.vx), { x: s.x, y: s.y }); s.life = 0; break; }
      }
    }
  }
  g.shots = g.shots.filter(s => s.life > 0);
  // zonas de peligro (avisos de jefe)
  for (const z of g.zones) {
    z.t += dt;
    if (z.t >= z.warn && z.t < z.warn + z.dur && G.overlap(z, p)) p.hurt(z.dmg || 1, z.x + z.w / 2, { parryable: false, unblockable: z.unblock, zone: 1 });
    if (z.t >= z.warn && !z.fired) { z.fired = 1; if (z.onFire) z.onFire(z); }
  }
  g.zones = g.zones.filter(z => z.t < z.warn + z.dur);
};
G.drawShots = function (ctx, time) {
  const g = G.game;
  for (const z of g.zones) {
    if (z.t < z.warn) { const k = z.t / z.warn; ctx.fillStyle = 'rgba(255,60,60,' + (0.1 + 0.25 * k * (0.6 + 0.4 * Math.sin(time * 30))) + ')'; ctx.fillRect(z.x, z.y, z.w, z.h); ctx.strokeStyle = 'rgba(255,120,100,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(z.x, z.y, z.w, z.h); }
    else { const col = z.col || '#ffd0a0'; ctx.fillStyle = col; ctx.globalAlpha = 0.85; if (z.draw) z.draw(ctx, z); else ctx.fillRect(z.x, z.y, z.w, z.h); ctx.globalAlpha = 1; G.glow(ctx, z.x + z.w / 2, z.y + z.h / 2, Math.max(z.w, z.h) * 0.7, 'rgba(255,200,150,1)', 0.4); }
  }
  for (const s of g.shots) {
    const col = s.owner === 'player' ? '#fff2b0' : s.col || '#ff8060';
    if (s.kind === 'ring') { ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(s.x, s.y, s.r + Math.sin(s.t * 20) * 2, 0, 7); ctx.stroke(); G.glow(ctx, s.x, s.y, s.r * 2.5, G.rgba(col.length === 7 ? col : '#ffffff', 1), 0.4); continue; }
    if (s.kind === 'song') { const a = Math.atan2(s.vy, s.vx); ctx.strokeStyle = 'rgba(255,170,220,' + Math.min(1, s.life * 4) + ')'; for (let i = 0; i < 3; i++) { ctx.lineWidth = 3.5 - i; ctx.beginPath(); ctx.arc(s.x - Math.cos(a) * (12 + i * 7), s.y - Math.sin(a) * (12 + i * 7), 15 - i * 3, a - 0.9, a + 0.9); ctx.stroke(); } G.glow(ctx, s.x, s.y, 20, 'rgba(255,150,210,1)', 0.4); continue; }
    if (s.kind === 'wave') { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(s.x - s.r, s.y); ctx.quadraticCurveTo(s.x, s.y - s.h * 2, s.x + s.r, s.y); ctx.fill(); G.glow(ctx, s.x, s.y - 8, 30, 'rgba(255,220,160,1)', 0.5); continue; }
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(s.x - s.r * 0.3, s.y - s.r * 0.3, s.r * 0.4, 0, 7); ctx.fill();
    G.glow(ctx, s.x, s.y, s.r * 3, col.length === 7 ? G.rgba(col, 1) : 'rgba(255,240,180,1)', 0.5);
  }
};

// ---------- recogibles ----------
G.updatePickups = function (dt, room, p) {
  const g = G.game, pc = p.center();
  for (const s of g.pickups) {
    s.t += dt;
    const d = G.dist(s.x, s.y, pc.x, pc.y);
    if (s.t > 0.4 && d < 110) { s.vx += (pc.x - s.x) / d * 1400 * dt; s.vy += (pc.y - s.y) / d * 1400 * dt; s.vx *= 0.92; s.vy *= 0.92; s.x += s.vx * dt; s.y += s.vy * dt; }
    else { s.vy += 700 * dt; const e = { x: s.x - 3, y: s.y - 3, w: 6, h: 6, vx: s.vx, vy: s.vy }; Phys.move(e, room, dt); s.x = e.x + 3; s.y = e.y + 3; s.vx = e.vx * 0.96; s.vy = e.vy; }
    if (d < 16 && s.t > 0.25) { s.dead = 1; g.save.salt += s.v; G.Audio.sfx('salt'); }
    if (s.t > 25) s.dead = 1;
  }
  g.pickups = g.pickups.filter(s => !s.dead);
};
G.drawPickups = function (ctx, time) {
  for (const s of G.game.pickups) {
    const a = s.t > 22 ? (Math.sin(time * 20) > 0 ? 1 : 0.3) : 1;
    ctx.globalAlpha = a; ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#7fd8ff'; ctx.lineWidth = 1;
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(time * 3 + s.x);
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(3, 0); ctx.lineTo(0, 4); ctx.lineTo(-3, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    G.glow(ctx, s.x, s.y, 10, 'rgba(180,240,255,1)', 0.4 * a); ctx.globalAlpha = 1;
  }
};
})();
