// ECO DE SAL — jefes y mini-jefes (corrutinas con generadores)
(function () {
'use strict';
const G = globalThis.G, Phys = G.Phys, TILE = G.TILE;
const OUT = '#120a14';

class Part { // parte golpeable de un jefe múltiple
  constructor(boss, hp, w, h) { this.boss = boss; this.hp = this.maxHp = hp; this.w = w; this.h = h; this.x = 0; this.y = 0; this.alive = true; this.flash = 0; this.face = 1; this.vx = 0; this.vy = 0; this.t = 0; this.teleT = 0; this.vis = 1; }
  hurtbox() { return this.alive && this.boss.vuln && this.vis > 0.3 ? this : null; }
  takeHit(d, dir, src) { if (!this.alive) return false; d = this.boss.mod(d); this.hp -= d; this.flash = 0.1; G.Audio.sfx('hit'); G.FX.text(this.x + this.w / 2, this.y - 6, String(d), '#ffe9a0'); G.FX.burst(this.x + this.w / 2, this.y + this.h / 2, 8, '#fff', 200, { g: 0 });
    if (this.hp <= 0) { this.alive = false; G.FX.burst(this.x + this.w / 2, this.y + this.h / 2, 40, '#fff2c0', 340, { glow: 'rgba(255,230,160,1)' }); G.Audio.sfx('kill'); G.FX.shake = 10; }
    this.boss.syncHp(); return true; }
  onParried() { this.boss.onParried(); }
}

class Boss {
  constructor(kind, room, x) {
    const s = this.spec = SPECS[kind];
    this.kind = kind; this.room = room; this.w = s.w; this.h = s.h;
    const gen = room.gen;
    this.floorY = gen.floorRow * TILE; this.ax0 = TILE * 2; this.ax1 = gen.W * TILE - TILE * 2;
    if (s.arena) s.arena(this, gen);
    this.x = x - this.w / 2; this.y = this.floorY - this.h - (s.fly ? 160 : 0);
    this.vx = 0; this.vy = 0; this.face = -1; this.alive = true; this.flash = 0; this.teleT = 0; this.stagger = 0; this.vuln = true;
    this.hp = this.maxHp = s.hp; this.phase = 1; this.t = 0; this.contain = true; this.parts = null; this.cdmg = s.cdmg || 1; this.contact = s.contact !== false; this.vis = 1; this.anim = 0;
    if (s.init) s.init(this);
    this.co = s.brain.call(this, this); this.co.next(0);
  }
  mod(d) { return Math.round(d * (this.stagger > 0 ? 1.5 : 1)); }
  hurtbox() { return this.vuln && !this.parts && this.vis > 0.3 ? this : null; }
  hittables() { return this.parts ? this.parts.filter(p => p.alive) : [this]; }
  syncHp() { if (this.parts) { this.hp = this.parts.reduce((a, p) => a + Math.max(0, p.hp), 0) + (this.extraHp || 0); this.checkPhase(); if (this.parts.every(p => !p.alive) && !this.extraHp) this.kill(); } }
  takeHit(d, dir, src) {
    if (!this.alive || !this.vuln) return false;
    const guarded = this.spec.block && this.spec.block(this, src, dir);
    if (guarded && src instanceof G.Player && src.clap().breaks) d *= 0.6; // el badajo pesado atraviesa corazas, con menos fuerza
    else if (guarded) { G.Audio.sfx('block'); G.FX.burst(this.x + this.w / 2 + this.face * this.w / 2, this.y + this.h / 2, 8, '#fff', 200, { g: 0 }); if (src.vx !== undefined) src.vx = -this.face * -300; return false; }
    d = this.mod(d); this.hp -= d; this.flash = 0.1; G.Audio.sfx('hit');
    G.FX.text(this.x + this.w / 2, this.y - 6, String(d), '#ffe9a0');
    G.FX.burst(this.x + this.w / 2, this.y + this.h / 2, 8, '#fff', 220, { g: 0 });
    this.checkPhase();
    if (this.hp <= 0) this.kill();
    return true;
  }
  checkPhase() {
    const s = this.spec, k = this.hp / this.maxHp;
    if (s.phases) for (let i = s.phases.length - 1; i >= 0; i--) {
      if (k <= s.phases[i] && this.phase < i + 2) { this.phase = i + 2; G.FX.flash = 0.5; G.FX.flashCol = '#fff'; G.Audio.sfx('roar'); G.FX.shake = 12; if (s.onPhase) s.onPhase(this, this.phase); this.co = s.brain.call(this, this); this.co.next(0); break; }
    }
  }
  kill() {
    if (!this.alive) return; this.alive = false; this.hp = 0;
    G.game.onBossDefeated(this);
  }
  onParried() { if (this.spec.parryStun !== false) { this.stagger = this.spec.parryStun || 0.9; this.teleT = 0; G.FX.text(this.x + this.w / 2, this.y - 20, '¡ATURDIDO!', '#ffe9a0'); } }
  // ---- helpers de corrutina ----
  *wait(t) { while (t > 0) { t -= yield; } }
  *tele(t) { this.teleT = t; while (this.teleT > 0) { this.teleT -= yield; } this.teleT = 0; }
  *moveTo(tx, ty, sp, eps) { eps = eps || 8; let guard = 6; while (guard > 0) { const dt = yield; guard -= dt; const dx = tx - (this.x + this.w / 2), dy = ty - (this.y + this.h / 2), d = Math.hypot(dx, dy); if (d < eps) break; const v = Math.min(sp, d / dt); this.vx = dx / d * v; this.vy = dy / d * v; this.x += this.vx * dt; this.y += this.vy * dt; if (Math.abs(dx) > 2) this.face = Math.sign(dx); } this.vx = this.vy = 0; }
  P() { return G.game.player.center(); }
  cx() { return this.x + this.w / 2; } cy() { return this.y + this.h / 2; }
  faceP() { this.face = Math.sign(this.P().x - this.cx()) || this.face; }
  shot(o) { G.game.shot(Object.assign({ from: this, dmg: this.spec.sdmg || 1 }, o)); }
  aimShot(x, y, sp, o) { const p = this.P(), d = Math.hypot(p.x - x, p.y - y) || 1; this.shot(Object.assign({ x, y, vx: (p.x - x) / d * sp, vy: (p.y - y) / d * sp, r: 8, reflect: true }, o)); }
  wave(x, dir, sp, o) { this.shot(Object.assign({ x, y: this.floorY, vx: dir * sp, vy: 0, r: 14, h: 24, kind: 'wave', noclip: 1, parryable: false, life: 3, col: '#ffe0a0' }, o)); }
  zone(o) { G.game.zones.push(Object.assign({ t: 0, warn: 0.8, dur: 0.4, dmg: this.spec.sdmg || 1 }, o)); }
  hit(box, d) { const p = G.game.player; if (G.overlap(box, p)) p.hurt(d || this.cdmg, this.cx(), { src: this }); }
  inside() { this.x = G.clamp(this.x, this.ax0, this.ax1 - this.w); this.y = G.clamp(this.y, 48, this.floorY - this.h); }
  clampX() { this.x = G.clamp(this.x, this.ax0, this.ax1 - this.w); }
  update(dt, room, p) {
    this.anim += dt; this.t += dt; if (this.flash > 0) this.flash -= dt;
    if (this.parts) for (const q of this.parts) { if (q.flash > 0) q.flash -= dt; q.t += dt; }
    if (this.stagger > 0) { this.stagger -= dt; this.vx *= 0.9; if (!this.spec.fly) { this.vy += 1600 * dt; Phys.move(this, room, dt); } return; }
    const r = this.co.next(dt);
    if (r.done) { this.co = this.spec.brain.call(this, this); this.co.next(0); }
    if (!this.spec.fly && !this.noGrav) { this.vy = Math.min(900, this.vy + 1700 * dt); const m = Phys.move(this, room, dt); this.onGround = m.ground; this.hitWall = m.hitX; }
    this.clampX();
    if (this.contact && this.vis > 0.3) {
      const boxes = this.parts ? this.parts.filter(q => q.alive && q.vis > 0.3) : [this];
      for (const b of boxes) { const cb = { x: b.x + 6, y: b.y + 6, w: b.w - 12, h: b.h - 8 }; if (G.overlap(cb, p)) p.hurt(this.cdmg, b.x + b.w / 2, { src: this }); }
    }
  }
  draw(ctx, time) {
    ctx.save();
    if (this.teleT > 0) G.glow(ctx, this.cx(), this.cy(), Math.max(this.w, this.h), 'rgba(255,70,50,1)', 0.45 + 0.25 * Math.sin(time * 30));
    if (this.flash > 0) ctx.filter = 'brightness(2.2)';
    this.spec.draw(ctx, this, time);
    ctx.restore();
    if (this.stagger > 0) { ctx.fillStyle = '#ffe9a0'; for (let i = 0; i < 4; i++) { const a = time * 6 + i * 1.6; ctx.fillRect(this.cx() + Math.cos(a) * 18 - 2, this.y - 10 + Math.sin(a) * 4, 4, 4); } }
  }
}
G.Boss = Boss;

// ---------- utilidades de dibujo ----------
function bellShape(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - w / 2, y + h); ctx.quadraticCurveTo(x - w * 0.42, y + h * 0.1, x, y); ctx.quadraticCurveTo(x + w * 0.42, y + h * 0.1, x + w / 2, y + h);
  ctx.quadraticCurveTo(x, y + h * 1.08, x - w / 2, y + h); ctx.fill(); ctx.stroke();
}
function eyes(ctx, x, y, col, s, gap) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x - (gap || 6), y, s, 0, 7); ctx.arc(x + (gap || 6), y, s, 0, 7); ctx.fill(); G.glow(ctx, x, y, s * 6, G.rgba(col, 1), 0.6); }
function mask(ctx, x, y, r, col, open) {
  ctx.fillStyle = col; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.8, r, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1a0412'; ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.2, r * 0.15, r * 0.22, 0, 0, 7); ctx.ellipse(x + r * 0.3, y - r * 0.2, r * 0.15, r * 0.22, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, y + r * 0.45, r * 0.22, r * 0.1 + r * 0.25 * (open || 0), 0, 0, 7); ctx.fill();
}

// ---------- especificaciones ----------
const SPECS = {
  // ===== MINI: EL BADAJO DESBOCADO =====
  badajo: { hp: 260, w: 52, h: 52, cdmg: 1, phases: [0.5],
    brain: function* (b) {
      while (true) {
        b.faceP(); yield* b.wait(b.phase > 1 ? 0.35 : 0.7);
        const r = Math.random();
        if (r < 0.4) { // rodar
          for (let k = 0; k < (b.phase > 1 ? 2 : 1); k++) {
            b.faceP(); yield* b.tele(0.5); b.rolling = 1; G.Audio.sfx('dash');
            let t = 0; while (t < 2.5) { const dt = yield; t += dt; b.vx = b.face * (b.phase > 1 ? 470 : 380); if (b.hitWall) { G.FX.shake = 8; G.Audio.sfx('slam'); b.vx = -b.face * 150; b.vy = -300; break; } }
            b.rolling = 0; yield* b.wait(0.4);
          }
        } else if (r < 0.75) { // salto y golpe
          yield* b.tele(0.35); const p = b.P(); b.vy = -780; b.noGrav = false;
          const tt = 1.0; b.vx = (p.x - b.cx()) / tt;
          yield* b.wait(0.15); while (!b.onGround) yield;
          b.vx = 0; G.FX.shake = 12; G.Audio.sfx('boom');
          b.wave(b.cx() - 30, -1, 260); b.wave(b.cx() + 30, 1, 260);
          if (b.phase > 1) { yield* b.wait(0.4); b.wave(b.cx(), -1, 340); b.wave(b.cx(), 1, 340); }
          yield* b.wait(0.6);
        } else { // anillos
          yield* b.tele(0.4);
          for (let i = 0; i < (b.phase > 1 ? 5 : 3); i++) { b.aimShot(b.cx(), b.cy(), 200, { kind: 'ring', r: 10, noclip: 1, life: 4, col: '#ffd36b' }); G.Audio.sfx('tele'); yield* b.wait(0.35); }
        }
        b.vx = 0;
      }
    },
    draw(ctx, b, t) {
      const cx = b.cx(), cy = b.cy(), rot = b.rolling ? t * 14 * b.face : Math.sin(t * 2) * 0.1;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
      ctx.fillStyle = '#5a5a66'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 26, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8a8a9a'; ctx.beginPath(); ctx.arc(-8, -8, 9, 0, 7); ctx.fill();
      ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 18, 0.3, 2.6); ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = '#3a3a44'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx, cy - 26); ctx.lineTo(cx - b.face * 10, cy - 50); ctx.stroke();
      eyes(ctx, cx + b.face * 4, cy - 4, '#ffb347', 3.5, 8);
    } },

  // ===== MINI: GRILLO CARCELERO =====
  grillo: { hp: 330, w: 46, h: 38, phases: [0.5],
    brain: function* (b) {
      while (true) {
        yield* b.wait(b.phase > 1 ? 0.3 : 0.6); b.faceP();
        const r = Math.random();
        if (r < 0.4) { for (let i = 0; i < 3; i++) { b.faceP(); const p = b.P(); b.vy = -520; b.vx = G.clamp((p.x - b.cx()) * 1.1, -380, 380); yield* b.wait(0.1); while (!b.onGround) yield; b.vx = 0; G.Audio.sfx('land'); yield* b.wait(0.25); } }
        else if (r < 0.7) { yield* b.tele(0.6); b.chirp = 0.6; G.Audio.sfx('tele'); b.wave(b.cx(), -1, 300, { col: '#5ff2d6' }); b.wave(b.cx(), 1, 300, { col: '#5ff2d6' }); if (b.phase > 1) { yield* b.wait(0.5); b.wave(b.cx(), -1, 300, { col: '#5ff2d6' }); b.wave(b.cx(), 1, 300, { col: '#5ff2d6' }); } yield* b.wait(0.6); }
        else { yield* b.tele(0.4); const p = b.P(); for (let i = -1; i <= 1; i++) { const tt = 0.9, vx = (p.x + i * 70 - b.cx()) / tt; b.shot({ x: b.cx(), y: b.y, vx, vy: -560, grav: 900, r: 9, kind: 'glob', col: '#cfc6b0', reflect: true }); } G.Audio.sfx('shoot'); yield* b.wait(0.8); }
      }
    },
    draw(ctx, b, t) {
      const x = b.x, y = b.y, f = b.face, cx = b.cx();
      ctx.strokeStyle = OUT; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - f * 10, y + 24); ctx.lineTo(cx - f * 26, y + 6); ctx.lineTo(cx - f * 22, y + 38); ctx.stroke();
      ctx.fillStyle = '#3c4a3a'; ctx.beginPath(); ctx.ellipse(cx, y + 24, 22, 13, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#cfc6b0'; ctx.beginPath(); ctx.ellipse(cx - f * 4, y + 19, 18, 8, f * 0.2, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2a3428'; ctx.beginPath(); ctx.arc(cx + f * 20, y + 18, 9, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + f * 24, y + 12); ctx.quadraticCurveTo(cx + f * 40, y - 20, cx + f * 50, y - 14 + Math.sin(t * 9) * 4); ctx.stroke();
      eyes(ctx, cx + f * 22, y + 16, '#5ff2d6', 2.5, 3);
      if (b.chirp > 0) { b.chirp -= 1 / 60; G.FX.ring(cx, y + 20, 10, 60, 'rgba(95,242,214,1)', 0.2, 2); }
    } },

  // ===== JEFE: EL PASTOR DE POLVO =====
  pastor: { hp: 720, w: 36, h: 84, phases: [0.5], cdmg: 1, parryStun: 1.2,
    brain: function* (b) {
      while (true) {
        yield* b.wait(b.phase > 1 ? 0.35 : 0.7); b.faceP();
        const p = b.P(), dx = p.x - b.cx(), r = Math.random();
        if (Math.abs(dx) < 170 && r < 0.6) { // barrido de cayado
          yield* b.tele(0.55); b.sweep = 0.3; G.Audio.sfx('swing');
          let t = 0; while (t < 0.3) { t += yield; b.hit({ x: b.face > 0 ? b.cx() : b.cx() - 150, y: b.y + 30, w: 150, h: 50 }, 1); } b.sweep = 0;
          if (b.phase > 1) { yield* b.wait(0.2); b.face = -b.face; yield* b.tele(0.3); b.sweep = 0.3; let t2 = 0; while (t2 < 0.3) { t2 += yield; b.hit({ x: b.face > 0 ? b.cx() : b.cx() - 150, y: b.y + 30, w: 150, h: 50 }, 1); } b.sweep = 0; }
        } else if (r < 0.75) { // ovejas de polvo
          yield* b.tele(0.6); const n = G.game.enemies.filter(e => e.alive && e.add).length;
          if (n < 3) for (let i = 0; i < 2; i++) { const e = new G.Enemy('charger', b.cx() + (i ? 60 : -60), b.floorY, 'C'); e.hp = e.maxHp = 40; e.add = 1; e.state = 'wind'; e.st = 0.8; e.face = i ? 1 : -1; G.game.enemies.push(e); G.FX.burst(e.x, e.y, 16, '#d8cfb8', 160); }
          yield* b.wait(0.6);
        } else if (r < 0.88) { // teletransporte de polvo
          b.vis = 1; for (let t = 0; t < 0.4; t += yield) b.vis = 1 - t / 0.4; b.vis = 0;
          const P = b.P(); b.x = G.clamp(P.x + (Math.random() < 0.5 ? -110 : 110) - b.w / 2, b.ax0, b.ax1 - b.w); b.faceP();
          for (let t = 0; t < 0.3; t += yield) b.vis = t / 0.3; b.vis = 1;
          yield* b.tele(0.35); b.sweep = 0.3; let t3 = 0; while (t3 < 0.3) { t3 += yield; b.hit({ x: b.face > 0 ? b.cx() : b.cx() - 150, y: b.y + 30, w: 150, h: 50 }, 1); } b.sweep = 0;
        } else { // pilares de polvo
          yield* b.tele(0.4);
          for (let i = 0; i < (b.phase > 1 ? 5 : 3); i++) { const P = b.P(); b.zone({ x: P.x - 24, y: b.floorY - 200, w: 48, h: 200, warn: 0.7, dur: 0.35, col: '#d8cfb8' }); yield* b.wait(0.45); }
        }
        if (b.phase > 1) G.game.wind = Math.sin(b.t * 0.5) * 220;
      }
    },
    onPhase(b) { G.game.cutsceneLine('pastor'); },
    draw(ctx, b, t) {
      ctx.globalAlpha = b.vis; const cx = b.cx(), y = b.y, f = b.face;
      for (let i = 0; i < 6; i++) G.glow(ctx, cx + Math.sin(t * 2 + i) * 20, y + b.h - 10 - i * 8, 24, 'rgba(216,207,184,1)', 0.15);
      ctx.fillStyle = '#7a6e58'; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 20, y + b.h); ctx.quadraticCurveTo(cx - 16, y + 30, cx, y + 18); ctx.quadraticCurveTo(cx + 16, y + 30, cx + 20, y + b.h);
      for (let i = 0; i < 5; i++) ctx.lineTo(cx + 20 - i * 10, y + b.h - 6 + Math.sin(t * 5 + i) * 5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#cfc6b0'; ctx.beginPath(); ctx.ellipse(cx + f * 2, y + 14, 11, 14, 0, 0, 7); ctx.fill(); ctx.stroke(); // cráneo de carnero
      ctx.strokeStyle = '#cfc6b0'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx - f * 8, y + 8, 8, 0, 5); ctx.stroke();
      eyes(ctx, cx + f * 4, y + 13, '#5ff2d6', 2.5, 4);
      // cayado
      const sw = b.sweep > 0 ? (0.3 - b.sweep) / 0.3 : 0; if (b.sweep > 0) b.sweep -= 1 / 60;
      const a = b.sweep > 0 ? -1.2 + sw * 2.6 : -1.4;
      ctx.save(); ctx.translate(cx + f * 12, y + 40); ctx.scale(f, 1); ctx.rotate(a);
      ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 20); ctx.lineTo(0, -70); ctx.arc(10, -70, 10, Math.PI, 0); ctx.stroke();
      ctx.strokeStyle = '#efe8d2'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
      if (b.sweep > 0) { ctx.strokeStyle = 'rgba(255,240,200,0.6)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(cx, y + 50, 120, f > 0 ? -0.8 : Math.PI - 0.6, f > 0 ? 0.6 : Math.PI + 0.8); ctx.stroke(); }
      ctx.globalAlpha = 1;
    } },

  // ===== MINI: LAS HERMANAS TAÑEDORAS =====
  hermanas: { hp: 480, w: 60, h: 60, fly: 1, contact: true,
    init(b) { b.parts = [new Part(b, 240, 34, 40), new Part(b, 240, 34, 40)]; b.parts[0].x = b.ax0 + 200; b.parts[1].x = b.ax1 - 240; b.parts.forEach(p => p.y = b.floorY - 220); b.cols = ['#ff7ab8', '#ffd36b']; },
    brain: function* (b) {
      const home = i => ({ x: i ? b.ax1 - 220 : b.ax0 + 220, y: b.floorY - 230 });
      while (true) {
        const alive = b.parts.filter(p => p.alive), rage = alive.length === 1;
        // flotar
        for (let t = 0; t < (rage ? 0.5 : 1.0);) { const dt = yield; t += dt; b.parts.forEach((p, i) => { if (!p.alive) return; const h = home(i); p.x += (h.x + Math.sin(b.t * 1.4 + i * 3) * 120 - p.x) * dt * 2; p.y += (h.y + Math.sin(b.t * 2 + i) * 30 - p.y) * dt * 2; p.face = Math.sign(b.P().x - p.x) || 1; }); }
        const diver = alive[Math.floor(Math.random() * alive.length)], other = alive.find(p => p !== diver);
        // picado
        diver.teleT = 0.6; for (let t = 0; t < 0.6; t += yield) diver.teleT = 0.6 - t;
        const P = b.P(), sx = diver.x, sy = diver.y, tx = P.x - diver.w / 2, ty = b.floorY - diver.h;
        G.Audio.sfx('dash');
        for (let t = 0; t < 0.45;) { const dt = yield; t += dt; const k = t / 0.45; diver.x = G.lerp(sx, tx, k); diver.y = G.lerp(sy, ty, k * k); if (other && Math.random() < dt * 3) b.aimShot(other.x + 17, other.y + 20, 210, { kind: 'ring', r: 9, noclip: 1, life: 4, col: '#ffd36b' }); }
        G.FX.shake = 6; G.Audio.sfx('slam'); b.wave(diver.x + 17, -1, 250, { col: '#ff7ab8' }); b.wave(diver.x + 17, 1, 250, { col: '#ff7ab8' });
        yield* b.wait(rage ? 0.4 : 0.8);
        if (rage) { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.shot({ x: diver.x + 17, y: diver.y + 20, vx: Math.cos(a) * 180, vy: Math.sin(a) * 180, r: 8, kind: 'ring', noclip: 1, life: 3, col: '#ffd36b', reflect: true }); } yield* b.wait(0.4); }
      }
    },
    draw(ctx, b, t) {
      b.parts.forEach((p, i) => {
        if (!p.alive) return; const cx = p.x + p.w / 2, y = p.y;
        if (p.teleT > 0) G.glow(ctx, cx, y + 20, 50, 'rgba(255,70,50,1)', 0.6);
        ctx.save(); if (p.flash > 0) ctx.filter = 'brightness(2.2)';
        ctx.fillStyle = G.rgba(b.cols[i], 0.5); ctx.strokeStyle = OUT; ctx.lineWidth = 2;
        const fl = Math.sin(t * 16 + i) * 10;
        ctx.beginPath(); ctx.ellipse(cx - 16, y + 12 - fl * 0.4, 16, 6 + fl * 0.3, -0.5, 0, 7); ctx.ellipse(cx + 16, y + 12 - fl * 0.4, 16, 6 + fl * 0.3, 0.5, 0, 7); ctx.fill(); ctx.stroke();
        bellShape(ctx, cx, y + 4, 30, 34, b.cols[i]);
        ctx.fillStyle = '#3a1a2a'; ctx.beginPath(); ctx.arc(cx, y + 12, 6, 0, 7); ctx.fill();
        eyes(ctx, cx, y + 12, '#ffffff', 1.6, 2.5);
        ctx.restore();
      });
    } },

  // ===== JEFE: LA REINA LIQUEN =====
  reina: { hp: 900, w: 90, h: 110, fly: 1, phases: [0.5], sdmg: 1, parryStun: 1.0,
    init(b) { b.y = b.floorY - 420; },
    brain: function* (b) {
      while (true) {
        const hx = G.clamp(b.P().x, b.ax0 + 200, b.ax1 - 200), hy = b.floorY - (b.phase > 1 ? 300 : 380);
        yield* b.moveTo(hx, hy, 160);
        const r = Math.random();
        if (r < 0.35) { // esporas
          yield* b.tele(0.5);
          for (let k = 0; k < (b.phase > 1 ? 2 : 1); k++) { for (let i = -2; i <= 2; i++) b.shot({ x: b.cx(), y: b.cy() + 30, vx: i * 110, vy: -300, grav: 520, r: 8, kind: 'glob', col: '#ff7ab8', reflect: true }); G.Audio.sfx('shoot'); yield* b.wait(0.6); }
        } else if (r < 0.65) { // raíces
          yield* b.tele(0.4);
          for (let i = 0; i < (b.phase > 1 ? 6 : 4); i++) { const P = b.P(); b.zone({ x: P.x - 30, y: b.floorY - 130, w: 60, h: 130, warn: 0.65, dur: 0.4, col: '#6aa84f', draw: rootDraw }); yield* b.wait(0.4); }
        } else if (r < 0.85) { // bajar la cabeza (vulnerable) y latigazo horizontal
          yield* b.moveTo(b.cx(), b.floorY - 170, 260);
          yield* b.tele(0.6);
          const hgt = Math.random() < 0.5 ? 0 : 1;
          b.zone({ x: b.ax0, y: hgt ? b.floorY - 150 : b.floorY - 60, w: b.ax1 - b.ax0, h: hgt ? 60 : 60, warn: 0.75, dur: 0.35, col: '#8fe38a' });
          yield* b.wait(1.6);
        } else if (b.phase > 1) { // embestida
          yield* b.moveTo(b.ax0 + 120, b.floorY - 120, 400); yield* b.tele(0.5); G.Audio.sfx('dash');
          yield* b.moveTo(b.ax1 - 120, b.floorY - 120, 650);
        } else yield* b.wait(0.5);
      }
    },
    draw(ctx, b, t) {
      const cx = b.cx(), y = b.y;
      ctx.strokeStyle = '#2a4a2a'; ctx.lineWidth = 6;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(cx + i * 18, y); ctx.quadraticCurveTo(cx + i * 40, y - 200, cx + i * 60, y - 600); ctx.stroke(); }
      ctx.fillStyle = '#4c6b52'; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.sin(t + i) * 0.1; ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * 40, y + 55 + Math.sin(a) * 40, 30, 12, a, 0, 7); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = '#ff7ab8'; ctx.beginPath(); ctx.arc(cx, y + 55, 34, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd1e6'; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + t; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 20, y + 55 + Math.sin(a) * 20, 6, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#e8f0d0'; ctx.beginPath(); ctx.ellipse(cx, y + 55, 14, 18, 0, 0, 7); ctx.fill(); ctx.stroke();
      eyes(ctx, cx, y + 50, '#8fe38a', 3, 6);
      ctx.fillStyle = '#ffd36b'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(cx - 20 + i * 10, y + 30); ctx.lineTo(cx - 16 + i * 10, y + 16); ctx.lineTo(cx - 12 + i * 10, y + 30); ctx.fill(); }
    } },

  // ===== MINI: CANGREJO RELICARIO =====
  cangrejo: { hp: 380, w: 74, h: 44, parryStun: 2.0,
    block(b, src, dir) { const sx = src.center ? src.center().x : src.x; return Math.sign(sx - b.cx()) === b.face && b.stagger <= 0 && !b.dazed; },
    brain: function* (b) {
      while (true) {
        b.dazed = 0; yield* b.wait(0.5); b.faceP();
        const r = Math.random(), dx = Math.abs(b.P().x - b.cx());
        if (dx < 130 && r < 0.6) { yield* b.tele(0.55); b.snap = 0.25; G.Audio.sfx('swing'); for (let t = 0; t < 0.25; t += yield) b.hit({ x: b.face > 0 ? b.cx() + 20 : b.cx() - 110, y: b.y, w: 90, h: 44 }, 1); b.snap = 0; yield* b.wait(0.3); }
        else if (r < 0.8) { yield* b.tele(0.6); G.Audio.sfx('dash'); let t = 0; while (t < 3) { t += yield; b.vx = b.face * 420; if (b.hitWall) { b.vx = 0; G.FX.shake = 10; G.Audio.sfx('slam'); b.dazed = 1; G.FX.text(b.cx(), b.y - 20, '¡ATURDIDO!', '#ffe9a0'); yield* b.wait(2.0); break; } } b.vx = 0; }
        else { yield* b.tele(0.4); for (let i = 0; i < 3; i++) { const P = b.P(); b.shot({ x: b.cx(), y: b.y, vx: (P.x - b.cx()) / 0.9 + (i - 1) * 60, vy: -520, grav: 800, r: 8, kind: 'glob', col: '#bfe9ff', reflect: true }); } G.Audio.sfx('shoot'); yield* b.wait(0.7); }
      }
    },
    draw(ctx, b, t) {
      const cx = b.cx(), y = b.y, f = b.face;
      ctx.strokeStyle = OUT; ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) { const lx = cx - 26 + i * 17; ctx.beginPath(); ctx.moveTo(lx, y + 30); ctx.lineTo(lx - 6 + Math.sin(t * (Math.abs(b.vx) > 10 ? 25 : 3) + i) * 4, y + 44); ctx.stroke(); }
      ctx.fillStyle = '#8ea3b5'; ctx.beginPath(); ctx.ellipse(cx, y + 26, 36, 18, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      // reliquias
      ctx.fillStyle = '#ffd36b'; ctx.beginPath(); bellShape(ctx, cx - 10, y - 4, 16, 18, '#c9a24a'); ctx.fillStyle = '#dfe7ee'; ctx.fillRect(cx + 4, y - 2, 10, 14); ctx.strokeRect(cx + 4, y - 2, 10, 14);
      // pinza frontal (escudo)
      const sn = b.snap > 0 ? 18 : 0; if (b.snap > 0) b.snap -= 1 / 60;
      ctx.fillStyle = '#dfe7ee'; ctx.beginPath(); ctx.ellipse(cx + f * (38 + sn), y + 20, 16, 14, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + f * (44 + sn), y + 20); ctx.lineTo(cx + f * (58 + sn), y + 14); ctx.stroke();
      eyes(ctx, cx + f * 20, y + 6, b.dazed ? '#ffe9a0' : '#4fc4ff', 2.5, 5);
    } },

  // ===== JEFE: PATA CIEGA =====
  pata: { hp: 1000, w: 70, h: 120, phases: [0.5], cdmg: 1, sdmg: 1, parryStun: false,
    arena(b, gen) { b.ax0 = 23 * TILE; },
    init(b) { b.under = 1; b.vuln = false; b.vis = 0; b.noGrav = true; b.y = b.floorY + 10; },
    brain: function* (b) {
      while (true) {
        b.under = 1; b.vuln = false; b.vis = 0; b.y = b.floorY + 10; b.noGrav = true;
        yield* b.wait(b.phase > 1 ? 0.5 : 0.9);
        const P = b.P(); b.x = G.clamp(P.x - b.w / 2, b.ax0, b.ax1 - b.w);
        // aviso de arena
        for (let t = 0; t < 0.8;) { t += yield; if (Math.random() < 0.6) G.FX.burst(b.cx() + (Math.random() - 0.5) * 60, b.floorY, 2, '#f2e9dc', 160, { dir: -Math.PI / 2, spread: 0.8 }); }
        const r = Math.random();
        if (r < 0.5) { // erupción y permanecer (vulnerable)
          b.vis = 1; b.vuln = true; G.Audio.sfx('roar'); G.FX.shake = 10;
          for (let t = 0; t < 0.3;) { const dt = yield; t += dt; b.y = G.lerp(b.floorY + 10, b.floorY - b.h, t / 0.3); b.hit({ x: b.x, y: b.y, w: b.w, h: b.h }, 1); }
          b.contact = true;
          for (let i = 0; i < (b.phase > 1 ? 3 : 2); i++) { yield* b.wait(0.7); b.faceP(); for (let k = -1; k <= 1; k++) b.aimShot(b.cx(), b.y + 20, 230 + k * 0, { kind: 'glob', r: 9, col: '#f2e9dc', reflect: true, vy: undefined }); G.Audio.sfx('shoot'); }
          yield* b.wait(0.9);
          for (let t = 0; t < 0.4;) { const dt = yield; t += dt; b.y = G.lerp(b.floorY - b.h, b.floorY + 10, t / 0.4); }
        } else { // salto en arco
          const n = b.phase > 1 ? 2 : 1;
          for (let k = 0; k < n; k++) {
            const P2 = b.P(); const dir = Math.sign(P2.x - b.cx()) || 1; const sx = b.x, ex = G.clamp(sx + dir * 420, b.ax0, b.ax1 - b.w);
            b.vis = 1; b.vuln = true; G.Audio.sfx('roar');
            for (let t = 0; t < 1.1;) { const dt = yield; t += dt; const kk = t / 1.1; b.x = G.lerp(sx, ex, kk); b.y = b.floorY - b.h * 0.5 - Math.sin(kk * Math.PI) * 260; b.arc = kk; }
            b.arc = 0; G.FX.shake = 12; G.Audio.sfx('boom'); b.wave(b.cx(), -1, 280); b.wave(b.cx(), 1, 280);
            b.y = b.floorY + 10; b.vis = 0; b.vuln = false; yield* b.wait(0.4);
          }
        }
      }
    },
    draw(ctx, b, t) {
      if (b.vis <= 0) return;
      const cx = b.cx(), y = b.y, f = b.face;
      ctx.save(); ctx.beginPath(); ctx.rect(b.x - 200, y - 400, b.w + 400, b.floorY - y + 400); ctx.clip();
      ctx.fillStyle = '#c9b8a0'; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
      for (let i = 4; i >= 0; i--) { ctx.beginPath(); ctx.ellipse(cx + Math.sin(t * 3 + i) * 6, y + 30 + i * 26, 34 - i * 2, 18, 0, 0, 7); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = '#e8dcc8'; ctx.beginPath(); ctx.ellipse(cx, y + 18, 36, 28, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3a0a10'; ctx.beginPath(); ctx.ellipse(cx, y + 10, 22, 10 + Math.sin(t * 6) * 4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffffff'; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 20, y + 10 + Math.sin(a) * 9); ctx.lineTo(cx + Math.cos(a) * 12, y + 10 + Math.sin(a) * 5); ctx.lineTo(cx + Math.cos(a + 0.3) * 20, y + 10 + Math.sin(a + 0.3) * 9); ctx.fill(); }
      ctx.restore();
    } },

  // ===== MINI: ANGUILA DE VIDRIO =====
  anguila: { hp: 440, w: 40, h: 40, fly: 1, cdmg: 1,
    init(b) { b.segs = Array.from({ length: 10 }, () => ({ x: b.cx(), y: b.cy() })); b.y = b.floorY - 200; },
    brain: function* (b) {
      while (true) {
        let t = 0; const dur = 1.6 + Math.random();
        while (t < dur) { const dt = yield; t += dt; const P = b.P(); const tx = P.x + Math.cos(b.t * 1.4) * 200, ty = b.floorY - 170 + Math.sin(b.t * 2.1) * 90; b.vx += ((tx - b.cx()) * 2 - b.vx) * dt * 2; b.vy += ((ty - b.cy()) * 2 - b.vy) * dt * 2; b.x += b.vx * dt; b.y += b.vy * dt; b.inside(); b.face = Math.sign(b.vx) || 1; }
        const r = Math.random();
        if (r < 0.55) { b.glowT = 1; yield* b.tele(0.55); const P = b.P(), d = Math.hypot(P.x - b.cx(), P.y - b.cy()) || 1; b.vx = (P.x - b.cx()) / d * 620; b.vy = (P.y - b.cy()) / d * 620; G.Audio.sfx('dash'); for (let t2 = 0; t2 < 0.55;) { const dt = yield; t2 += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.inside(); } b.glowT = 0; }
        else { b.glowT = 1; yield* b.tele(0.4); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + b.t; b.shot({ x: b.cx(), y: b.cy(), vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, r: 7, kind: 'orb', col: '#bff6ff', reflect: true, noclip: 1, life: 3 }); } G.Audio.sfx('tele'); yield* b.wait(0.5); b.glowT = 0; }
      }
    },
    draw(ctx, b, t) {
      const vis = G.game.echoT > 0 || b.glowT ? 1 : 0.14 + 0.06 * Math.sin(t * 5);
      b.vis = 1; // siempre golpeable, pero apenas visible
      let px = b.cx(), py = b.cy();
      for (const s of b.segs) { s.x += (px - s.x) * 0.35; s.y += (py - s.y) * 0.35; px = s.x; py = s.y; }
      ctx.globalAlpha = vis;
      for (let i = b.segs.length - 1; i >= 0; i--) { const s = b.segs[i]; ctx.fillStyle = 'rgba(190,246,255,0.55)'; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(s.x, s.y, 16 - i * 1.1, 0, 7); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = 'rgba(220,250,255,0.8)'; ctx.beginPath(); ctx.ellipse(b.cx(), b.cy(), 22, 16, Math.atan2(b.vy, b.vx), 0, 7); ctx.fill(); ctx.stroke();
      eyes(ctx, b.cx() + b.face * 6, b.cy() - 3, '#ff6ad5', 3, 5);
      ctx.globalAlpha = 1;
    } },

  // ===== JEFE: EL CORO =====
  coro: { hp: 1050, w: 100, h: 100, fly: 1, phases: [0.34], cdmg: 1, sdmg: 1,
    arena(b, gen) { b.ax0 = 15 * TILE; b.ax1 = gen.W * TILE - 15 * TILE; },
    init(b) { b.parts = [0, 1, 2].map(() => new Part(b, 230, 44, 52)); b.extraHp = 360; b.parts.forEach((p, i) => { p.x = b.ax0 + 300 + i * 400; p.y = b.floorY - 260; }); b.cols = ['#ff6ad5', '#ffd36b', '#7fd8ff']; b.merged = null; },
    onPhase(b) { },
    brain: function* (b) {
      while (true) {
        const alive = b.parts.filter(p => p.alive);
        if (!alive.length) {
          // fase final: máscara fusionada
          if (!b.merged) { b.merged = new Part(b, b.extraHp, 80, 90); b.extraHp = 0; b.merged.x = G.clamp(b.P().x, b.ax0 + 100, b.ax1 - 180); b.merged.y = b.floorY - 300; b.parts.push(b.merged); G.FX.flash = 0.6; G.Audio.sfx('roar'); G.game.cutsceneLine('coro'); }
          const m = b.merged;
          for (let t = 0; t < 1;) { const dt = yield; t += dt; m.x += (G.clamp(b.P().x - 40, b.ax0, b.ax1 - 80) - m.x) * dt * 1.5; m.y = b.floorY - 280 + Math.sin(b.t * 2) * 30; }
          const r = Math.random();
          if (r < 0.4) { m.teleT = 0.5; yield* b.wait(0.5); m.teleT = 0; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.shot({ x: m.x + 40, y: m.y + 45, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, r: 9, kind: 'ring', col: '#ff6ad5', reflect: true, noclip: 1, life: 4 }); } G.Audio.sfx('canto'); }
          else if (r < 0.75) { for (let i = 0; i < 4; i++) { const P = b.P(); b.zone({ x: P.x - 28, y: 0, w: 56, h: b.floorY, warn: 0.6, dur: 0.3, col: '#ffe9ff' }); yield* b.wait(0.35); } }
          else { m.teleT = 0.5; yield* b.wait(0.5); m.teleT = 0; const P = b.P(), sx = m.x, sy = m.y; G.Audio.sfx('dash'); for (let t = 0; t < 0.5;) { const dt = yield; t += dt; m.x = G.lerp(sx, P.x - 40, t / 0.5); m.y = G.lerp(sy, b.floorY - 90, t / 0.5); } G.FX.shake = 8; b.wave(m.x + 40, -1, 300); b.wave(m.x + 40, 1, 300); yield* b.wait(0.5); }
          continue;
        }
        for (let t = 0; t < 0.9;) { const dt = yield; t += dt; alive.forEach((p, i) => { const P = b.P(); const tx = G.clamp(P.x + (i - 1) * 170 - 22, b.ax0, b.ax1 - 44), ty = b.floorY - 250 + Math.sin(b.t * 2 + i * 2) * 40; p.x += (tx - p.x) * dt * 1.6; p.y += (ty - p.y) * dt * 1.6; }); }
        const singer = alive[Math.floor(Math.random() * alive.length)], idx = b.parts.indexOf(singer);
        singer.teleT = 0.55; for (let t = 0; t < 0.55; t += yield) singer.teleT = 0.55 - t; singer.teleT = 0;
        if (idx === 0) { for (let i = 0; i < 3; i++) { b.aimShot(singer.x + 22, singer.y + 30, 230, { kind: 'ring', r: 10, noclip: 1, life: 4, col: b.cols[0] }); yield* b.wait(0.25); } }
        else if (idx === 1) { const P = b.P(), sx = singer.x, sy = singer.y; G.Audio.sfx('dash'); for (let t = 0; t < 0.45;) { const dt = yield; t += dt; singer.x = G.lerp(sx, P.x - 22, t / 0.45); singer.y = G.lerp(sy, b.floorY - 52, (t / 0.45) ** 2); } G.FX.shake = 6; b.wave(singer.x + 22, -1, 260, { col: b.cols[1] }); b.wave(singer.x + 22, 1, 260, { col: b.cols[1] }); yield* b.wait(0.4); }
        else { for (let i = 0; i < 3; i++) { const P = b.P(); b.zone({ x: P.x - 26, y: 0, w: 52, h: b.floorY, warn: 0.7, dur: 0.3, col: '#bff0ff' }); yield* b.wait(0.4); } }
      }
    },
    draw(ctx, b, t) {
      b.parts.forEach((p, i) => {
        if (!p.alive) return; const cx = p.x + p.w / 2, cy = p.y + p.h / 2, big = p === b.merged;
        if (p.teleT > 0) G.glow(ctx, cx, cy, 60, 'rgba(255,70,50,1)', 0.6);
        ctx.save(); if (p.flash > 0) ctx.filter = 'brightness(2.2)';
        G.glow(ctx, cx, cy, big ? 90 : 50, G.rgba(big ? '#ff6ad5' : b.cols[i], 1), 0.35);
        ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(cx - 14 + k * 14, cy + (big ? 40 : 24)); ctx.quadraticCurveTo(cx - 14 + k * 14 + Math.sin(t * 3 + k) * 10, cy + 60, cx - 14 + k * 14, cy + (big ? 110 : 70)); ctx.stroke(); }
        mask(ctx, cx, cy, big ? 44 : 26, big ? '#f6e8ff' : '#f3ead8', 0.5 + 0.5 * Math.sin(t * 6 + i));
        ctx.fillStyle = big ? '#ff6ad5' : b.cols[i]; ctx.fillRect(cx - (big ? 30 : 18), cy - (big ? 46 : 28), big ? 60 : 36, 5);
        ctx.restore();
      });
    } },

  // ===== MINI: EL CENTINELA MUDO =====
  centinela: { hp: 620, w: 34, h: 60, parryStun: 1.4, cdmg: 1,
    block(b, src, dir) { const sx = src.center ? src.center().x : src.x; return b.guard && Math.sign(sx - b.cx()) === b.face; },
    brain: function* (b) {
      while (true) {
        b.guard = 1; b.faceP();
        for (let t = 0; t < 0.9;) { const dt = yield; t += dt; b.faceP(); const dx = b.P().x - b.cx(); b.vx = Math.abs(dx) > 70 ? b.face * 120 : 0; }
        b.vx = 0; b.guard = 0;
        const r = Math.random();
        if (r < 0.45) { // combo de 3 tajos (todos parables)
          for (let i = 0; i < 3; i++) { b.faceP(); yield* b.tele(i === 0 ? 0.5 : 0.3); b.slash = 0.18; b.vx = b.face * 200; G.Audio.sfx('swing'); for (let t = 0; t < 0.18; t += yield) b.hit({ x: b.face > 0 ? b.cx() : b.cx() - 80, y: b.y + 10, w: 80, h: 40 }, 1); b.slash = 0; b.vx = 0; yield* b.wait(0.12); }
        } else if (r < 0.7) { // estocada larga
          b.faceP(); yield* b.tele(0.6); G.Audio.sfx('dash'); b.slash = 0.35; for (let t = 0; t < 0.35;) { const dt = yield; t += dt; b.vx = b.face * 560; b.hit({ x: b.face > 0 ? b.cx() : b.cx() - 70, y: b.y + 20, w: 70, h: 24 }, 1); } b.slash = 0; b.vx = 0; yield* b.wait(0.5);
        } else if (r < 0.85) { // salto y golpe de suelo
          yield* b.tele(0.3); b.vy = -700; const P = b.P(); b.vx = (P.x - b.cx()) / 0.85; yield* b.wait(0.1); while (!b.onGround) yield; b.vx = 0; G.FX.shake = 10; G.Audio.sfx('boom'); b.wave(b.cx(), -1, 300, { col: '#d4c4ff' }); b.wave(b.cx(), 1, 300, { col: '#d4c4ff' }); yield* b.wait(0.6);
        } else { b.guard = 1; yield* b.wait(1.4); }
      }
    },
    draw(ctx, b, t) {
      const cx = b.cx(), y = b.y, f = b.face;
      ctx.fillStyle = '#4a4070'; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
      ctx.fillRect(cx - 10, y + 40, 8, 20); ctx.fillRect(cx + 2, y + 40, 8, 20); ctx.strokeRect(cx - 10, y + 40, 8, 20); ctx.strokeRect(cx + 2, y + 40, 8, 20);
      ctx.beginPath(); ctx.moveTo(cx - 16, y + 14); ctx.lineTo(cx + 16, y + 14); ctx.lineTo(cx + 12, y + 44); ctx.lineTo(cx - 12, y + 44); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d4c4ff'; ctx.beginPath(); ctx.ellipse(cx, y + 6, 11, 13, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0c0a1a'; ctx.fillRect(cx - 8, y + 4, 16, 3); // sin boca: solo visor
      // espada
      const sw = b.slash > 0 ? 1 : 0; if (b.slash > 0) b.slash -= 1 / 60;
      ctx.save(); ctx.translate(cx + f * 14, y + 26); ctx.rotate(f > 0 ? (sw ? 0 : -0.9) : (sw ? Math.PI : Math.PI + 0.9));
      ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(56, 0); ctx.stroke(); ctx.strokeStyle = '#e9dcff'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
      if (b.guard) { ctx.fillStyle = '#c9a24a'; ctx.strokeStyle = OUT; ctx.beginPath(); ctx.ellipse(cx + f * 18, y + 28, 7, 18, 0, 0, 7); ctx.fill(); ctx.stroke(); }
      if (sw) { ctx.strokeStyle = 'rgba(230,220,255,0.7)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, y + 26, 62, f > 0 ? -0.6 : Math.PI - 0.6, f > 0 ? 0.6 : Math.PI + 0.6); ctx.stroke(); }
    } },

  // ===== JEFE: ARCHICAMPANERA OYAMÁ =====
  oyama: { hp: 1100, w: 26, h: 54, phases: [0.5], parryStun: 1.1, cdmg: 1, sdmg: 1,
    brain: function* (b) { yield* oyamaBrain(b, 1); },
    draw(ctx, b, t) { drawOyama(ctx, b, t); } },

  // ===== FINAL: LA CAMPANA ROTA =====
  campana: { hp: 1900, w: 150, h: 160, fly: 1, phases: [0.66, 0.33], cdmg: 2, sdmg: 1, parryStun: 0.8,
    init(b) { b.y = b.floorY - 480; b.swing = 0; b.orbit = []; },
    onPhase(b, ph) {
      if (ph === 2) G.game.cutsceneLine('campana_p2');
      if (ph === 3) { G.game.cutsceneLine('campana_p3'); b.spec = Object.assign({}, b.spec, { fly: 0 }); b.w = 26; b.h = 54; b.x = b.cx() - 13; b.y = b.floorY - 200; b.oya = 1; b.cdmg = 1; b.parryStun = 1.0; }
    },
    brain: function* (b) {
      if (b.phase === 3) { yield* oyamaBrain(b, 2); return; }
      while (true) {
        // balanceo
        const cxm = (b.ax0 + b.ax1) / 2;
        let t = 0; const dur = 2.2;
        while (t < dur) { const dt = yield; t += dt; const P = b.P(); b.x += (G.clamp(P.x, b.ax0 + 160, b.ax1 - 160) - b.cx()) * dt * 1.2; b.y = b.floorY - 470 + Math.sin(b.t * 1.5) * 20; b.swing = Math.sin(b.t * 2.4) * 0.25; }
        const r = Math.random();
        if (r < 0.3) { // tañido: anillo de ondas
          yield* b.tele(0.7); G.Audio.sfx('canto'); G.FX.shake = 10; G.FX.ring(b.cx(), b.cy() + 40, 20, 300, 'rgba(255,207,107,1)', 0.6, 8);
          const n = b.phase > 1 ? 16 : 12; for (let i = 0; i < n; i++) { const a = Math.PI * (0.05 + 0.9 * i / (n - 1)); b.shot({ x: b.cx(), y: b.cy() + 60, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210, r: 10, kind: 'ring', col: '#ffcf6b', reflect: true, noclip: 1, life: 5 }); }
        } else if (r < 0.55) { // caída de fragmentos
          yield* b.tele(0.4);
          for (let i = 0; i < (b.phase > 1 ? 7 : 5); i++) { const P = b.P(); const x = P.x + (Math.random() - 0.5) * 200; b.zone({ x: x - 20, y: b.floorY - 240, w: 40, h: 240, warn: 0.65, dur: 0.3, col: '#ffcf6b' }); yield* b.wait(0.28); }
        } else if (r < 0.8) { // golpe de campana: baja y aplasta
          const P = b.P(); yield* b.moveTo(G.clamp(P.x, b.ax0 + 100, b.ax1 - 100), b.floorY - 400, 500); yield* b.tele(0.55);
          G.Audio.sfx('dash'); const sy = b.y; for (let t2 = 0; t2 < 0.35;) { const dt = yield; t2 += dt; b.y = G.lerp(sy, b.floorY - b.h, (t2 / 0.35) ** 2); }
          G.FX.shake = 16; G.Audio.sfx('boom'); b.wave(b.cx() - 60, -1, 320, { col: '#ffcf6b' }); b.wave(b.cx() + 60, 1, 320, { col: '#ffcf6b' });
          b.low = 1; yield* b.wait(b.phase > 1 ? 1.2 : 1.8); b.low = 0; // vulnerable abajo
          yield* b.moveTo(b.cx(), b.floorY - 470 + b.h / 2, 300);
        } else if (b.phase > 1) { // rayos que persiguen
          for (let i = 0; i < 5; i++) { const P = b.P(); b.zone({ x: P.x - 30, y: 0, w: 60, h: b.floorY, warn: 0.55, dur: 0.3, col: '#ff9a4a' }); yield* b.wait(0.3); }
        }
        if (b.phase > 1 && Math.random() < 0.5) { // fragmentos orbitales
          for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.shot({ x: b.cx() + Math.cos(a) * 120, y: b.cy() + Math.sin(a) * 120, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, r: 9, kind: 'orb', col: '#ff9a4a', reflect: true, noclip: 1, life: 4 }); }
        }
      }
    },
    draw(ctx, b, t) {
      if (b.oya) { drawOyama(ctx, b, t, true); return; }
      const cx = b.cx(), y = b.y;
      ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx, y - 600); ctx.stroke();
      ctx.save(); ctx.translate(cx, y); ctx.rotate(b.swing || 0);
      G.glow(ctx, 0, 90, 160, 'rgba(255,150,60,1)', 0.35 + 0.1 * Math.sin(t * 4));
      bellShape(ctx, 0, 0, 150, 150, '#b8862e');
      ctx.strokeStyle = '#3a0a0a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-20, 20); ctx.lineTo(10, 60); ctx.lineTo(-10, 100); ctx.lineTo(25, 140); ctx.moveTo(40, 40); ctx.lineTo(55, 90); ctx.stroke();
      ctx.strokeStyle = '#ffcf6b'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#ffd36b'; ctx.beginPath(); ctx.ellipse(0, 70, 20, 26, 0, 0, 7); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke(); // máscara de Oyamá
      ctx.fillStyle = '#1a0806'; ctx.fillRect(-12, 64, 9, 4); ctx.fillRect(3, 64, 9, 4);
      ctx.fillStyle = '#5a3a1a'; ctx.beginPath(); ctx.arc(0, 152, 16, 0, 7); ctx.fill(); ctx.stroke();
      ctx.restore();
    } }
};

function rootDraw(ctx, z) {
  ctx.fillStyle = '#4c6b52'; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) { const x = z.x + 10 + i * 20; ctx.beginPath(); ctx.moveTo(x - 8, z.y + z.h); ctx.quadraticCurveTo(x - 10, z.y + 30, x, z.y); ctx.quadraticCurveTo(x + 10, z.y + 30, x + 8, z.y + z.h); ctx.fill(); ctx.stroke(); }
}

function* oyamaBrain(b, mode) {
  while (true) {
    const fast = b.phase > 1 || mode === 2;
    b.faceP(); yield* b.wait(fast ? 0.3 : 0.55);
    const r = Math.random(), P = b.P(), dx = P.x - b.cx();
    if (r < 0.35) { // tajo en carrera
      yield* b.tele(fast ? 0.3 : 0.42); G.Audio.sfx('dash'); b.slash = 0.3;
      for (let t = 0; t < 0.3;) { const dt = yield; t += dt; b.vx = b.face * 620; b.hit({ x: b.face > 0 ? b.cx() : b.cx() - 70, y: b.y, w: 70, h: 54 }, 1); } b.vx = 0; b.slash = 0;
      if (fast) { b.faceP(); yield* b.tele(0.25); b.slash = 0.3; for (let t = 0; t < 0.3;) { const dt = yield; t += dt; b.vx = b.face * 620; b.hit({ x: b.face > 0 ? b.cx() : b.cx() - 70, y: b.y, w: 70, h: 54 }, 1); } b.vx = 0; b.slash = 0; }
    } else if (r < 0.6) { // abanico de tañidos
      yield* b.tele(0.4); const n = fast ? 5 : 3;
      for (let i = 0; i < n; i++) { const a = Math.atan2(P.y - b.cy(), dx) + (i - (n - 1) / 2) * 0.25; b.shot({ x: b.cx(), y: b.cy(), vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, r: 9, kind: 'ring', col: '#ffd36b', reflect: true, noclip: 1, life: 4 }); }
      G.Audio.sfx('canto'); yield* b.wait(0.4);
    } else if (r < 0.82) { // teletransporte y caída
      G.Audio.sfx('tele'); for (let t = 0; t < 0.25; t += yield) b.vis = 1 - t / 0.25;
      b.x = G.clamp(P.x - b.w / 2, b.ax0, b.ax1 - b.w); b.y = b.floorY - 300; b.vy = 0; b.noGrav = true;
      b.zone({ x: b.x - 30, y: b.floorY - 120, w: b.w + 60, h: 120, warn: 0.6, dur: 0.25, col: '#ffd36b' });
      for (let t = 0; t < 0.3; t += yield) b.vis = t / 0.3; b.vis = 1; yield* b.wait(0.3);
      b.noGrav = false; b.vy = 900; yield* b.wait(0.1); while (!b.onGround) yield; G.FX.shake = 10; G.Audio.sfx('boom');
      if (fast) { b.wave(b.cx(), -1, 300, { col: '#ffd36b' }); b.wave(b.cx(), 1, 300, { col: '#ffd36b' }); }
      yield* b.wait(0.35);
    } else if (fast) { // explosión de silencio
      yield* b.tele(0.6); G.FX.ring(b.cx(), b.cy(), 10, 200, 'rgba(180,140,255,1)', 0.5, 6);
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; b.shot({ x: b.cx(), y: b.cy(), vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, r: 8, kind: 'orb', col: '#c9a0ff', reflect: true, noclip: 1, life: 3 }); }
      G.Audio.sfx('canto'); yield* b.wait(0.5);
    } else yield* b.wait(0.3);
  }
}
function drawOyama(ctx, b, t, broken) {
  ctx.globalAlpha = b.vis; const cx = b.cx(), y = b.y, f = b.face;
  G.glow(ctx, cx, y + 26, 50, broken ? 'rgba(255,120,60,1)' : 'rgba(255,211,107,1)', 0.3);
  ctx.fillStyle = broken ? '#5a1a16' : '#4a2a6a'; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx - 14, y + 54); ctx.lineTo(cx - 8, y + 14); ctx.lineTo(cx + 8, y + 14); ctx.lineTo(cx + 14, y + 54); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffd36b'; ctx.fillRect(cx - 9, y + 26, 18, 3);
  ctx.beginPath(); ctx.ellipse(cx, y + 8, 9, 11, 0, 0, 7); ctx.fill(); ctx.stroke(); // máscara dorada
  ctx.beginPath(); ctx.moveTo(cx - 12, y + 2); ctx.lineTo(cx, y - 12); ctx.lineTo(cx + 12, y + 2); ctx.fill(); ctx.stroke(); // tocado
  ctx.fillStyle = '#1a0806'; ctx.fillRect(cx + f * 2 - 5, y + 6, 10, 2.5);
  if (broken) { ctx.strokeStyle = '#ff9a4a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx - 4, y - 2); ctx.lineTo(cx + 1, y + 8); ctx.lineTo(cx - 2, y + 16); ctx.stroke(); }
  const sw = b.slash > 0; if (b.slash > 0) b.slash -= 1 / 60;
  ctx.save(); ctx.translate(cx + f * 10, y + 28); ctx.rotate(f > 0 ? (sw ? 0.1 : -1.1) : (sw ? Math.PI - 0.1 : Math.PI + 1.1));
  ctx.strokeStyle = OUT; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(44, 0); ctx.stroke(); ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#ffd36b'; ctx.beginPath(); ctx.arc(46, 0, 5, 0, 7); ctx.fill(); ctx.restore();
  if (sw) { ctx.strokeStyle = 'rgba(255,230,150,0.75)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(cx, y + 28, 50, f > 0 ? -0.8 : Math.PI - 0.8, f > 0 ? 0.8 : Math.PI + 0.8); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
})();
