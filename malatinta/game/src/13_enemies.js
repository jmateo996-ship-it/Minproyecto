// MALA TINTA — enemigos comunes, proyectiles, zonas y recogibles
(function () {
'use strict';
const G = globalThis.G, Phys = G.Phys, TILE = G.TILE;

const CFG = {
  crawler: { hp: 20, w: 26, h: 18, sp: 55, salt: 3 },
  hopper: { hp: 26, w: 24, h: 22, sp: 160, salt: 4 },
  flyer: { hp: 16, w: 22, h: 18, sp: 90, fly: 1, salt: 3 },
  spitter: { hp: 28, w: 24, h: 26, sp: 0, salt: 4 },
  charger: { hp: 36, w: 34, h: 24, sp: 60, salt: 5 },
  shield: { hp: 44, w: 22, h: 34, sp: 45, salt: 6 },
  bomber: { hp: 18, w: 26, h: 18, sp: 80, fly: 1, salt: 4 },
  turret: { hp: 30, w: 24, h: 24, sp: 0, fly: 1, salt: 5 },
  ghost: { hp: 24, w: 22, h: 26, sp: 45, fly: 1, salt: 5, noclip: 1 }
};
G.ENEMY_CFG = CFG;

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
    if (this.type === 'shield' && this.stun <= 0 && dir !== 0 && Math.sign(pc.x - (this.x + this.w / 2)) === this.face) {
      G.Audio.sfx('block'); G.FX.burst(this.x + this.w / 2 + this.face * 10, this.y + 14, 6, '#ffffff', 160, { g: 0 });
      if (src.vx !== undefined) src.vx = -dir * 260;
      return false;
    }
    if (this.type === 'ghost' && G.game.echoT > 0) d *= 2;
    this.hp -= d; this.flash = 0.12; G.Audio.sfx('hit');
    if (!this.c.fly || this.type !== 'turret') { this.vx = dir * 160; if (!this.c.fly) this.vy = -120; else this.vy = -40; }
    if (this.state === 'charge') { this.state = 'stun'; this.st = 0.5; }
    G.FX.burst(this.x + this.w / 2, this.y + this.h / 2, 8, G.BIOMES[this.biome].accent, 200, { g: 200 });
    G.FX.text(this.x + this.w / 2, this.y - 4, String(d), '#fff');
    if (this.hp <= 0) this.die();
    return true;
  }
  onParried() { this.stun = 1.2; this.vx = -this.face * 200; this.state = 'stun'; this.st = 1.2; }
  die() {
    this.alive = false; G.Audio.sfx('kill');
    const cx = this.x + this.w / 2, cy = this.y + this.h / 2;
    G.FX.burst(cx, cy, 22, G.BIOMES[this.biome].accent, 260, { glow: G.rgba(G.BIOMES[this.biome].accent, 1) });
    G.FX.ring(cx, cy, 4, 40, G.rgba(G.BIOMES[this.biome].accent, 1), 0.35);
    G.game.dropSalt(cx, cy, this.c.salt + this.tier);
    G.game.stats.kills = (G.game.stats.kills || 0) + 1;
  }
  canSee(p, range) {
    const dx = p.x - this.x, dy = p.y - this.y;
    return Math.abs(dx) < range && Math.abs(dy) < range * 0.6;
  }
  update(dt, room, p) {
    this.anim += dt; this.t += dt; if (this.flash > 0) this.flash -= dt;
    if (this.stun > 0) { this.stun -= dt; this.vx *= 0.9; if (!this.c.fly) { this.vy += 1600 * dt; Phys.move(this, room, dt); } else { this.x += this.vx * dt; this.y += this.vy * dt; this.vy *= 0.9; } return; }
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
          else if (this.t > 2.4) { this.t = 0; this.vy = -360; this.vx = this.face * 80; this.face *= -1; }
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
        this.face = Math.sign(dx) || 1;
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
          if (this.st <= 0) { this.state = 'idle'; this.t = 0; }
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
      const r = Phys.move(this, room, dt);
      if (r.hitX) { this.face = -this.face; if (this.state === 'charge') { this.state = 'stun'; this.st = 0.9; G.FX.shake = 4; G.Audio.sfx('slam'); } }
      this.onGround = r.ground;
      if (Phys.touchesType(this, room, G.TT.SPIKE)) { this.y -= 4; this.vy = -300; this.face *= -1; }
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
      case 'crawler': { // rata de muelle
        const run = Math.sin(a * 14);
        ctx.beginPath(); ctx.moveTo(cx - f * 10, y + h - 6); ctx.quadraticCurveTo(cx - f * 20, y + h - 14 + run * 2, cx - f * 24, y + h - 4); ctx.strokeStyle = '#c98a8a'; ctx.lineWidth = 1.8; ctx.stroke(); ctx.strokeStyle = OUT; ctx.lineWidth = 2;
        for (let i = 0; i < 2; i++) { const lx = cx - 6 + i * 10, s = Math.sin(a * 14 + i * 3) * 3; ctx.beginPath(); ctx.moveTo(lx, y + h - 5); ctx.lineTo(lx + s, y + h); ctx.stroke(); }
        ctx.fillStyle = '#4a4248'; ctx.beginPath(); ctx.ellipse(cx, y + h - 8, w / 2 - 1, 7, 0, 0, 7); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + f * 8, y + h - 13); ctx.lineTo(cx + f * 16, y + h - 7); ctx.lineTo(cx + f * 8, y + h - 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#c98a8a'; ctx.beginPath(); ctx.arc(cx + f * 5, y + h - 15, 3, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ff2a2a'; ctx.beginPath(); ctx.arc(cx + f * 11, y + h - 10, 1.6, 0, 7); ctx.fill();
        G.glow(ctx, cx + f * 11, y + h - 10, 7, 'rgba(255,40,40,1)', 0.6);
        break;
      }
      case 'hopper': { // sapo de cloaca, verde tóxico
        const sq = this.onGround ? 1 + Math.sin(a * 6) * 0.05 : 0.85;
        ctx.fillStyle = '#3e5a2a'; ctx.beginPath(); ctx.ellipse(cx, y + h - 10 * sq, w / 2, 11 * sq, 0, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#9dff3a'; ctx.globalAlpha *= 0.7; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(cx - 7 + i * 5, y + h - 14 * sq + (i % 2) * 4, 1.6, 0, 7); ctx.fill(); } ctx.globalAlpha = this.type === 'ghost' ? ctx.globalAlpha : 1;
        ctx.beginPath(); ctx.moveTo(cx - 8, y + h - 6); ctx.lineTo(cx - 13, y + h); ctx.moveTo(cx + 8, y + h - 6); ctx.lineTo(cx + 13, y + h); ctx.stroke();
        ctx.fillStyle = '#d8e070'; ctx.beginPath(); ctx.arc(cx + f * 5, y + h - 19 * sq, 4.5, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = OUT; ctx.fillRect(cx + f * 5 - 2.5, y + h - 19.5 * sq, 5, 1.6);
        ctx.strokeStyle = '#1a2a10'; ctx.beginPath(); ctx.moveTo(cx + f * 2, y + h - 9); ctx.lineTo(cx + f * 11, y + h - 10); ctx.stroke();
        break;
      }
      case 'flyer': case 'ghost': {
        const fl = Math.sin(a * 16) * 7;
        if (this.type === 'flyer') { // gaviota rabiosa
          ctx.fillStyle = '#d8d8e0'; ctx.beginPath(); ctx.moveTo(cx, y + h / 2); ctx.quadraticCurveTo(cx - 8, y + 2 - fl, cx - 16, y + 4 - fl * 1.3); ctx.lineTo(cx - 4, y + h / 2 + 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(cx, y + h / 2); ctx.quadraticCurveTo(cx + 8, y + 2 - fl, cx + 16, y + 4 - fl * 1.3); ctx.lineTo(cx + 4, y + h / 2 + 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#f2f2f6'; ctx.beginPath(); ctx.ellipse(cx, y + h / 2 + 2, 8, 5, 0, 0, 7); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#e8b030'; ctx.beginPath(); ctx.moveTo(cx + f * 7, y + h / 2); ctx.lineTo(cx + f * 14, y + h / 2 + 2); ctx.lineTo(cx + f * 7, y + h / 2 + 3); ctx.fill();
          ctx.fillStyle = '#ff2a2a'; ctx.beginPath(); ctx.arc(cx + f * 5, y + h / 2, 1.5, 0, 7); ctx.fill();
        } else { // ahogado: cuerpo hinchado, algas y ojos vacíos
          ctx.fillStyle = '#6a8a90'; ctx.beginPath(); ctx.moveTo(cx - 10, y + 10); ctx.quadraticCurveTo(cx, y - 6, cx + 10, y + 10);
          for (let i = 0; i < 4; i++) ctx.lineTo(cx + 10 - i * 6.6, y + h + Math.sin(a * 6 + i) * 4);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#2a4a30'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx - 6, y + 2); ctx.quadraticCurveTo(cx - 12, y + 14, cx - 8, y + 24); ctx.moveTo(cx + 5, y + 1); ctx.quadraticCurveTo(cx + 11, y + 12, cx + 7, y + 20); ctx.stroke();
          ctx.fillStyle = '#f2f6f8'; ctx.beginPath(); ctx.arc(cx - 4, y + 10, 2.4, 0, 7); ctx.arc(cx + 4, y + 10, 2.4, 0, 7); ctx.fill();
          ctx.fillStyle = '#0a1418'; ctx.beginPath(); ctx.ellipse(cx, y + 17, 3, 2 + Math.sin(a * 4), 0, 0, 7); ctx.fill();
          G.glow(ctx, cx, y + 12, 24, 'rgba(120,200,220,1)', 0.35);
        }
        break;
      }
      case 'bomber': { // dron de vigilancia que suelta botellas incendiarias
        const sp = a * 40;
        ctx.fillStyle = '#2a2a32'; ctx.fillRect(cx - 12, y + 8, 24, 3); ctx.strokeRect(cx - 12, y + 8, 24, 3);
        ctx.strokeStyle = 'rgba(200,200,210,0.7)'; ctx.lineWidth = 1.5; for (const sx of [-12, 12]) { ctx.beginPath(); ctx.ellipse(cx + sx, y + 6, 7 * Math.abs(Math.cos(sp)), 1.5, 0, 0, 7); ctx.stroke(); }
        ctx.strokeStyle = OUT; ctx.lineWidth = 2;
        ctx.fillStyle = '#3a3a46'; ctx.beginPath(); ctx.ellipse(cx, y + 12, 8, 5, 0, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = Math.sin(a * 8) > 0 ? '#ff2a2a' : '#2a0a0a'; ctx.beginPath(); ctx.arc(cx + f * 4, y + 13, 2, 0, 7); ctx.fill();
        ctx.fillStyle = '#5a7a3a'; ctx.fillRect(cx - 2, y + 16, 4, 6); ctx.fillStyle = '#ff9a3a'; ctx.fillRect(cx - 1, y + 14, 2, 2);
        break;
      }
      case 'turret': { // cámara de seguridad colgada del techo
        ctx.strokeStyle = OUT; ctx.beginPath(); ctx.moveTo(cx, y - 30); ctx.lineTo(cx, y + 4); ctx.stroke();
        ctx.fillStyle = '#c8c8d0'; ctx.save(); ctx.translate(cx, y + 8); ctx.rotate(0.35 * f + Math.sin(a * 0.8) * 0.2);
        ctx.fillRect(-12, -6, 24, 13); ctx.strokeRect(-12, -6, 24, 13); ctx.fillStyle = '#2a2a32'; ctx.fillRect(f > 0 ? 8 : -14, -4, 6, 9);
        ctx.restore();
        ctx.fillStyle = eye; ctx.beginPath(); ctx.arc(cx + f * 10, y + 12, 3, 0, 7); ctx.fill();
        G.glow(ctx, cx + f * 10, y + 12, 16, G.rgba(eye, 1), 0.3 + Math.max(0, this.t - 2) * 0.8);
        break;
      }
      case 'spitter': { // matón agazapado tras una caja, lanza botellas
        const pulse = this.state === 'wind' ? 1 : 0;
        ctx.fillStyle = '#5a3a24'; ctx.fillRect(cx - 12, y + 12, 24, h - 12); ctx.strokeRect(cx - 12, y + 12, 24, h - 12);
        ctx.strokeStyle = '#2a1a10'; ctx.beginPath(); ctx.moveTo(cx - 12, y + 12); ctx.lineTo(cx + 12, y + h); ctx.stroke(); ctx.strokeStyle = OUT;
        ctx.fillStyle = '#2a2430'; ctx.beginPath(); ctx.ellipse(cx, y + 10, 8, 6, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#c99a7a'; ctx.beginPath(); ctx.arc(cx + f * 1, y + 3 - pulse * 2, 5, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1a1a1a'; ctx.fillRect(cx - 5, y - 2 - pulse * 2, 10, 3); // gorra
        if (pulse) { ctx.fillStyle = '#3a7a3a'; ctx.fillRect(cx - f * 8 - 2, y - 10, 4, 9); ctx.fillStyle = '#ff9a3a'; ctx.fillRect(cx - f * 8 - 1, y - 13, 2, 3); }
        break;
      }
      case 'charger': { // perro de pelea con collar de pinchos
        const shake = this.state === 'wind' ? Math.sin(a * 60) * 1.5 : 0, run = this.state === 'charge' ? 30 : 10;
        ctx.translate(shake, 0);
        for (let i = 0; i < 4; i++) { const lx = x + 6 + i * 7; ctx.beginPath(); ctx.moveTo(lx, y + h - 8); ctx.lineTo(lx + Math.sin(a * run + i * 1.6) * 4, y + h); ctx.stroke(); }
        ctx.fillStyle = '#6a4a34'; ctx.beginPath(); ctx.ellipse(cx - f * 2, y + h - 12, w / 2 - 3, 8, 0, 0, 7); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - f * 14, y + h - 16); ctx.lineTo(cx - f * 20, y + h - 22); ctx.stroke();
        const hx = cx + f * 12; ctx.fillStyle = '#7a5a40'; ctx.beginPath(); ctx.ellipse(hx, y + 8, 8, 7, 0, 0, 7); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(hx + f * 5, y + 8); ctx.lineTo(hx + f * 12, y + 10); ctx.lineTo(hx + f * 5, y + 14); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f2f2f2'; ctx.fillRect(hx + f * 8 - 1, y + 11, 2, 3);
        ctx.fillStyle = '#c9ccd6'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(hx - f * 6, y + 6 + i * 4); ctx.lineTo(hx - f * 10, y + 7 + i * 4); ctx.lineTo(hx - f * 6, y + 8 + i * 4); ctx.fill(); }
        ctx.fillStyle = '#ff2a2a'; ctx.beginPath(); ctx.arc(hx + f * 3, y + 6, 1.8, 0, 7); ctx.fill();
        break;
      }
      case 'shield': { // portero con escudo antidisturbios
        ctx.fillStyle = '#1a1a22'; ctx.fillRect(cx - 8, y + 9, 16, h - 13); ctx.strokeRect(cx - 8, y + 9, 16, h - 13);
        ctx.fillStyle = '#b07a5a'; ctx.beginPath(); ctx.arc(cx, y + 6, 6.5, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0a0a0a'; ctx.fillRect(cx + f * 1 - 5, y + 3, 10, 3); // gafas de sol
        const lk = Math.sin(a * 8) * (Math.abs(this.vx) > 5 ? 3 : 0);
        ctx.beginPath(); ctx.moveTo(cx - 3, y + h - 4); ctx.lineTo(cx - 3 + lk, y + h); ctx.moveTo(cx + 3, y + h - 4); ctx.lineTo(cx + 3 - lk, y + h); ctx.stroke();
        const sx = cx + f * (this.state === 'strike' ? 16 : 10);
        ctx.fillStyle = 'rgba(180,200,220,0.55)'; ctx.fillRect(sx - 4, y + 4, 8, 28); ctx.strokeRect(sx - 4, y + 4, 8, 28);
        ctx.fillStyle = '#fff'; ctx.fillRect(sx - 3, y + 14, 6, 2);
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
        if (s.onLand) { s.onLand(s); s.life = 0; continue; }
        if (s.kind === 'bomb' || s.kind === 'glob') { s.life = 0; G.FX.burst(s.x, s.y, 10, s.col, 180); if (s.kind === 'bomb') { G.Audio.sfx('boom'); if (G.dist(s.x, s.y, p.x + 8, p.y + 20) < 50) p.hurt(1, s.x, { parryable: false }); G.FX.ring(s.x, s.y, 4, 46, 'rgba(255,170,80,1)', 0.3); } }
        else s.life = 0;
      }
    }
    const box = s.kind === 'wave' ? { x: s.x - s.r, y: s.y - s.h, w: s.r * 2, h: s.h } : { x: s.x - s.r * 0.8, y: s.y - s.r * 0.8, w: s.r * 1.6, h: s.r * 1.6 };
    if (s.owner === 'enemy') {
      if (G.overlap(box, p) && !p.dead) {
        const r = p.hurt(s.dmg || 1, s.x, { parryable: s.parryable !== false, src: s });
        if (s.onHitP && r !== 'parry') s.onHitP(s, p);
        if (r === 'parry' && p.rollT > 0) { s.life = 0; continue; }
        if (r === 'parry' && s.kind !== 'wave' && s.kind !== 'beam') { s.owner = 'player'; const src = s.from; if (src) { const d = Math.hypot(src.x - s.x, src.y - s.y) || 1; s.vx = (src.x + (src.w || 0) / 2 - s.x) / d * 520; s.vy = (src.y + (src.h || 0) / 2 - s.y) / d * 520; } else { s.vx = -s.vx * 1.5; s.vy = -Math.abs(s.vy); } s.grav = 0; s.dmg = Math.round(p.dmg() * 2.5); s.life = 2; s.noclip = 1; }
        else if (r !== false && s.kind !== 'wave' && s.kind !== 'beam') s.life = 0;
      }
    } else {
      for (const e of g.hittables()) {
        if (!e.alive) continue; const hb = e.hurtbox(); if (!hb) continue;
        if (s.hitSet && s.hitSet.has(e)) continue;
        if (G.overlap(box, hb)) {
          const d = s.dmgFn ? s.dmgFn(e) : s.dmg, res = e.takeHit(d, s.kind === 'tattoo' ? 0 : Math.sign(s.vx), { x: s.x - Math.sign(s.vx) * 30, y: s.y });
          if (s.onHit) s.onHit(e, res);
          if (s.pierce) (s.hitSet || (s.hitSet = new Set())).add(e); else { s.life = 0; G.FX.burst(s.x, s.y, 5, '#1a0a14', 120, { g: 0, life: 0.25 }); break; }
        }
      }
    }
  }
  g.shots = g.shots.filter(s => s.life > 0);
  // zonas de peligro (avisos de jefe)
  for (const z of g.zones) {
    z.t += dt;
    if (z.t >= z.warn && z.t < z.warn + z.dur && G.overlap(z, p)) p.hurt(z.dmg || 1, z.x + z.w / 2, { parryable: false, unblockable: z.unblock });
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
    if (s.kind === 'needle' || s.kind === 'tattoo') {
      const L = s.kind === 'tattoo' ? 18 : 12, ca = Math.cos(s.ang), sa = Math.sin(s.ang);
      if (s.kind === 'tattoo') { G.glow(ctx, s.x, s.y, 26, 'rgba(255,61,110,1)', 0.7); ctx.fillStyle = '#12060c'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); ctx.strokeStyle = '#ff3d6e'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#ff3d6e'; ctx.fillRect(s.x - 2, s.y - 4, 4, 6); }
      ctx.strokeStyle = 'rgba(20,6,14,0.6)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(s.x - ca * L * 1.6, s.y - sa * L * 1.6); ctx.lineTo(s.x, s.y); ctx.stroke();
      ctx.strokeStyle = '#e8e8f0'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(s.x - ca * L, s.y - sa * L); ctx.lineTo(s.x, s.y); ctx.stroke();
      ctx.fillStyle = '#ff3d6e'; ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
      continue;
    }
    if (s.draw) { s.draw(ctx, s, time); continue; }
    const col = s.owner === 'player' ? '#fff2b0' : s.col || '#ff8060';
    if (s.kind === 'ring') { ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(s.x, s.y, s.r + Math.sin(s.t * 20) * 2, 0, 7); ctx.stroke(); G.glow(ctx, s.x, s.y, s.r * 2.5, G.rgba(col.length === 7 ? col : '#ffffff', 1), 0.4); continue; }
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
    if (d < 16 && s.t > 0.25) { s.dead = 1; g.save.salt += Math.round(s.v * g.streakMul()); G.Audio.sfx('salt'); }
    if (s.t > 25) s.dead = 1;
  }
  g.pickups = g.pickups.filter(s => !s.dead);
};
G.drawPickups = function (ctx, time) {
  for (const s of G.game.pickups) {
    const a = s.t > 22 ? (Math.sin(time * 20) > 0 ? 1 : 0.3) : 1;
    ctx.globalAlpha = a; // ficha de casino girando
    const sq = Math.abs(Math.cos(time * 4 + s.x)); ctx.fillStyle = '#d7263d'; ctx.strokeStyle = '#f2e2a8'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(s.x, s.y, 4.5 * sq + 0.8, 4.5, 0, 0, 7); ctx.fill(); ctx.stroke();
    G.glow(ctx, s.x, s.y, 10, 'rgba(255,210,90,1)', 0.35 * a); ctx.globalAlpha = 1;
  }
};
})();
