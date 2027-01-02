// MALA TINTA — los 12 jefes con patrones nuevos: láseres, coberturas, fuego, cajas, ruleta, duelos...
(function () {
'use strict';
const g = G.game, S = G.BOSS_SPECS, R = G.R, TILE = G.TILE;
const rnd = a => a[Math.floor(Math.random() * a.length)];
function* laserShot(b, o) { const f = R.laser(b, Object.assign({ origin: () => ({ x: b.cx() + b.face * b.w * 0.4, y: b.y + b.h * 0.3 }) }, o)); while (R.fx.includes(f)) yield; }
function weak(b, t, txt) { b.stagger = t; b.teleT = 0; G.FX.text(b.cx(), b.y - 22, txt || '¡PUNTO DÉBIL!', '#ffd36b'); G.Audio.sfx('block'); G.haptic && G.haptic(40); }
function crates(b, xs, warn, o) { for (const x of xs) R.add(Object.assign({ kind: 'fall', x: G.clamp(x, b.ax0 + 20, b.ax1 - 20), y0: b.floorY - 330, y1: b.floorY, w: 40, h: 34, warn: warn || 0.9 }, o)); }
function beamH(y, warn, dur, col) { R.add({ kind: 'beam', x0: 0, x1: g.room.gen.W * TILE, y0: y, y1: y, warn, dur, wid: 7, col }); }
function beamV(x, warn, dur, col) { R.add({ kind: 'beam', x0: x, x1: x, y0: 0, y1: g.room.gen.H * TILE, warn, dur, wid: 9, col }); }
const P = b => b.P();

// 1 · BRUNO EL BARRIL: lanza barriles incendiarios y embiste; si choca con la pared queda expuesto
S.badajo.brain = function* (b) {
  while (true) {
    b.faceP(); yield* b.wait(b.phase > 1 ? 0.35 : 0.6);
    const r = Math.random();
    if (r < 0.4) {
      for (let k = 0; k < (b.phase > 1 ? 3 : 2); k++) { yield* b.tele(0.3); const p = P(b); R.lob(b, b.cx(), b.y, p.x + (Math.random() - 0.5) * 90, b.floorY, { tt: 0.9, big: 1, r: 10, w: 80 }); G.Audio.sfx('swing'); yield* b.wait(0.3); }
    } else if (r < 0.75) {
      b.faceP(); yield* b.tele(0.6); b.rolling = 1; G.Audio.sfx('dash');
      let t = 0, wall = false; while (t < 2.4) { t += yield; b.vx = b.face * (b.phase > 1 ? 520 : 430); if (b.hitWall) { wall = true; break; } }
      b.rolling = 0; b.vx = 0;
      if (wall) { G.FX.shake = 10; G.Audio.sfx('slam'); crates(b, [b.cx() - b.face * 120, b.cx() - b.face * 240], 0.8); weak(b, 1.7, '¡ATONTADO! ¡DISPARA!'); yield* b.wait(0.1); }
    } else {
      for (let k = 0; k < (b.phase > 1 ? 2 : 1); k++) { yield* b.tele(0.4); const p = P(b); R.fan(b, b.cx(), b.y + 14, Math.atan2(p.y - b.y - 14, p.x - b.cx()), 7, 0.9, 250, { col: '#ffd36b', r: 5 }); G.Audio.sfx('shoot'); yield* b.wait(0.45); }
    }
  }
};

// 2 · EL REY DE LAS RATAS: se esconde bajo el suelo, asoma debajo de ti, llama a sus ratas y escupe chapas
S.grillo.brain = function* (b) {
  while (true) {
    b.faceP(); yield* b.wait(0.5);
    const r = Math.random();
    if (r < 0.4) {
      b.hidden = 1; b.vuln = false; b.contact = false; G.FX.burst(b.cx(), b.floorY, 16, '#5a4a3a', 200); yield* b.wait(0.5);
      for (let k = 0; k < (b.phase > 1 ? 2 : 1); k++) { const x = P(b).x; b.zone({ x: x - 34, y: b.floorY - 50, w: 68, h: 50, warn: 0.75, dur: 0.25 }); yield* b.wait(0.75); b.x = x - b.w / 2; b.clampX(); b.hidden = 0; b.vuln = true; b.contact = true; b.vy = -640; G.Audio.sfx('slam'); G.FX.burst(b.cx(), b.floorY, 20, '#5a4a3a', 260); yield* b.wait(0.9); if (k === 0 && b.phase > 1) { b.hidden = 1; b.vuln = false; b.contact = false; yield* b.wait(0.3); } }
    } else if (r < 0.7) {
      yield* b.tele(0.5); G.Audio.sfx('roar'); for (let i = 0; i < (b.phase > 1 ? 3 : 2); i++) R.spawnAdd('rata', b.cx() + (i % 2 ? 40 : -40), b.floorY, 4); yield* b.wait(1.2);
    } else {
      yield* b.tele(0.35); for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i / 6 - 0.5) * 2.2; b.shot({ x: b.cx(), y: b.y, vx: Math.cos(a) * 300, vy: Math.sin(a) * 340, grav: 600, r: 5, col: '#c9a227', life: 3 }); } G.Audio.sfx('shoot'); yield* b.wait(0.8);
    }
  }
};
const baseGrDraw = S.grillo.draw;

// 3 · EL PADRE ANSELMO: agua bendita que quema, confesionario (aparece a tu espalda) y rosario en espiral
S.pastor.brain = function* (b) {
  while (true) {
    b.faceP(); yield* b.wait(b.phase > 1 ? 0.4 : 0.7);
    const r = Math.random();
    if (r < 0.35) { for (let k = 0; k < 3; k++) { yield* b.tele(0.25); const p = P(b); R.lob(b, b.cx(), b.y + 10, p.x + k * 40 * (Math.random() < 0.5 ? 1 : -1), b.floorY, { tt: 0.8, col: '#7fd8ff', w: 60, dur: 1.8 }); yield* b.wait(0.25); } }
    else if (r < 0.7) {
      for (let t = 0; t < 0.4;) { t += yield; b.vis = 1 - t / 0.4; } b.vuln = false; b.contact = false;
      const p = P(b), side = g.player.face; b.x = p.x - side * 90 - b.w / 2; b.clampX(); b.face = side; yield* b.wait(0.15);
      for (let t = 0; t < 0.3;) { t += yield; b.vis = t / 0.3; } b.vis = 1; b.vuln = true; b.contact = true;
      yield* b.tele(0.35); b.sweep = 0.3; G.Audio.sfx('swing'); for (let t = 0; t < 0.3;) { t += yield; b.hit({ x: b.face > 0 ? b.cx() : b.cx() - 120, y: b.y + 20, w: 120, h: 60 }); }
      if (b.phase > 1) { yield* b.tele(0.25); b.sweep = 0.3; b.face *= -1; for (let t = 0; t < 0.3;) { t += yield; b.hit({ x: b.face > 0 ? b.cx() : b.cx() - 120, y: b.y + 20, w: 120, h: 60 }); } }
      yield* b.wait(0.5);
    } else {
      yield* b.tele(0.5); G.FX.text(b.cx(), b.y - 16, 'DOMINUS...', '#bfe6ff');
      const n = b.phase > 1 ? 28 : 18; for (let i = 0; i < n; i++) { const a = i * 0.55 + b.t; b.shot({ x: b.cx(), y: b.y + 20, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, r: 5, col: '#e8e0ff', noclip: 1, life: 3 }); if (b.phase > 1) b.shot({ x: b.cx(), y: b.y + 20, vx: -Math.cos(a) * 160, vy: Math.sin(a) * 160, r: 5, col: '#e8e0ff', noclip: 1, life: 3 }); yield* b.wait(0.07); }
      yield* b.wait(0.5);
    }
  }
};

// 4 · LAS GEMELAS GARFIO: una apunta con láser y lanza el cuchillo mientras la otra cruza en tijera
S.hermanas.brain = function* (b) {
  const home = i => ({ x: i ? b.ax1 - 200 : b.ax0 + 200, y: b.floorY - 210 });
  while (true) {
    const alive = b.parts.filter(p => p.alive), rage = alive.length === 1;
    for (let t = 0; t < (rage ? 0.5 : 0.9);) { const dt = yield; t += dt; b.parts.forEach((p, i) => { if (!p.alive) return; const h = home(i); p.x += (h.x + Math.sin(b.t * 1.3 + i * 3) * 100 - p.x) * dt * 2.5; p.y += (h.y + Math.sin(b.t * 2 + i) * 30 - p.y) * dt * 2.5; p.face = Math.sign(P(b).x - p.x) || 1; }); }
    const shooter = rnd(alive), dasher = alive.find(p => p !== shooter);
    // láser + cuchillo
    const f = R.laser(b, { aim: rage ? 0.6 : 0.9, lock: 0.22, sp: 820, col: '#ff7ab8', origin: () => ({ x: shooter.x + shooter.w / 2, y: shooter.y + shooter.h / 2 }), onFire: fl => { if (rage) for (const d of [-0.25, 0.25]) b.shot({ x: fl.x, y: fl.y, vx: Math.cos(fl.ang + d) * 700, vy: Math.sin(fl.ang + d) * 700, r: 5, kind: 'bullet', ang: fl.ang + d, col: '#ff7ab8', life: 1.2, draw: R.drawBullet }); } });
    // tijera: la otra cruza a la altura de Lía
    if (dasher) { yield* b.wait(0.25); const y = P(b).y - dasher.h / 2, from = dasher.x < (b.ax0 + b.ax1) / 2 ? -1 : 1; b.zone({ x: b.ax0, y: y + 6, w: b.ax1 - b.ax0, h: dasher.h - 12, warn: 0.55, dur: 0 }); yield* b.wait(0.55); G.Audio.sfx('dash'); const x0 = dasher.x, x1 = from < 0 ? b.ax1 - dasher.w : b.ax0; for (let t = 0; t < 0.45;) { t += yield; dasher.x = x0 + (x1 - x0) * Math.min(1, t / 0.45); dasher.y = y; } }
    while (R.fx.includes(f)) yield;
    yield* b.wait(rage ? 0.3 : 0.6);
  }
};

// 5 · EL MASCARÓN: abanicos de astillas, goteo de tinta y un grito con la boca abierta (punto débil)
S.reina.brain = function* (b) {
  while (true) {
    for (let t = 0; t < 1.2;) { const dt = yield; t += dt; b.x += (G.clamp(P(b).x, b.ax0 + 100, b.ax1 - 100) - b.cx()) * dt * 1.1; b.y += (b.floorY - 330 + Math.sin(b.t * 1.6) * 18 - b.y) * dt * 2; }
    const r = Math.random();
    if (r < 0.4) { for (let k = 0; k < (b.phase > 1 ? 3 : 2); k++) { yield* b.tele(0.35); R.fan(b, b.cx(), b.y + b.h * 0.7, Math.PI / 2 + (k % 2 ? 0.12 : -0.12), 9, 2.0, 210, { col: '#c8a070', r: 6, noclip: 1 }); G.Audio.sfx('shoot'); yield* b.wait(0.35); } }
    else if (r < 0.7) { yield* b.tele(0.4); const px = P(b).x; for (let i = 0; i < (b.phase > 1 ? 6 : 4); i++) { const x = px + (i - 1.5) * 110 + (Math.random() - 0.5) * 40; b.zone({ x: x - 25, y: b.floorY - 20, w: 50, h: 20, warn: 0.8, dur: 1.4, col: '#1a0a2a' }); } yield* b.wait(1.2); }
    else { yield* b.tele(0.7); G.Audio.sfx('roar'); G.FX.shake = 8; R.ring(b, b.cx(), b.cy(), 12, 170, b.t, { col: '#c8a070' }); weak(b, 1.6, '¡LA BOCA! ¡DISPARA!'); yield* b.wait(0.1); }
  }
};
S.reina.mod = null;

// 6 · TENAZAS: la grúa tira contenedores, la pinza muerde y, si falla, se queda atascada
S.cangrejo.brain = function* (b) {
  while (true) {
    b.dazed = 0; b.faceP(); yield* b.wait(b.phase > 1 ? 0.35 : 0.55);
    const r = Math.random(), dx = Math.abs(P(b).x - b.cx());
    if (r < 0.35) { yield* b.tele(0.35); G.Audio.sfx('tele'); const px = P(b).x, xs = b.phase > 1 ? [px, px - 140, px + 140, px - 280] : [px, px - 150]; for (let i = 0; i < xs.length; i++) { crates(b, [xs[i]], 1.0 + i * 0.15, { col: rnd(['#2a5a8a', '#8a2a2a', '#5a6a2a']), w: 44 }); } yield* b.wait(1.3); }
    else if (r < 0.85 || dx < 160 || b.phase < 2) {
      for (let t = 0; t < 1.4 && Math.abs(P(b).x - b.cx()) > 100;) { t += yield; b.faceP(); b.vx = b.face * 230; } b.vx = 0;
      yield* b.tele(0.6); b.snap = 0.3; G.Audio.sfx('swing'); let hit = false; const hp0 = g.player.hp;
      for (let t = 0; t < 0.2;) { t += yield; b.hit({ x: b.face > 0 ? b.cx() + 24 : b.cx() - 94, y: b.y, w: 70, h: b.h }); }
      hit = g.player.hp < hp0; if (!hit) { b.dazed = 1; weak(b, 1.4, '¡PINZA ATASCADA!'); yield* b.wait(0.1); }
    } else { b.faceP(); yield* b.tele(0.5); G.Audio.sfx('dash'); let t = 0; while (t < 2) { t += yield; b.vx = b.face * 420; if (b.hitWall) { G.FX.shake = 8; crates(b, [b.cx() + 60, b.cx() - 60, P(b).x], 0.7); break; } } b.vx = 0; yield* b.wait(0.5); }
  }
};

// 7 · EL VAQUERO DE NEÓN: duelos al desenfundar, lazo de neón (alto o bajo) y parpadeos
S.pata.init = function (b) { b.vis = 1; b.vuln = true; b.noGrav = false; b.under = 0; };
S.pata.brain = function* (b) {
  while (true) {
    b.faceP(); yield* b.wait(0.6);
    const r = Math.random();
    if (r < 0.4) { G.FX.text(b.cx(), b.y - 16, 'DESENFUNDA...', '#ff3dd0'); for (let k = 0; k < (b.phase > 1 ? 3 : 2); k++) { yield* laserShot(b, { aim: k ? 0.45 : 0.9, lock: 0.2, sp: 1000, col: '#ff3dd0', origin: () => ({ x: b.cx() + b.face * 30, y: b.y + 40 }) }); } yield* b.wait(0.4); }
    else if (r < 0.75) {
      for (let k = 0; k < (b.phase > 1 ? 3 : 2); k++) { const low = Math.random() < 0.5; G.FX.text(b.cx(), b.y - 16, low ? '¡SALTA!' : '¡AGÁCHATE... O RUEDA!', '#ff3dd0'); beamH(low ? b.floorY - 14 : b.floorY - 52, 0.75, 0.3, '#ff3dd0'); yield* b.wait(1.1); }
    } else {
      for (let t = 0; t < 0.3;) { t += yield; b.vis = Math.sin(t * 60) > 0 ? 1 : 0.2; } b.vuln = false;
      b.x = (P(b).x < (b.ax0 + b.ax1) / 2 ? b.ax1 - 120 : b.ax0 + 50); b.clampX(); b.faceP(); b.vis = 1; b.vuln = true; G.Audio.sfx('tele');
      yield* b.tele(0.3); for (let i = 0; i < 3; i++) { const p = P(b), a = Math.atan2(p.y - b.y - 40, p.x - b.cx()) + (i - 1) * 0.15; b.shot({ x: b.cx(), y: b.y + 40, vx: Math.cos(a) * 480, vy: Math.sin(a) * 480, r: 5, kind: 'bullet', ang: a, col: '#ff3dd0', life: 1.5, draw: R.drawBullet }); } G.Audio.sfx('shoot');
      weak(b, 1.0, '¡RECARGANDO!'); yield* b.wait(0.1);
    }
  }
};

// 8 · EL DESPIEZADOR: invisible salvo con la Mirada, lanza ganchos que te arrastran y cuchillas que giran
S.anguila.brain = function* (b) {
  const follow = () => { let px = b.cx(), py = b.cy(); for (const s of b.segs) { s.x += (px - s.x) * 0.35; s.y += (py - s.y) * 0.35; px = s.x; py = s.y; } };
  while (true) {
    let t = 0; const dur = 1.6 + Math.random();
    while (t < dur) { const dt = yield; t += dt; const p = P(b), tx = p.x + Math.cos(b.t * 1.3) * 220, ty = b.floorY - 170 + Math.sin(b.t * 2) * 80; b.vx += ((tx - b.cx()) * 2 - b.vx) * dt * 2; b.vy += ((ty - b.cy()) * 2 - b.vy) * dt * 2; b.x += b.vx * dt; b.y += b.vy * dt; b.face = Math.sign(b.vx) || 1; b.vis = g.echoT > 0 ? 1 : 0.25; follow(); }
    b.vis = 1; const r = Math.random();
    if (r < 0.4) { b.glowT = 1; yield* b.tele(0.5); const p = P(b), d = Math.hypot(p.x - b.cx(), p.y - b.cy()) || 1; b.vx = (p.x - b.cx()) / d * 600; b.vy = (p.y - b.cy()) / d * 600; G.Audio.sfx('dash'); for (let t2 = 0; t2 < 0.5;) { t2 += yield; b.x += b.vx * (1 / 60); b.y += b.vy * (1 / 60); follow(); } b.glowT = 0; }
    else if (r < 0.75) { yield* b.tele(0.35); for (let i = 0; i < (b.phase > 1 ? 3 : 2); i++) { const p = P(b), a = Math.atan2(p.y - b.cy(), p.x - b.cx()) + (i - 0.5) * 0.3; b.shot({ x: b.cx(), y: b.cy(), vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, r: 7, col: '#c8ccd6', noclip: 1, life: 2, onHitP: (s, pl) => { pl.vx = Math.sign(b.cx() - pl.x) * 520; pl.vy = -200; G.FX.text(pl.x + 8, pl.y - 10, '¡ENGANCHADA!', '#c8ccd6'); } }); } G.Audio.sfx('shoot'); yield* b.wait(0.6); }
    else { yield* b.tele(0.4); R.add({ kind: 'orbit', src: b, n: b.phase > 1 ? 5 : 4, r: 70, dur: 2.2, spin: 4.5 }); for (let t2 = 0; t2 < 2.2;) { const dt = yield; t2 += dt; const p = P(b); b.x += (p.x - b.cx()) * dt * 0.9; b.y += (p.y - 40 - b.cy()) * dt * 0.9; follow(); } }
    if (Math.random() < 0.35) { weak(b, 0.9, '¡AL DESCUBIERTO!'); yield* b.wait(0.1); }
  }
};

// 9 · LOS COLGADOS: tres cuerpos que se balancean como péndulos, sogas verticales y lamentos en anillo
S.coro.brain = function* (b) {
  const Part = b.parts[0].constructor;
  while (true) {
    const alive = b.parts.filter(p => p.alive);
    if (!alive.length) { if (!b.merged) { b.merged = new Part(b, b.extraHp, 80, 90); b.extraHp = 0; b.merged.x = G.clamp(P(b).x, b.ax0 + 100, b.ax1 - 180); b.merged.y = b.floorY - 300; b.parts.push(b.merged); G.FX.flash = 0.6; G.Audio.sfx('roar'); g.cutsceneLine('coro'); } yield; continue; }
    const swing = dur => function* () { for (let t = 0; t < dur;) { const dt = yield; t += dt; b.parts.forEach((p, i) => { if (!p.alive) return; const ax = p === b.merged ? (b.ax0 + b.ax1) / 2 : b.ax0 + 240 + i * 380, a = Math.sin(b.t * (p === b.merged ? 1.2 : 1.6) + i * 2) * (p === b.merged ? 0.9 : 0.6), L = p === b.merged ? 300 : 230; p.x = ax + Math.sin(a) * L - p.w / 2; p.y = b.floorY - 420 + Math.cos(a) * L - p.h / 2; p.face = Math.sign(P(b).x - p.x) || 1; }); } };
    yield* swing(1.1)();
    const r = Math.random();
    if (r < 0.45) { for (const p of alive) beamV(p.x + p.w / 2, 0.7, 0.35, '#e8e0d0'); if (b.merged) { const px = P(b).x; beamV(px - 60, 0.8, 0.35, '#e8e0d0'); beamV(px + 60, 0.8, 0.35, '#e8e0d0'); } yield* swing(1.1)(); }
    else { for (const p of alive) R.ring(b, p.x + p.w / 2, p.y + p.h / 2, b.merged ? 14 : 6, 150, b.t, { col: '#b0a0ff' }); G.Audio.sfx('tele'); yield* swing(0.8)(); }
  }
};

// 10 · EL CRUPIER: cartas afiladas, ruleta de casillas y un farol (guardia) que solo rompe el tatuaje cargado
S.centinela.block = (b, src, dir) => b.guard && dir !== 0;
S.centinela.brain = function* (b) {
  while (true) {
    b.guard = 0; b.faceP(); yield* b.wait(0.5);
    const r = Math.random();
    if (r < 0.35) { for (let k = 0; k < (b.phase > 1 ? 3 : 2); k++) { yield* b.tele(0.3); const p = P(b), a = Math.atan2(p.y - b.cy(), p.x - b.cx()); R.fan(b, b.cx(), b.cy(), a, b.phase > 1 ? 5 : 3, 0.35, 520, { r: 5, col: '#f2f2f2', life: 1.6 }); G.Audio.sfx('swing'); yield* b.wait(0.3); } }
    else if (r < 0.65) {
      G.FX.text(b.cx(), b.y - 16, 'RIEN NE VA PLUS', '#ffd36b'); yield* b.tele(0.4);
      const n = 7, w = (b.ax1 - b.ax0) / n, safe = Math.floor(Math.random() * n);
      for (let i = 0; i < n; i++) if (i !== safe) b.zone({ x: b.ax0 + i * w + 2, y: b.floorY - 40, w: w - 4, h: 40, warn: 1.2, dur: 0.35, col: i % 2 ? '#d7263d' : '#1a1a22' });
      yield* b.wait(1.7);
    } else {
      b.guard = 1; G.FX.text(b.cx(), b.y - 16, 'FAROL', '#f2f2f2'); const hp0 = b.hp;
      for (let t = 0; t < 2.2 && b.guard;) { t += yield; b.faceP(); b.vx = Math.abs(P(b).x - b.cx()) > 50 ? b.face * 110 : 0; if (Math.abs(P(b).x - b.cx()) < 60) { yield* b.tele(0.25); b.slash = 0.18; G.Audio.sfx('swing'); for (let t2 = 0; t2 < 0.18;) { t2 += yield; b.hit({ x: b.face > 0 ? b.cx() : b.cx() - 70, y: b.y + 10, w: 70, h: 40 }); } } }
      b.vx = 0; b.guard = 0;
    }
  }
};
const baseBossHit = G.Boss.prototype.takeHit;
G.Boss.prototype.takeHit = function (d, dir, src) {
  if (this.kind === 'centinela' && this.guard && dir === 0) { this.guard = 0; const r = baseBossHit.call(this, d, dir, src); weak(this, 1.6, '¡FAROL DESCUBIERTO!'); return r; }
  return baseBossHit.call(this, d, dir, src);
};

// 11 · LA MADRE: bastón-rifle con mira, subasta de mazazos, guardaespaldas y bastonazo
function* madre(b, mode) {
  let guardCD = 3;
  while (true) {
    const fast = b.phase > 1 || mode === 2; b.faceP(); yield* b.wait(fast ? 0.35 : 0.6); guardCD -= 0.6;
    const r = Math.random();
    if (r < 0.3) { for (let k = 0; k < (fast ? 2 : 1); k++) yield* laserShot(b, { aim: k ? 0.5 : 0.85, lock: 0.22, sp: 950, col: '#ffd36b', origin: () => ({ x: b.cx() + b.face * 16, y: b.y + 18 }) }); }
    else if (r < 0.55) { G.FX.text(b.cx(), b.y - 16, 'A LA UNA... A LAS DOS...', '#ffd36b'); const px = P(b).x, dir = Math.sign(px - b.cx()) || 1; for (let i = 0; i < 3; i++) b.zone({ x: px - 30 + dir * (i - 1) * 70, y: b.floorY - 60, w: 60, h: 60, warn: 0.7 + i * 0.3, dur: 0.2, col: '#c9a227' }); yield* b.wait(1.5); G.FX.text(b.cx(), b.y - 16, '¡ADJUDICADO!', '#ffd36b'); }
    else if (r < 0.7 && guardCD <= 0) { guardCD = 9; yield* b.tele(0.4); G.FX.text(b.cx(), b.y - 16, '¡CHICOS!', '#ff2a3a'); R.spawnAdd(mode === 2 ? 'escopetero' : 'maton', b.ax0 + 40, b.floorY, 2); R.spawnAdd('navajero', b.ax1 - 40, b.floorY, 2); yield* b.wait(0.6); }
    else {
      yield* b.tele(0.4); G.Audio.sfx('dash'); const dir = b.face; for (let t = 0; t < 0.35;) { t += yield; b.vx = dir * 520; b.swing = Math.sin(t * 20) * 0.6; b.hit({ x: b.x - 10, y: b.y, w: b.w + 20, h: b.h }); } b.vx = 0; b.swing = 0;
      if (mode === 2) R.fan(b, b.cx(), b.y + 20, -Math.PI / 2, 9, 2.6, 240, { col: '#ffd36b' });
      weak(b, 0.8, '¡SIN ALIENTO!'); yield* b.wait(0.1);
    }
  }
}
S.oyama.brain = function* (b) { yield* madre(b, 1); };

// 12 · LA BESTIA DEL FONDO: tentáculos que brotan del suelo, marea de tinta, espiral y mordisco. Fase 3: La Madre
S.campana.brain = function* (b) {
  if (b.phase === 3) { yield* madre(b, 2); return; }
  while (true) {
    for (let t = 0; t < 1.6;) { const dt = yield; t += dt; b.x += (G.clamp(P(b).x, b.ax0 + 160, b.ax1 - 160) - b.cx()) * dt * 1.2; b.y = b.floorY - 360 + Math.sin(b.t * 1.5) * 20; b.swing = Math.sin(b.t * 2.4) * 0.25; }
    const r = Math.random();
    if (r < 0.3) { const px = P(b).x, n = b.phase > 1 ? 6 : 4; for (let i = 0; i < n; i++) b.zone({ x: px - 30 + (i - (n - 1) / 2) * 90, y: b.floorY - 150, w: 46, h: 150, warn: 0.8 + (i % 2) * 0.25, dur: 0.45, col: '#2a0a3a' }); yield* b.wait(1.5); }
    else if (r < 0.5) { G.FX.text(b.cx(), b.y + b.h + 10, '¡SUBE! ¡LA MAREA!', '#b07aff'); b.zone({ x: b.ax0 - 64, y: b.floorY - 22, w: b.ax1 - b.ax0 + 128, h: 22, warn: 1.1, dur: 0.5, col: '#1a0a2a' }); yield* b.wait(1.8); }
    else if (r < 0.8) { yield* b.tele(0.4); const n = b.phase > 1 ? 40 : 26; for (let i = 0; i < n; i++) { const a = i * 0.42 + b.t; b.shot({ x: b.cx(), y: b.y + b.h * 0.6, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, r: 6, col: '#b07aff', noclip: 1, life: 4 }); if (b.phase > 1) b.shot({ x: b.cx(), y: b.y + b.h * 0.6, vx: Math.cos(a + 3.14) * 170, vy: Math.sin(a + 3.14) * 170, r: 6, col: '#ff6ad5', noclip: 1, life: 4 }); yield* b.wait(0.06); } yield* b.wait(0.4); }
    else { yield* b.tele(0.6); const p = P(b); yield* b.moveTo(p.x, b.floorY - b.h / 2 - 10, 520, 20); G.FX.shake = 12; G.Audio.sfx('slam'); R.ring(b, b.cx(), b.floorY - 10, 12, 200, 0, { col: '#b07aff' }); weak(b, 1.2, '¡EL OJO! ¡DISPARA!'); yield* b.wait(0.1); yield* b.moveTo(b.cx(), b.floorY - 300, 300, 20); }
  }
};

// ocultar jefes enterrados y dibujar la diana cuando están expuestos
for (const k in S) { const d = S[k].draw; S[k].draw = function (ctx, b, t) { if (b.hidden) return; d(ctx, b, t); if (b.stagger > 0) { const x = b.cx(), y = b.cy(), r = 16 + Math.sin(t * 10) * 3; ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.moveTo(x - r - 6, y); ctx.lineTo(x - r + 4, y); ctx.moveTo(x + r - 4, y); ctx.lineTo(x + r + 6, y); ctx.moveTo(x, y - r - 6); ctx.lineTo(x, y - r + 4); ctx.moveTo(x, y + r - 4); ctx.lineTo(x, y + r + 6); ctx.stroke(); } }; }
// al morir un jefe, sus refuerzos se retiran
const baseDef = g.onBossDefeated; g.onBossDefeated = function (b) { for (const e of g.enemies) if (e.add && e.alive) { e.alive = false; G.FX.burst(e.x + e.w / 2, e.y + e.h / 2, 10, '#a99cb8', 150); } R.fx = []; return baseDef.call(this, b); };
S.campana.hp = 1500; // sin disparo hacia arriba la pelea final se alargaba demasiado
})();
