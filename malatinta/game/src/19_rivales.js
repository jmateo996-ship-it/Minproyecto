// MALA TINTA — enemigos nuevos (matones, francotiradores, drones, perros...) y herramientas de ataque.
(function () {
'use strict';
const g = G.game, Phys = G.Phys, TILE = G.TILE, OUT = '#07060a';

// ---------------- efectos de ataque propios (láseres, caídas, órbitas) ----------------
const R = G.R = { fx: [] };
R.add = o => { R.fx.push(Object.assign({ t: 0 }, o)); return R.fx[R.fx.length - 1]; };
const segDist = (px, py, x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1, k = G.clamp(((px - x0) * dx + (py - y0) * dy) / L, 0, 1); return Math.hypot(px - x0 - dx * k, py - y0 - dy * k); };
R.rayLen = (x, y, ang, max) => { const room = g.room; let L = 0; const ca = Math.cos(ang), sa = Math.sin(ang); while (L < (max || 700)) { L += 12; if (Phys.solid(room, Math.floor((x + ca * L) / TILE), Math.floor((y + sa * L) / TILE))) break; } return L; };
// láser: apunta (sigue al objetivo), se fija y dispara una bala rapidísima
R.laser = (src, o) => R.add(Object.assign({ kind: 'laser', src, aim: 0.9, lock: 0.25, sp: 950, dmg: 1, col: '#ff2a3a' }, o));
R.update = function (dt) {
  const p = g.player; if (!p) return; const pc = p.center();
  for (const f of R.fx) {
    f.t += dt;
    if (f.kind === 'laser') {
      const s = f.src; if (!s || s.alive === false || (s.stun > 0 && s.c)) { f.dead = 1; continue; }
      const o = f.origin ? f.origin() : { x: s.x + s.w / 2, y: s.y + s.h * 0.35 }; f.x = o.x; f.y = o.y;
      if (f.t < f.aim) { const want = Math.atan2(pc.y - f.y, pc.x - f.x); f.ang = f.ang === undefined ? want : f.ang + Math.atan2(Math.sin(want - f.ang), Math.cos(want - f.ang)) * Math.min(1, dt * 7); }
      f.len = R.rayLen(f.x, f.y, f.ang, 760);
      if (f.t >= f.aim + f.lock) {
        g.shot({ from: s, x: f.x + Math.cos(f.ang) * 14, y: f.y + Math.sin(f.ang) * 14, vx: Math.cos(f.ang) * f.sp, vy: Math.sin(f.ang) * f.sp, r: 5, kind: 'bullet', ang: f.ang, col: f.col, dmg: f.dmg, life: 1.2, draw: drawBullet });
        G.Audio.sfx('shoot'); G.FX.burst(f.x + Math.cos(f.ang) * 14, f.y + Math.sin(f.ang) * 14, 6, '#ffd36b', 160, { g: 0, life: 0.2 }); f.dead = 1; if (f.onFire) f.onFire(f);
      }
    } else if (f.kind === 'fall') { // caja / contenedor que cae
      if (f.t >= f.warn && !f.hit) { f.hit = 1; G.FX.shake = 7; G.Audio.sfx('slam'); G.FX.burst(f.x, f.y1, 16, '#8a6a4a', 220); if (Math.abs(pc.x - f.x) < f.w / 2 + 6 && pc.y > f.y1 - 70 && pc.y < f.y1 + 10) p.hurt(f.dmg || 1, f.x, { parryable: false }); if (f.onLand) f.onLand(f); }
      if (f.t > f.warn + 0.5) f.dead = 1;
    } else if (f.kind === 'orbit') { // cuchillas que giran alrededor de algo
      const s = f.src, a0 = f.t * (f.spin || 4); if (!s || s.alive === false) { f.dead = 1; continue; }
      const cx = s.x + s.w / 2, cy = s.y + s.h / 2; f.pts = [];
      for (let i = 0; i < f.n; i++) { const a = a0 + i / f.n * 6.283, r = f.r * Math.min(1, f.t * 2); const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; f.pts.push([x, y]); if (Math.hypot(pc.x - x, pc.y - y) < 14) p.hurt(1, x, { parryable: false }); }
      if (f.t > f.dur) f.dead = 1;
    } else if (f.kind === 'beam') { // rayo recto con aviso (para el lazo del vaquero, sogas...)
      if (f.t >= f.warn && f.t < f.warn + f.dur && segDist(pc.x, pc.y, f.x0, f.y0, f.x1, f.y1) < (f.wid || 8) + 10) p.hurt(f.dmg || 1, f.x0, { parryable: false });
      if (f.t >= f.warn + f.dur) f.dead = 1;
    }
  }
  R.fx = R.fx.filter(f => !f.dead);
};
function drawBullet(ctx, s) { const ca = Math.cos(s.ang), sa = Math.sin(s.ang); ctx.strokeStyle = 'rgba(255,210,120,0.5)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(s.x - ca * 26, s.y - sa * 26); ctx.lineTo(s.x, s.y); ctx.stroke(); ctx.strokeStyle = '#fff4d0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.x - ca * 12, s.y - sa * 12); ctx.lineTo(s.x, s.y); ctx.stroke(); }
R.drawBullet = drawBullet;
R.draw = function (ctx, t) {
  for (const f of R.fx) {
    if (f.kind === 'laser' && f.ang !== undefined) {
      const locked = f.t >= f.aim, k = Math.min(1, f.t / f.aim), ex = f.x + Math.cos(f.ang) * f.len, ey = f.y + Math.sin(f.ang) * f.len;
      ctx.strokeStyle = locked ? (Math.sin(t * 60) > 0 ? '#ffffff' : f.col) : G.rgba(f.col.length === 7 ? f.col : '#ff2a3a', 0.25 + 0.5 * k); ctx.lineWidth = locked ? 2 : 1;
      ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.fillStyle = f.col; ctx.beginPath(); ctx.arc(ex, ey, 2.5, 0, 7); ctx.fill();
    } else if (f.kind === 'fall') {
      const k = Math.min(1, f.t / f.warn), y = f.y0 + (f.y1 - f.y0) * k * k;
      ctx.fillStyle = 'rgba(255,40,40,' + (0.15 + 0.2 * Math.sin(t * 25)) + ')'; ctx.fillRect(f.x - f.w / 2, f.y1 - 6, f.w, 6);
      if (!f.hit) { ctx.strokeStyle = 'rgba(200,200,210,0.4)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(f.x, f.y0 - 400); ctx.lineTo(f.x, y - f.h); ctx.stroke();
        ctx.fillStyle = f.col || '#6a4a2e'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.fillRect(f.x - f.w / 2, y - f.h, f.w, f.h); ctx.strokeRect(f.x - f.w / 2, y - f.h, f.w, f.h);
        ctx.beginPath(); ctx.moveTo(f.x - f.w / 2, y - f.h); ctx.lineTo(f.x + f.w / 2, y); ctx.moveTo(f.x + f.w / 2, y - f.h); ctx.lineTo(f.x - f.w / 2, y); ctx.stroke(); }
    } else if (f.kind === 'orbit' && f.pts) {
      for (const [x, y] of f.pts) { ctx.save(); ctx.translate(x, y); ctx.rotate(t * 14); ctx.fillStyle = '#d8dce6'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-8, -3); ctx.lineTo(8, -3); ctx.lineTo(6, 4); ctx.lineTo(-8, 4); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
    } else if (f.kind === 'beam') {
      const on = f.t >= f.warn; ctx.strokeStyle = on ? (f.col || '#ff3dd0') : 'rgba(255,60,60,' + (0.2 + 0.3 * Math.sin(t * 30)) + ')'; ctx.lineWidth = on ? (f.wid || 8) : 1.5;
      ctx.beginPath(); ctx.moveTo(f.x0, f.y0); ctx.lineTo(f.x1, f.y1); ctx.stroke(); if (on) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
    }
  }
};
// botella / barril lanzado en parábola que deja fuego en el suelo
R.lob = function (src, x, y, tx, ty, o) {
  o = o || {}; const tt = o.tt || 0.9, gr = 700, vx = (tx - x) / tt, vy = (ty - y - 0.5 * gr * tt * tt) / tt;
  g.shot({ from: src, x, y, vx: G.clamp(vx, -420, 420), vy: G.clamp(vy, -760, 200), r: o.r || 6, grav: gr, life: 3, kind: 'lob', parryable: false, col: o.col || '#ff7a2a', big: o.big,
    draw(ctx, s) { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.t * 9); if (s.big) { ctx.fillStyle = '#6a3a1e'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.fillRect(-9, -11, 18, 22); ctx.strokeRect(-9, -11, 18, 22); ctx.fillStyle = '#c9a227'; ctx.fillRect(-9, -5, 18, 2); ctx.fillRect(-9, 4, 18, 2); } else { ctx.fillStyle = '#2f6a3a'; ctx.fillRect(-3, -6, 6, 11); ctx.fillStyle = '#d8c8a0'; ctx.fillRect(-1.5, -10, 3, 4); } ctx.restore(); G.glow(ctx, s.x, s.y - 8, 10, 'rgba(255,140,40,1)', 0.6); },
    onLand(s) { R.fire(s.x, Math.floor(s.y / TILE) * TILE, o.w || 70, o.dur || 2.2, o.col); } });
};
R.fire = function (x, top, w, dur, col) {
  G.Audio.sfx('boom'); G.FX.burst(x, top - 6, 14, col || '#ff7a2a', 200);
  g.zones.push({ t: 0, warn: 0.08, dur, dmg: 1, x: x - w / 2, y: top - 18, w, h: 18, col: col || '#ff7a2a', unblock: 1,
    draw(ctx, z) { const T = g.t; for (let i = 0; i < z.w; i += 8) { const h = 8 + 8 * Math.abs(Math.sin(T * 9 + i)); ctx.fillStyle = z.col; ctx.beginPath(); ctx.moveTo(z.x + i, z.y + z.h); ctx.lineTo(z.x + i + 4, z.y + z.h - h); ctx.lineTo(z.x + i + 8, z.y + z.h); ctx.fill(); } } });
};
R.fan = function (src, x, y, ang, n, spread, sp, o) { for (let i = 0; i < n; i++) { const a = ang + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0); g.shot(Object.assign({ from: src, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 6, col: '#ffd36b', life: 3 }, o)); } };
R.ring = function (src, x, y, n, sp, off, o) { for (let i = 0; i < n; i++) { const a = off + i / n * 6.283; g.shot(Object.assign({ from: src, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 6, col: '#ff6ad5', noclip: 1, life: 3.5 }, o)); } };
R.explode = function (x, y, r, dmgE, src) {
  G.Audio.sfx('boom'); G.FX.shake = 8; G.FX.ring(x, y, 8, r, 'rgba(255,140,40,1)', 0.4, 5); G.FX.burst(x, y, 28, '#ff9a3a', 300, { glow: 'rgba(255,140,40,1)' });
  const p = g.player, pc = p.center(); if (G.dist(x, y, pc.x, pc.y) < r * 0.8) p.hurt(1, x, { parryable: false });
  g.areaDamage(x, y, r, dmgE, src || { x, y });
};

// ---------------- enemigos nuevos ----------------
const NEW = {
  maton: { hp: 46, w: 24, h: 38, sp: 70, salt: 5 },
  navajero: { hp: 26, w: 20, h: 34, sp: 120, salt: 4 },
  francotirador: { hp: 24, w: 20, h: 36, sp: 50, salt: 6 },
  escopetero: { hp: 38, w: 24, h: 36, sp: 60, salt: 6 },
  perro: { hp: 18, w: 30, h: 18, sp: 240, salt: 3 },
  rata: { hp: 10, w: 20, h: 12, sp: 200, salt: 1 },
  dron: { hp: 20, w: 26, h: 16, sp: 80, fly: 1, salt: 5 },
  molotov: { hp: 26, w: 22, h: 36, sp: 55, salt: 5 },
  bidon: { hp: 16, w: 24, h: 34, sp: 60, salt: 4 },
  cuervo: { hp: 14, w: 24, h: 16, sp: 120, fly: 1, salt: 3 }
};
Object.assign(G.ENEMY_CFG, NEW);
const POOLS = {
  V: ['maton', 'perro', 'cuervo', 'navajero', 'maton'],
  C: ['maton', 'navajero', 'molotov', 'rata', 'cuervo', 'perro'],
  J: ['cuervo', 'navajero', 'escopetero', 'bidon', 'maton'],
  S: ['bidon', 'molotov', 'escopetero', 'perro', 'francotirador', 'cuervo'],
  E: ['dron', 'francotirador', 'navajero', 'maton', 'escopetero', 'perro'],
  T: ['escopetero', 'dron', 'francotirador', 'bidon', 'molotov', 'navajero'],
  K: ['francotirador', 'escopetero', 'dron', 'bidon', 'navajero', 'maton', 'molotov']
};
for (const k in POOLS) if (G.BIOMES[k]) G.BIOMES[k].pool = POOLS[k];

const E = G.Enemy.prototype, baseUpd = E.update, baseDraw = E.draw, baseHit = E.takeHit, baseDie = E.die;
const spd = e => e.sp * (e.alertT > 0 ? 1.5 : 1);
const AI = {
  maton(e, dt, room, p, dx, dy) { // se acerca y suelta un puñetazo con aviso
    if (e.state === 'idle') {
      if (e.onGround) { if (e.canSee(p, 280)) { e.face = Math.sign(dx) || 1; e.vx = G.approach(e.vx, Math.abs(dx) > 34 ? e.face * spd(e) : 0, 500 * dt); } else patrol(e, room, dt); }
      if (Math.abs(dx) < 56 && Math.abs(dy) < 40 && e.t > 1) { e.state = 'wind'; e.st = 0.42; e.vx = 0; }
    } else if (e.state === 'wind') { e.vx = 0; if ((e.st -= dt) <= 0) { e.state = 'strike'; e.st = 0.22; e.vx = e.face * 300; G.Audio.sfx('swing'); } }
    else if (e.state === 'strike') { const box = { x: e.face > 0 ? e.x + e.w : e.x - 30, y: e.y + 8, w: 30, h: 20 }; if (G.overlap(box, p)) p.hurt(1, e.x + e.w / 2, { src: e }); if ((e.st -= dt) <= 0) { e.state = 'idle'; e.t = 0; } }
  },
  navajero(e, dt, room, p, dx, dy) { // esquiva tus agujas saltando y se lanza con la navaja
    e.dodgeCD = (e.dodgeCD || 0) - dt;
    if (e.onGround && e.dodgeCD <= 0 && e.state !== 'lunge') for (const s of g.shots) if (s.owner === 'player' && s.kind === 'needle' && Math.abs(s.y - (e.y + e.h / 2)) < 30 && Math.sign(s.vx) === Math.sign(e.x + e.w / 2 - s.x) && Math.abs(s.x - (e.x + e.w / 2)) < 120) { e.vy = -430; e.vx = -Math.sign(s.vx) * 60; e.dodgeCD = 1.5; G.FX.text(e.x + e.w / 2, e.y - 6, '¡ESQUIVA!', '#a99cb8'); break; }
    if (e.state === 'idle') {
      if (e.onGround) { if (e.canSee(p, 300)) { e.face = Math.sign(dx) || 1; const want = Math.abs(dx) > 100 ? e.face * spd(e) : -e.face * 40; e.vx = G.approach(e.vx, want, 700 * dt); } else patrol(e, room, dt); }
      if (Math.abs(dx) < 130 && Math.abs(dy) < 40 && e.t > 1.2 && e.onGround) { e.state = 'wind'; e.st = 0.3; }
    } else if (e.state === 'wind') { e.vx = 0; if ((e.st -= dt) <= 0) { e.state = 'lunge'; e.st = 0.28; G.Audio.sfx('dash'); } }
    else if (e.state === 'lunge') { e.vx = e.face * 430; const box = { x: e.face > 0 ? e.x + e.w - 4 : e.x - 18, y: e.y + 10, w: 22, h: 14 }; if (G.overlap(box, p)) p.hurt(1, e.x + e.w / 2, { src: e }); if ((e.st -= dt) <= 0) { e.state = 'idle'; e.t = 0; e.vx *= 0.3; } }
  },
  francotirador(e, dt, room, p, dx, dy) { // mira láser que te sigue, se fija y dispara; luego cambia de sitio
    if (e.state === 'idle') { e.vx = G.approach(e.vx, 0, 600 * dt); if (e.t > 1.6 && e.canSee(p, 400)) { e.face = Math.sign(dx) || 1; e.state = 'aim'; e.laser = R.laser(e, { aim: 1.0, lock: 0.3, origin: () => ({ x: e.x + e.w / 2 + e.face * 14, y: e.y + 12 }), onFire: () => { e.state = 'move'; e.st = 0.9; e.face = Math.random() < 0.5 ? 1 : -1; } }); } }
    else if (e.state === 'aim') { e.vx = 0; e.face = Math.sign(dx) || e.face; if (!R.fx.includes(e.laser)) { e.state = 'move'; e.st = 0.6; } }
    else if (e.state === 'move') { if (e.onGround) { e.vx = e.face * spd(e) * 1.6; if (!Phys.groundAhead(e, room, e.face)) e.face *= -1; } if ((e.st -= dt) <= 0) { e.state = 'idle'; e.t = 0; } }
  },
  escopetero(e, dt, room, p, dx, dy) { // tras una chapa de cobertura; asoma, dispara perdigones y vuelve
    e.face = Math.sign(dx) || e.face;
    if (e.state === 'idle') { e.state = 'cover'; e.st = 1.4; }
    if (e.state === 'cover') { e.cover = 1; const want = Math.abs(dx) > 220 ? e.face * spd(e) : Math.abs(dx) < 120 ? -e.face * spd(e) : 0; if (e.onGround) { e.vx = G.approach(e.vx, want, 400 * dt); if (!Phys.groundAhead(e, room, Math.sign(e.vx) || e.face)) e.vx = 0; } if ((e.st -= dt) <= 0 && e.canSee(p, 360)) { e.state = 'up'; e.st = 0.45; e.cover = 0; G.Audio.sfx('block'); } }
    else if (e.state === 'up') { e.vx = 0; if ((e.st -= dt) <= 0) { const cx = e.x + e.w / 2 + e.face * 14, cy = e.y + 14; R.fan(e, cx, cy, Math.atan2(dy, dx), 5, 0.55, 360, { r: 4, life: 0.65, col: '#ffd36b', kind: 'pellet' }); G.Audio.sfx('boom'); G.FX.burst(cx, cy, 8, '#ffd36b', 200, { g: 0, life: 0.2 }); e.vx = -e.face * 120; e.state = 'recover'; e.st = 0.7; } }
    else if (e.state === 'recover') { e.vx *= 0.9; if ((e.st -= dt) <= 0) { e.state = 'cover'; e.st = 1.3 + Math.random() * 0.8; } }
  },
  perro(e, dt, room, p, dx, dy) { // corre en jauría y salta a por ti
    if (!e.onGround) return;
    if (e.canSee(p, 340)) { e.face = Math.sign(dx) || 1; e.vx = G.approach(e.vx, e.face * spd(e), 900 * dt); if (Math.abs(dx) < 110 && Math.abs(dy) < 70 && e.t > 0.9) { e.t = 0; e.vy = -420; e.vx = e.face * 330; G.Audio.sfx('swing'); } }
    else patrol(e, room, dt, 0.4);
  },
  rata(e, dt, room, p, dx, dy) { AI.perro(e, dt, room, p, dx, dy); },
  dron(e, dt, room, p, dx, dy) { // cámara con foco: si te ve, da la alarma y dispara una ráfaga
    e.x = e.homeX + Math.sin(e.anim * 0.7) * 110; e.y = e.homeY + Math.sin(e.anim * 2) * 4; e.face = Math.cos(e.anim * 0.7) > 0 ? 1 : -1;
    const pc = p.center(), cx = e.x + e.w / 2, cy = e.y + e.h, ddy = pc.y - cy;
    const inCone = ddy > 0 && ddy < 190 && Math.abs(pc.x - cx) < 10 + ddy * 0.32 && !p.dead;
    e.seen = G.clamp((e.seen || 0) + (inCone ? dt : -dt * 0.5), 0, 1);
    e.alarmCD = (e.alarmCD || 0) - dt;
    if (e.seen > 0.55 && e.alarmCD <= 0) {
      e.alarmCD = 2.6; e.seen = 0; G.Audio.sfx('tele'); G.FX.text(cx, e.y - 6, '¡ALARMA!', '#ff2a3a');
      for (const o of g.enemies) if (o.alive && o !== e && G.dist(o.x, o.y, e.x, e.y) < 420) o.alertT = 5;
      e.burst = 3; e.burstT = 0;
    }
    if (e.burst > 0 && (e.burstT -= dt) <= 0) { e.burst--; e.burstT = 0.16; const a = Math.atan2(pc.y - cy, pc.x - cx); g.shot({ from: e, x: cx, y: cy, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, r: 4, kind: 'bullet', ang: a, col: '#ff2a3a', life: 1.4, draw: drawBullet }); G.Audio.sfx('shoot'); }
  },
  molotov(e, dt, room, p, dx, dy) { // guarda la distancia y te lanza botellas incendiarias
    e.face = Math.sign(dx) || e.face;
    if (e.state === 'idle') {
      if (e.onGround) { const want = Math.abs(dx) < 150 ? -e.face * spd(e) : Math.abs(dx) > 280 ? e.face * spd(e) : 0; e.vx = G.approach(e.vx, want, 500 * dt); if (!Phys.groundAhead(e, room, Math.sign(e.vx) || e.face)) e.vx = 0; }
      if (e.t > 2.4 && e.canSee(p, 380)) { e.state = 'wind'; e.st = 0.5; }
    } else if (e.state === 'wind') { e.vx = 0; if ((e.st -= dt) <= 0) { const pc = p.center(); R.lob(e, e.x + e.w / 2, e.y + 4, pc.x + p.vx * 0.5, p.y + p.h, { tt: 0.85 }); G.Audio.sfx('swing'); e.state = 'idle'; e.t = 0; } }
  },
  bidon(e, dt, room, p, dx, dy) { // borracho con un bidón: corre a abrazarte y explota. Dispárale de lejos
    if (e.state === 'idle') { if (e.onGround) { e.vx = Math.sin(e.anim * 1.3) * 25; } if (e.canSee(p, 250)) { e.state = 'fuse'; e.st = 1.9; G.Audio.sfx('tele'); G.FX.text(e.x + e.w / 2, e.y - 6, '¡JE, JE!', '#ffd36b'); } }
    else if (e.state === 'fuse') { e.face = Math.sign(dx) || 1; if (e.onGround) e.vx = G.approach(e.vx, e.face * 180, 600 * dt); e.st -= dt; if (e.st <= 0 || (Math.abs(dx) < 26 && Math.abs(dy) < 30)) { e.boomNow = 1; e.die(); } }
  },
  cuervo(e, dt, room, p, dx, dy) { // planea y cae en picado
    if (e.state === 'idle') { e.x += (e.homeX + Math.sin(e.anim) * 60 - e.x) * dt * 2; e.y += (e.homeY + Math.sin(e.anim * 2.3) * 14 - e.y) * dt * 2; e.face = Math.sign(dx) || 1; if (e.t > 1.6 && e.canSee(p, 300)) { e.state = 'wind'; e.st = 0.35; G.Audio.sfx('tele'); } }
    else if (e.state === 'wind') { e.y -= 30 * dt; if ((e.st -= dt) <= 0) { const d = Math.hypot(dx, dy) || 1; e.vx = dx / d * 380; e.vy = dy / d * 380; e.state = 'dive'; e.st = 0.85; } }
    else if (e.state === 'dive') { e.x += e.vx * dt; e.y += e.vy * dt; if ((e.st -= dt) <= 0 || Phys.solid(room, Math.floor((e.x + e.w / 2) / TILE), Math.floor((e.y + e.h) / TILE))) { e.state = 'back'; e.st = 1; } }
    else if (e.state === 'back') { e.x += (e.homeX - e.x) * dt * 1.5; e.y += (e.homeY - e.y) * dt * 1.5; if ((e.st -= dt) <= 0) { e.state = 'idle'; e.t = 0; } }
  }
};
function patrol(e, room, dt, k) { e.vx = G.approach(e.vx, e.face * e.sp * (k || 0.5), 500 * dt); if (!Phys.groundAhead(e, room, e.face)) e.face *= -1; }

E.update = function (dt, room, p) {
  const ai = AI[this.type]; if (!ai) return baseUpd.call(this, dt, room, p);
  this.anim += dt; this.t += dt; if (this.flash > 0) this.flash -= dt; if (this.alertT > 0) this.alertT -= dt;
  if (this.stun > 0) { this.stun -= dt; this.vx *= 0.9; if (!this.c.fly) { this.vy += 1600 * dt; Phys.move(this, room, dt); } else { this.x += this.vx * dt; this.y += this.vy * dt; this.vy *= 0.9; } return; }
  const pc = p.center(), dx = pc.x - (this.x + this.w / 2), dy = pc.y - (this.y + this.h / 2);
  const SLOW = 0.7; ai(this, this.c.fly ? dt * SLOW : dt * 0.85, room, p, dx, dy);
  if (!this.c.fly) {
    this.vy = Math.min(700, this.vy + 1600 * dt);
    const vx0 = this.vx; this.vx *= SLOW; const r = Phys.move(this, room, dt); this.vx = this.vx === 0 ? 0 : vx0; if (r.hitX) this.face = -this.face; this.onGround = r.ground;
    if (Phys.touchesType(this, room, G.TT.SPIKE)) { this.y -= 4; this.vy = -300; this.face *= -1; }
  }
};
E.takeHit = function (d, dir, src) {
  if (!NEW[this.type]) return baseHit.call(this, d, dir, src);
  if (!this.alive) return false;
  const pc = src && src.center ? src.center() : src;
  if (this.type === 'escopetero' && this.cover && dir !== 0 && pc && Math.sign(pc.x - (this.x + this.w / 2)) === this.face) {
    G.Audio.sfx('block'); G.FX.burst(this.x + this.w / 2 + this.face * 12, this.y + 18, 6, '#ffd36b', 160, { g: 0 }); G.FX.text(this.x + this.w / 2, this.y - 6, 'CUBIERTO', '#a99cb8'); return false;
  }
  const heavy = this.type === 'maton'; this.hp -= d; this.flash = 0.12; G.Audio.sfx('hit');
  if (!this.c.fly) { this.vx = dir * (heavy ? 40 : 150); this.vy = heavy ? 0 : -100; } else { this.vx = dir * 120; this.vy = -40; if (this.state === 'dive') this.state = 'back'; }
  if (this.state === 'wind' && !heavy) this.state = 'idle';
  this.alertT = 4;
  G.FX.burst(this.x + this.w / 2, this.y + this.h / 2, 8, '#8a0f22', 200, { g: 300 });
  G.FX.text(this.x + this.w / 2, this.y - 4, String(d), '#fff');
  if (this.hp <= 0) this.die();
  return true;
};
E.die = function () {
  const was = this.alive; baseDie.call(this);
  if (was && this.type === 'bidon') { const x = this.x + this.w / 2, y = this.y + this.h / 2; R.explode(x, y, 80, 40, this); }
};

// ---------------- dibujo de los enemigos nuevos ----------------
function human(ctx, e, t, o) {
  const f = e.face, x = e.x, y = e.y, w = e.w, h = e.h, cx = x + w / 2, fl = e.flash > 0, mv = Math.abs(e.vx) > 10 && e.onGround;
  const ph = e.anim * 12, lg = mv ? Math.sin(ph) * 4 : 0, cr = o.crouch ? 8 : 0, coat = fl ? '#ffffff' : o.coat, top = y + cr;
  ctx.strokeStyle = OUT; ctx.lineWidth = 2;
  // piernas
  ctx.fillStyle = fl ? '#fff' : (o.legs || '#1c1a22');
  ctx.fillRect(cx - 5 + lg, y + h - 12, 4, 12); ctx.fillRect(cx + 1 - lg, y + h - 12, 4, 12);
  ctx.fillStyle = OUT; ctx.fillRect(cx - 6 + lg, y + h - 2, 6, 2); ctx.fillRect(cx - lg, y + h - 2, 6, 2);
  // cuerpo (abrigo)
  const bt = top + 11, bb = y + h - 10;
  ctx.fillStyle = coat; ctx.beginPath(); ctx.moveTo(cx - w * 0.38, bt); ctx.lineTo(cx + w * 0.38, bt); ctx.lineTo(cx + w * 0.46, bb); ctx.lineTo(cx - w * 0.46, bb); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (o.belt) { ctx.fillStyle = o.belt; ctx.fillRect(cx - w * 0.42, bb - 7, w * 0.84, 2); }
  // cabeza
  const hx = cx + f * 1, hy = top + 6;
  ctx.fillStyle = fl ? '#fff' : (o.skin || '#c89a82'); ctx.beginPath(); ctx.arc(hx, hy, 5.5, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = o.eye || '#ff2a3a'; ctx.fillRect(hx + f * 2 - 1, hy - 1, 2.5, 1.6);
  if (o.hat === 'fedora') { ctx.fillStyle = OUT; ctx.fillRect(hx - 9, hy - 4, 18, 2.5); ctx.fillRect(hx - 5, hy - 9, 10, 5); ctx.fillStyle = '#8a0f22'; ctx.fillRect(hx - 5, hy - 5, 10, 1.2); }
  else if (o.hat === 'cap') { ctx.fillStyle = o.capCol || '#2a3a5a'; ctx.fillRect(hx - 6, hy - 7, 12, 4); ctx.fillRect(hx + f * 3, hy - 4, f * 6, 2); }
  else if (o.hat === 'beanie') { ctx.fillStyle = o.capCol || '#5a1a22'; ctx.beginPath(); ctx.arc(hx, hy - 2, 6, Math.PI, 0); ctx.fill(); }
  else if (o.hat === 'mask') { ctx.fillStyle = '#e8e0d0'; ctx.fillRect(hx - 5, hy - 1, 10, 4); }
  // brazo / arma
  if (o.arm) o.arm(ctx, cx + f * 4, bt + 4, f, fl);
  if (e.alertT > 0 && Math.sin(t * 10) > 0) { ctx.fillStyle = '#ff2a3a'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('!', cx, top - 8); }
}
const DRAW = {
  maton(ctx, e, t) { const wind = e.state === 'wind', st = e.state === 'strike'; human(ctx, e, t, { coat: '#3a2a22', hat: 'beanie', belt: '#c9a227', arm(c, sx, sy, f) { const ex = sx + f * (st ? 20 : wind ? -6 : 6), ey = sy + (wind ? -6 : 6); c.strokeStyle = OUT; c.lineWidth = 6; c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke(); c.strokeStyle = '#c89a82'; c.lineWidth = 4; c.stroke(); c.fillStyle = '#d8d8e0'; c.fillRect(ex - 3, ey - 3, 6, 6); if (wind) G.glow(c, ex, ey, 14, 'rgba(255,60,60,1)', 0.6); } }); },
  navajero(ctx, e, t) { human(ctx, e, t, { coat: '#1e2a3a', hat: 'cap', capCol: '#1a1a22', arm(c, sx, sy, f) { const k = e.state === 'lunge', ex = sx + f * (k ? 16 : 8), ey = sy + 4; c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke(); c.strokeStyle = '#d8dce6'; c.lineWidth = 2; c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex + f * 9, ey - 2); c.stroke(); if (e.state === 'wind') G.glow(c, ex, ey, 12, 'rgba(255,60,60,1)', 0.6); } }); },
  francotirador(ctx, e, t) { human(ctx, e, t, { coat: '#2a2f26', hat: 'fedora', eye: '#ffd36b', arm(c, sx, sy, f) { c.fillStyle = OUT; c.save(); c.translate(sx, sy); if (e.laser && R.fx.includes(e.laser) && e.laser.ang !== undefined) { c.rotate(e.laser.ang); } else if (f < 0) c.scale(-1, 1); c.fillRect(-4, -2, 26, 4); c.fillStyle = '#5a4a3a'; c.fillRect(-6, -2, 8, 5); c.fillStyle = '#8a8a96'; c.fillRect(6, -5, 7, 3); c.restore(); } }); },
  escopetero(ctx, e, t) {
    human(ctx, e, t, { coat: '#4a1a1a', hat: 'mask', crouch: e.cover, arm(c, sx, sy, f) { c.fillStyle = OUT; c.fillRect(f > 0 ? sx : sx - 20, sy + (e.cover ? 4 : 0), 20, 4); if (e.state === 'up') G.glow(c, sx + f * 20, sy, 14, 'rgba(255,60,60,1)', 0.7); } });
    if (e.cover) { const bx = e.x + e.w / 2 + e.face * 12 - 6; ctx.fillStyle = '#6a6a78'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.fillRect(bx, e.y + 12, 12, e.h - 12); ctx.strokeRect(bx, e.y + 12, 12, e.h - 12); ctx.fillStyle = '#c9a227'; ctx.fillRect(bx + 2, e.y + 18, 8, 3); ctx.fillRect(bx + 2, e.y + 26, 8, 3); }
  },
  molotov(ctx, e, t) { human(ctx, e, t, { coat: '#3a3a2a', hat: 'cap', capCol: '#6a2a1a', arm(c, sx, sy, f) { const up = e.state === 'wind'; const ex = sx - f * (up ? 6 : -4), ey = sy + (up ? -12 : 6); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke(); c.fillStyle = '#2f6a3a'; c.fillRect(ex - 2, ey - 8, 5, 9); G.glow(c, ex, ey - 9, up ? 12 : 6, 'rgba(255,140,40,1)', 0.8); } }); },
  bidon(ctx, e, t) {
    human(ctx, e, t, { coat: '#5a4a3a', hat: 'none', skin: '#d8a08a', eye: '#ffd36b' });
    const x = e.x + e.w / 2 - 8, y = e.y + 14, fu = e.state === 'fuse'; ctx.fillStyle = fu && Math.sin(t * (10 + (2 - e.st) * 20)) > 0 ? '#ff3d3d' : '#b82a1a'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.fillRect(x, y, 16, 16); ctx.strokeRect(x, y, 16, 16);
    ctx.fillStyle = '#ffd36b'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('⚠', x + 8, y + 11); if (fu) G.glow(ctx, x + 8, y + 8, 20, 'rgba(255,80,40,1)', 0.5);
  },
  perro(ctx, e, t, rat) {
    const f = e.face, x = e.x, y = e.y, w = e.w, h = e.h, cx = x + w / 2, ph = e.anim * 16, fl = e.flash > 0, run = Math.abs(e.vx) > 30;
    ctx.save(); ctx.translate(cx, y + h); ctx.scale(f, 1);
    ctx.fillStyle = fl ? '#fff' : (rat ? '#5a4a4a' : '#2a2226'); ctx.strokeStyle = OUT; ctx.lineWidth = 2;
    const lg = run ? Math.sin(ph) * 4 : 0;
    if (!rat) { ctx.fillRect(-11 + lg, -7, 3, 7); ctx.fillRect(7 - lg, -7, 3, 7); ctx.fillRect(-7 - lg, -7, 3, 7); ctx.fillRect(3 + lg, -7, 3, 7); }
    ctx.beginPath(); ctx.ellipse(0, -h * 0.55, w * 0.45, h * 0.32, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(w * 0.42, -h * 0.72, rat ? 5 : 7, rat ? 4 : 5, 0.3, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff2a3a'; ctx.fillRect(w * 0.45, -h * 0.8, 2, 2);
    if (!rat) { ctx.fillStyle = OUT; ctx.beginPath(); ctx.moveTo(w * 0.36, -h * 0.9); ctx.lineTo(w * 0.32, -h * 1.15); ctx.lineTo(w * 0.42, -h * 0.9); ctx.fill(); ctx.fillStyle = '#c9a227'; ctx.fillRect(w * 0.2, -h * 0.75, 3, 6); }
    ctx.strokeStyle = rat ? '#c8a0a0' : OUT; ctx.lineWidth = rat ? 1.2 : 2; ctx.beginPath(); ctx.moveTo(-w * 0.42, -h * 0.6); ctx.quadraticCurveTo(-w * 0.7, -h * (rat ? 0.4 : 0.9) + Math.sin(ph) * 2, -w * (rat ? 0.9 : 0.6), -h * (rat ? 0.3 : 1)); ctx.stroke();
    ctx.restore();
  },
  rata(ctx, e, t) { DRAW.perro(ctx, e, t, true); },
  dron(ctx, e, t) {
    const x = e.x, y = e.y, w = e.w, cx = x + w / 2, cy = y + e.h, al = e.alarmCD > 1.8;
    const gr = ctx.createLinearGradient(0, cy, 0, cy + 190); gr.addColorStop(0, al ? 'rgba(255,40,40,0.35)' : 'rgba(255,240,180,' + (0.12 + (e.seen || 0) * 0.3) + ')'); gr.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(cx - 4, cy); ctx.lineTo(cx + 4, cy); ctx.lineTo(cx + 10 + 190 * 0.32, cy + 190); ctx.lineTo(cx - 10 - 190 * 0.32, cy + 190); ctx.closePath(); ctx.fill();
    ctx.fillStyle = e.flash > 0 ? '#fff' : '#2a2a34'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.fillRect(x + 4, y + 4, w - 8, e.h - 6); ctx.strokeRect(x + 4, y + 4, w - 8, e.h - 6);
    ctx.fillStyle = '#8a8a96'; const sp = Math.sin(t * 60) * 8; ctx.fillRect(x - 2, y, 10 + sp * 0.2, 2); ctx.fillRect(x + w - 8, y, 10 - sp * 0.2, 2);
    ctx.fillStyle = al || (e.seen || 0) > 0.3 ? '#ff2a3a' : '#ffd36b'; ctx.beginPath(); ctx.arc(cx, cy - 3, 3, 0, 7); ctx.fill(); G.glow(ctx, cx, cy - 3, 10, al ? 'rgba(255,40,40,1)' : 'rgba(255,220,140,1)', 0.7);
  },
  cuervo(ctx, e, t) {
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2, f = e.face, fl = Math.sin(e.anim * (e.state === 'dive' ? 4 : 14)) * 7;
    ctx.fillStyle = e.flash > 0 ? '#fff' : '#121018'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(cx - 12, cy - fl); ctx.lineTo(cx, cy - 2); ctx.lineTo(cx + 12, cy - fl); ctx.lineTo(cx, cy + 3); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx, cy, 7, 4, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(cx + f * 7, cy - 2, 3.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#c9a227'; ctx.beginPath(); ctx.moveTo(cx + f * 10, cy - 3); ctx.lineTo(cx + f * 15, cy - 1); ctx.lineTo(cx + f * 10, cy); ctx.fill();
    ctx.fillStyle = '#ff2a3a'; ctx.fillRect(cx + f * 8 - 1, cy - 4, 2, 2); if (e.state === 'wind') G.glow(ctx, cx, cy, 14, 'rgba(255,60,60,1)', 0.6);
  }
};
E.draw = function (ctx, t) {
  const d = DRAW[this.type]; if (!d) return baseDraw.call(this, ctx, t);
  if (this.elite && this.alive) G.glow(ctx, this.x + this.w / 2, this.y + this.h / 2, 30, 'rgba(255,211,107,1)', 0.35);
  d(ctx, this, t);
  if (this.hp < this.maxHp && this.alive) { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(this.x, this.y - 6, this.w, 3); ctx.fillStyle = '#d7263d'; ctx.fillRect(this.x, this.y - 6, this.w * this.hp / this.maxHp, 3); }
};

// ---------------- enganches con el juego ----------------
const baseUS = G.updateShots; G.updateShots = function (dt, room, p) { baseUS(dt, room, p); R.update(dt); };
const baseDS = G.drawShots; G.drawShots = function (ctx, time) { baseDS(ctx, time); R.draw(ctx, time); };
const baseShot = g.shot; g.shot = function (o) { if (o && o.owner !== 'player' && o.vx !== undefined) { o.vx *= 0.8; o.vy *= 0.8; if (o.grav) o.grav *= 0.64; } return baseShot.call(this, o); };
const baseLR = g.loadRoom; g.loadRoom = function () { R.fx = []; return baseLR.apply(this, arguments); };
R.spawnAdd = function (type, x, y, max) { const alive = g.enemies.filter(e => e.alive && e.add).length; if (alive >= (max || 3)) return null; const e = new G.Enemy(type, x, y, g.room.biome); e.add = 1; e.alertT = 6; g.enemies.push(e); G.FX.burst(x, y - 10, 10, '#a99cb8', 160); return e; };
})();
