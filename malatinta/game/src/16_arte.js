// MALA TINTA — arte propio: jefes, NPCs, objetos y pantalla de título (sustituye los dibujos del motor)
(function () {
'use strict';
const G = globalThis.G, S = G.BOSS_SPECS, OUT = '#07060a', TILE = G.TILE;
const tick = (b, k) => { if (b[k] > 0) b[k] -= 1 / 60; return b[k] > 0; }; // los temporizadores visuales viven en el dibujo
const eye = (ctx, x, y, col, r) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); G.glow(ctx, x, y, r * 3, G.rgba(col, 1), 0.6); };
const head = (ctx, x, y, r, skin) => { ctx.fillStyle = skin; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke(); };
const blade = (ctx, x, y, ang, len, col, w) => { ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.strokeStyle = OUT; ctx.lineWidth = (w || 3) + 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w || 3; ctx.stroke(); ctx.restore(); };
const arc = (ctx, x, y, r, a0, a1, col, w) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r, a0, a1); ctx.stroke(); };
const neonLine = (ctx, col, w, fn) => { ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = G.lowFx ? 0 : 12; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); fn(); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = w * 0.35; ctx.stroke(); ctx.restore(); };

// ===== BRUNO EL BARRIL =====
S.badajo.draw = function (ctx, b, t) {
  const cx = b.cx(), cy = b.cy(), f = b.face;
  if (!b.rolling) { // brazos y cabeza asomando del barril
    ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(cx - 22, cy); ctx.lineTo(cx - 34, cy - 14 + Math.sin(t * 3) * 3); ctx.moveTo(cx + 22, cy); ctx.lineTo(cx + 34, cy - 14 - Math.sin(t * 3) * 3); ctx.stroke();
    ctx.strokeStyle = '#c98a6a'; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.fillStyle = '#3a7a3a'; ctx.fillRect(cx + f * 34 - 3, cy - 30, 6, 14); // botella
    head(ctx, cx + f * 3, cy - 30, 11, '#c98a6a');
    ctx.fillStyle = '#2a1a14'; ctx.fillRect(cx + f * 3 - 11, cy - 42, 22, 5); // gorra
    ctx.fillStyle = OUT; ctx.fillRect(cx + f * 7 - 2, cy - 32, 4, 2); ctx.fillRect(cx + f * 3 - 6, cy - 24, 12, 2);
    ctx.fillStyle = '#ffd24a'; ctx.fillRect(cx + f * 3 - 1, cy - 24, 3, 2); // diente de oro
  }
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(b.rolling ? t * 14 * f : Math.sin(t * 2) * 0.05);
  ctx.fillStyle = '#6a4024'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, 24, 26, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#3a2414'; ctx.lineWidth = 1.5; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 8, -25); ctx.quadraticCurveTo(i * 10, 0, i * 8, 25); ctx.stroke(); }
  ctx.strokeStyle = '#8a8a96'; ctx.lineWidth = 3.5; for (const y of [-14, 14]) { ctx.beginPath(); ctx.moveTo(-22, y); ctx.lineTo(22, y); ctx.stroke(); }
  ctx.fillStyle = '#ff3d6e'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('XXX', 0, 4);
  ctx.restore();
};

// ===== EL REY DE LAS RATAS =====
S.grillo.draw = function (ctx, b, t) {
  const x = b.x, y = b.y, f = b.face, cx = b.cx();
  ctx.strokeStyle = '#c98a8a'; ctx.lineWidth = 1.6; // colas anudadas
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(cx - f * 8, y + 28); ctx.quadraticCurveTo(cx - f * (20 + i * 4), y + 10 + Math.sin(t * 5 + i) * 8, cx - f * (26 + i * 3), y + 36); ctx.stroke(); }
  for (let i = 0; i < 7; i++) { // ratas apelotonadas
    const rx = cx - 16 + (i % 4) * 10 + Math.sin(t * 9 + i) * 1.5, ry = y + 14 + Math.floor(i / 4) * 12;
    ctx.fillStyle = i % 2 ? '#4a4248' : '#5a5058'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(rx, ry + 6, 10, 7, f * 0.2, 0, 7); ctx.fill(); ctx.stroke();
    eye(ctx, rx + f * 6, ry + 4, '#ff2a2a', 1.2);
  }
  ctx.fillStyle = '#5a5058'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(cx + f * 16, y + 14, 11, 9, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + f * 24, y + 10); ctx.lineTo(cx + f * 34, y + 16); ctx.lineTo(cx + f * 24, y + 20); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c98a8a'; ctx.beginPath(); ctx.arc(cx + f * 12, y + 5, 3.5, 0, 7); ctx.fill(); ctx.stroke();
  eye(ctx, cx + f * 22, y + 12, '#ff2a2a', 2.2);
  ctx.fillStyle = '#ffd24a'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx + f * 8, y + 4); for (let i = 0; i < 5; i++) ctx.lineTo(cx + f * (8 + i * 4), y - (i % 2 ? 2 : 7)); ctx.lineTo(cx + f * 24, y + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (tick(b, 'chirp')) G.FX.ring(cx, y + 20, 10, 60, 'rgba(157,255,58,1)', 0.2, 2);
};

// ===== EL PADRE ANSELMO =====
S.pastor.draw = function (ctx, b, t) {
  ctx.globalAlpha = b.vis; const cx = b.cx(), y = b.y, f = b.face, h = b.h;
  ctx.fillStyle = 'rgba(40,60,70,0.5)'; for (let i = 0; i < 5; i++) ctx.fillRect(cx - 14 + i * 7, y + h - 2 + Math.sin(t * 4 + i) * 2, 2, 5); // goteo
  ctx.fillStyle = '#121016'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; // sotana empapada
  ctx.beginPath(); ctx.moveTo(cx - 19, y + h); ctx.quadraticCurveTo(cx - 16, y + 30, cx, y + 22); ctx.quadraticCurveTo(cx + 16, y + 30, cx + 19, y + h);
  for (let i = 0; i < 5; i++) ctx.lineTo(cx + 19 - i * 9.5, y + h - 3 + Math.sin(t * 3 + i) * 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f2f2f2'; ctx.fillRect(cx - 4, y + 23, 8, 3); // alzacuellos
  ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, y + 30); ctx.lineTo(cx, y + 46); ctx.moveTo(cx - 5, y + 35); ctx.lineTo(cx + 5, y + 35); ctx.stroke();
  head(ctx, cx + f * 2, y + 13, 9, '#9a8a80');
  ctx.fillStyle = '#d8d8d8'; ctx.beginPath(); ctx.arc(cx + f * 2, y + 9, 9.5, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  ctx.fillStyle = OUT; ctx.fillRect(cx + f * 5 - 2, y + 12, 4, 2); ctx.fillRect(cx + f * 1 - 4, y + 18, 7, 1.5);
  const sw = tick(b, 'sweep') ? (0.3 - b.sweep) / 0.3 : 0, a = b.sweep > 0 ? -1.2 + sw * 2.6 : -1.4;
  ctx.save(); ctx.translate(cx + f * 12, y + 40); ctx.scale(f, 1); ctx.rotate(a); // bichero: pértiga con gancho
  ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 20); ctx.lineTo(0, -72); ctx.stroke();
  ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = OUT; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, -72); ctx.lineTo(0, -82); ctx.arc(7, -74, 7, Math.PI, Math.PI * 2.3); ctx.stroke();
  ctx.strokeStyle = '#a8acb8'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();
  if (b.sweep > 0) arc(ctx, cx, y + 50, 120, f > 0 ? -0.8 : Math.PI - 0.6, f > 0 ? 0.6 : Math.PI + 0.8, 'rgba(180,220,255,0.55)', 8);
  ctx.globalAlpha = 1;
};

// ===== LAS GEMELAS GARFIO =====
S.hermanas.draw = function (ctx, b, t) {
  b.parts.forEach((p, i) => {
    if (!p.alive) return; const cx = p.x + p.w / 2, y = p.y, sw = Math.sin(t * 3 + i * 2) * 4;
    ctx.strokeStyle = '#6a5a4a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, y - 400); ctx.lineTo(cx + sw, y + 2); ctx.stroke(); // cabo
    if (p.teleT > 0) G.glow(ctx, cx, y + 20, 50, 'rgba(255,40,40,1)', 0.6);
    ctx.save(); if (p.flash > 0) ctx.filter = 'brightness(2.2)';
    const col = i ? '#2a3a5a' : '#5a1a2a';
    ctx.fillStyle = col; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 9, y + 38); ctx.lineTo(cx - 6, y + 12); ctx.lineTo(cx + 6, y + 12); ctx.lineTo(cx + 9, y + 38); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = OUT; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx - 3, y + 38); ctx.lineTo(cx - 6, y + 46); ctx.moveTo(cx + 3, y + 38); ctx.lineTo(cx + 6, y + 46); ctx.stroke();
    head(ctx, cx + sw * 0.3, y + 6, 7, '#d8a080');
    ctx.fillStyle = i ? '#e8e070' : '#141018'; ctx.beginPath(); ctx.arc(cx + sw * 0.3, y + 3, 7.5, Math.PI, 0); ctx.fill(); ctx.fillRect(cx - 8 + (i ? 12 : 0), y + 2, 4, 14);
    ctx.fillStyle = '#ffd24a'; ctx.fillRect(cx - 2, y + 9, 4, 1.6); // dientes de oro
    ctx.strokeStyle = '#c9ccd6'; ctx.lineWidth = 2.5; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + s * 9, y + 18); ctx.lineTo(cx + s * 14, y + 26); ctx.arc(cx + s * 11, y + 30, 4, -0.5, Math.PI + 0.5, s < 0); ctx.stroke(); } // garfios
    ctx.restore();
  });
};

// ===== EL MASCARÓN =====
S.reina.draw = function (ctx, b, t) {
  const cx = b.cx(), y = b.y;
  ctx.strokeStyle = '#6a5a4a'; ctx.lineWidth = 4; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(cx + i * 22, y + 10); ctx.lineTo(cx + i * 50, y - 600); ctx.stroke(); }
  ctx.fillStyle = '#5a3a22'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; // pelo tallado ondulante
  for (let i = 0; i < 7; i++) { const a = Math.PI * (0.15 + i * 0.12), r = 52 + Math.sin(t * 2 + i) * 4; ctx.beginPath(); ctx.ellipse(cx + Math.cos(a + Math.PI) * 18, y + 30 + Math.sin(a) * r * 0.9, 14, 34, a, 0, 7); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = '#8a5a34'; ctx.beginPath(); ctx.moveTo(cx - 30, y + 60); ctx.quadraticCurveTo(cx, y + 50, cx + 30, y + 60); ctx.lineTo(cx + 18, y + 110); ctx.lineTo(cx - 18, y + 110); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#4a2a14'; ctx.lineWidth = 1.5; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(cx - 20 + i * 12, y + 64); ctx.lineTo(cx - 14 + i * 8, y + 108); ctx.stroke(); }
  ctx.fillStyle = '#a8724a'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx, y + 34, 20, 26, 0, 0, 7); ctx.fill(); ctx.stroke(); // rostro de madera
  ctx.fillStyle = '#e8e0d0'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(cx - 26 + (i * 37) % 52, y + 70 + (i * 23) % 36, 2.5, 0, 7); ctx.fill(); } // percebes
  const o = 4 + Math.sin(t * 6) * 2; ctx.fillStyle = '#1a0806'; ctx.beginPath(); ctx.ellipse(cx, y + 48, 7, o, 0, 0, 7); ctx.fill();
  eye(ctx, cx - 8, y + 30, '#ffb02e', 3); eye(ctx, cx + 8, y + 30, '#ffb02e', 3);
  ctx.strokeStyle = 'rgba(20,10,10,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 8, y + 34); ctx.lineTo(cx - 9, y + 46); ctx.moveTo(cx + 8, y + 34); ctx.lineTo(cx + 9, y + 44); ctx.stroke(); // lágrimas de brea
};

// ===== TENAZAS =====
S.cangrejo.draw = function (ctx, b, t) {
  const cx = b.cx(), y = b.y, f = b.face, mv = Math.abs(b.vx) > 10;
  ctx.strokeStyle = OUT; ctx.lineWidth = 4; for (let i = 0; i < 4; i++) { const lx = cx - 26 + i * 17; ctx.beginPath(); ctx.moveTo(lx, y + 30); ctx.lineTo(lx - 8, y + 36); ctx.lineTo(lx - 4 + Math.sin(t * (mv ? 25 : 3) + i) * 4, y + 44); ctx.stroke(); }
  ctx.strokeStyle = '#c98a2a'; ctx.lineWidth = 2; for (let i = 0; i < 4; i++) { const lx = cx - 26 + i * 17; ctx.beginPath(); ctx.moveTo(lx, y + 30); ctx.lineTo(lx - 8, y + 36); ctx.stroke(); }
  ctx.fillStyle = '#c98a2a'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 36, y + 30); ctx.lineTo(cx - 30, y + 12); ctx.lineTo(cx + 30, y + 12); ctx.lineTo(cx + 36, y + 30); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = OUT; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(cx - 30 + i * 11, y + 30); ctx.lineTo(cx - 25 + i * 11, y + 12); ctx.lineTo(cx - 22 + i * 11, y + 12); ctx.lineTo(cx - 27 + i * 11, y + 30); ctx.fill(); } // franjas de peligro
  ctx.fillStyle = '#5a3a24'; ctx.fillRect(cx - f * 26 - 9, y - 6, 18, 18); ctx.strokeRect(cx - f * 26 - 9, y - 6, 18, 18); // cajas de contrabando
  ctx.fillStyle = '#3a4a5a'; ctx.fillRect(cx - 10, y - 4, 22, 16); ctx.strokeRect(cx - 10, y - 4, 22, 16); // cabina
  ctx.fillStyle = 'rgba(160,220,255,0.5)'; ctx.fillRect(cx + f * 2 - 6, y - 1, 12, 7);
  head(ctx, cx + f * 1, y + 2, 4, '#c99a7a');
  const sn = b.snap > 0 ? 18 : 0; tick(b, 'snap');
  ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(cx + f * 30, y + 20); ctx.lineTo(cx + f * (38 + sn), y + 20); ctx.stroke();
  ctx.fillStyle = '#a8acb8'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx + f * (42 + sn), y + 20, 15, 13, 0, 0, 7); ctx.fill(); ctx.stroke(); // pinza de acero (escudo)
  ctx.fillStyle = OUT; ctx.beginPath(); ctx.moveTo(cx + f * (46 + sn), y + 20); ctx.lineTo(cx + f * (60 + sn), y + 12 - (b.snap > 0 ? 0 : 4)); ctx.lineTo(cx + f * (60 + sn), y + 26 + (b.snap > 0 ? 0 : 4)); ctx.fill();
  eye(ctx, cx + f * 20, y + 18, b.dazed ? '#ffe9a0' : '#ff2a2a', 2.5); // piloto
};

// ===== EL VAQUERO DE NEÓN =====
S.pata.draw = function (ctx, b, t) {
  if (b.vis <= 0) return;
  const cx = b.cx(), y = b.y, f = b.face, on = Math.sin(t * 17) > -0.85;
  ctx.save(); ctx.beginPath(); ctx.rect(b.x - 200, y - 400, b.w + 400, b.floorY - y + 400); ctx.clip();
  ctx.fillStyle = '#15121c'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.fillRect(cx - 30, y + 30, 60, 160); ctx.strokeRect(cx - 30, y + 30, 60, 160); // chasis del cartel
  const P = on ? '#ff4fd8' : '#5a2a50', C = on ? '#6ae4ff' : '#24485a', Y = on ? '#ffd24a' : '#5a4a20';
  neonLine(ctx, C, 3.5, () => { ctx.moveTo(cx - 18, y + 54); ctx.lineTo(cx - 14, y + 110); ctx.lineTo(cx + 14, y + 110); ctx.lineTo(cx + 18, y + 54); ctx.closePath(); }); // torso
  neonLine(ctx, C, 3.5, () => { ctx.moveTo(cx - 12, y + 110); ctx.lineTo(cx - 14, y + 170); ctx.moveTo(cx + 12, y + 110); ctx.lineTo(cx + 14, y + 170); }); // piernas
  neonLine(ctx, P, 3.5, () => { ctx.moveTo(cx - 18, y + 58); ctx.lineTo(cx - 34, y + 80 + Math.sin(t * 4) * 6); ctx.moveTo(cx + 18, y + 58); ctx.lineTo(cx + f * 40, y + 40); ctx.lineTo(cx + f * 52, y + 38); }); // brazo que apunta
  neonLine(ctx, Y, 3, () => { ctx.arc(cx, y + 36, 14, 0, 7); }); // cabeza
  neonLine(ctx, P, 4, () => { ctx.moveTo(cx - 30, y + 22); ctx.quadraticCurveTo(cx, y + 30, cx + 30, y + 22); ctx.moveTo(cx - 14, y + 24); ctx.lineTo(cx - 10, y + 2); ctx.lineTo(cx + 10, y + 2); ctx.lineTo(cx + 14, y + 24); }); // sombrero
  if (on) { eye(ctx, cx - 5 + f * 2, y + 34, '#ffffff', 2); eye(ctx, cx + 5 + f * 2, y + 34, '#ffffff', 2); }
  ctx.fillStyle = Y; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('HOTEL OVIDIA', cx, y + 128);
  ctx.restore();
  if (on && Math.random() < 0.08) G.FX.burst(cx + (Math.random() - 0.5) * 50, y + 60 + Math.random() * 80, 3, '#ffe9a0', 160);
};

// ===== EL DESPIEZADOR (solo se ve con la Mirada) =====
S.anguila.draw = function (ctx, b, t) {
  const vis = G.game.echoT > 0 || b.glowT ? 1 : 0.14 + 0.06 * Math.sin(t * 5);
  b.vis = 1;
  let px = b.cx(), py = b.cy();
  for (const s of b.segs) { s.x += (px - s.x) * 0.35; s.y += (py - s.y) * 0.35; px = s.x; py = s.y; }
  ctx.globalAlpha = vis;
  for (let i = b.segs.length - 1; i >= 0; i--) { // cadena con ganchos de carnicero
    const s = b.segs[i]; ctx.strokeStyle = '#8a8a96'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(s.x, s.y, 5, 3, i * 1.3, 0, 7); ctx.stroke();
    if (i % 3 === 2) { ctx.strokeStyle = '#c9ccd6'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x, s.y + 8); ctx.arc(s.x + 4, s.y + 8, 4, Math.PI, Math.PI * 2.4, true); ctx.stroke(); }
  }
  const an = Math.atan2(b.vy, b.vx);
  ctx.fillStyle = 'rgba(200,190,170,0.9)'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(b.cx(), b.cy(), 18, 20, an * 0.2, 0, 7); ctx.fill(); ctx.stroke(); // saco de arpillera
  ctx.strokeStyle = '#6a5a4a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(b.cx() - 14, b.cy() + 10); ctx.lineTo(b.cx() + 14, b.cy() + 10); ctx.stroke(); // cuerda al cuello
  ctx.fillStyle = 'rgba(200,0,20,0.7)'; ctx.beginPath(); ctx.arc(b.cx() - 6, b.cy() + 14, 3, 0, 7); ctx.arc(b.cx() + 4, b.cy() + 16, 2, 0, 7); ctx.fill();
  eye(ctx, b.cx() + b.face * 6 - 5, b.cy() - 3, '#ff2a2a', 2.6); eye(ctx, b.cx() + b.face * 6 + 5, b.cy() - 3, '#ff2a2a', 2.6);
  ctx.globalAlpha = 1;
};

// ===== LOS COLGADOS =====
S.coro.draw = function (ctx, b, t) {
  b.parts.forEach((p, i) => {
    if (!p.alive) return; const cx = p.x + p.w / 2, cy = p.y + p.h / 2, big = p === b.merged, sc = big ? 1.7 : 1, sw = Math.sin(t * 1.6 + i) * 0.12;
    ctx.strokeStyle = '#8a8a96'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy - 500); ctx.lineTo(cx, cy - 30 * sc); ctx.stroke();
    if (p.teleT > 0) G.glow(ctx, cx, cy, 60, 'rgba(255,40,40,1)', 0.6);
    ctx.save(); if (p.flash > 0) ctx.filter = 'brightness(2.2)';
    ctx.translate(cx, cy - 30 * sc); ctx.rotate(sw); ctx.scale(sc, sc);
    ctx.strokeStyle = '#c9ccd6'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 4); ctx.arc(4, 4, 4, Math.PI, Math.PI * 2.4, true); ctx.stroke(); // gancho
    ctx.fillStyle = big ? 'rgba(200,120,130,0.85)' : 'rgba(210,215,225,0.75)'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; // cuerpo envuelto en plástico
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.quadraticCurveTo(-16, 20, -12, 46); ctx.quadraticCurveTo(0, 56, 12, 46); ctx.quadraticCurveTo(16, 20, 0, 6); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(-12, 16 + k * 9); ctx.lineTo(12, 20 + k * 9); ctx.stroke(); }
    ctx.fillStyle = 'rgba(160,10,20,0.75)'; ctx.beginPath(); ctx.arc(-3, 30, 4, 0, 7); ctx.arc(4, 38, 3, 0, 7); ctx.fill();
    const o = 0.5 + 0.5 * Math.sin(t * 6 + i);
    eye(ctx, -4, 16, big ? '#ff2a2a' : '#ffffff', 1.8); eye(ctx, 4, 16, big ? '#ff2a2a' : '#ffffff', 1.8);
    ctx.fillStyle = '#1a0a0a'; ctx.beginPath(); ctx.ellipse(0, 24, 3, 1 + o * 3, 0, 0, 7); ctx.fill();
    ctx.restore();
    if (Math.random() < 0.04) G.FX.add({ x: cx + (Math.random() - 0.5) * 10, y: cy + 20 * sc, vx: 0, vy: 60, life: 0.6, max: 0.6, col: 'rgba(200,0,20,0.8)', size: 2, g: 0, drag: 1 });
  });
};

// ===== EL CRUPIER =====
S.centinela.draw = function (ctx, b, t) {
  const cx = b.cx(), y = b.y, f = b.face;
  ctx.fillStyle = '#111016'; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
  ctx.fillRect(cx - 9, y + 40, 7, 20); ctx.fillRect(cx + 2, y + 40, 7, 20); ctx.strokeRect(cx - 9, y + 40, 7, 20); ctx.strokeRect(cx + 2, y + 40, 7, 20);
  ctx.beginPath(); ctx.moveTo(cx - 15, y + 14); ctx.lineTo(cx + 15, y + 14); ctx.lineTo(cx + 11, y + 44); ctx.lineTo(cx - 11, y + 44); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7a1020'; ctx.fillRect(cx - 6, y + 16, 12, 22); // chaleco
  ctx.fillStyle = '#f2f2f2'; ctx.fillRect(cx - 2, y + 15, 4, 22);
  ctx.fillStyle = OUT; ctx.beginPath(); ctx.moveTo(cx - 5, y + 14); ctx.lineTo(cx, y + 17); ctx.lineTo(cx + 5, y + 14); ctx.lineTo(cx + 5, y + 20); ctx.lineTo(cx, y + 17); ctx.lineTo(cx - 5, y + 20); ctx.fill(); // pajarita
  head(ctx, cx, y + 6, 9, '#d8b090');
  ctx.fillStyle = 'rgba(40,160,80,0.75)'; ctx.beginPath(); ctx.moveTo(cx - 12, y + 2); ctx.lineTo(cx + 12, y + 2); ctx.lineTo(cx + f * 16, y + 6); ctx.lineTo(cx - f * 2, y + 5); ctx.closePath(); ctx.fill(); // visera verde
  ctx.fillStyle = '#141018'; ctx.fillRect(cx - 9, y - 4, 18, 6);
  ctx.fillStyle = OUT; ctx.fillRect(cx + f * 4 - 2, y + 7, 4, 1.6); ctx.fillRect(cx - 3, y + 11, 8, 1.4); // sonrisa fina
  const sw = tick(b, 'slash');
  blade(ctx, cx + f * 14, y + 26, f > 0 ? (sw ? 0 : -0.9) : (sw ? Math.PI : Math.PI + 0.9), 52, '#e8e8f0', 2.5); // estoque del bastón
  if (b.guard) { ctx.save(); ctx.translate(cx + f * 18, y + 28); for (let k = -2; k <= 2; k++) { ctx.save(); ctx.rotate(k * 0.18); ctx.fillStyle = '#f2f2f2'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.fillRect(-5, -20, 10, 15); ctx.strokeRect(-5, -20, 10, 15); ctx.fillStyle = k % 2 ? '#d7263d' : OUT; ctx.fillRect(-2, -16, 4, 4); ctx.restore(); } ctx.restore(); } // abanico de cartas
  if (sw) arc(ctx, cx, y + 26, 62, f > 0 ? -0.6 : Math.PI - 0.6, f > 0 ? 0.6 : Math.PI + 0.6, 'rgba(255,210,90,0.6)', 6);
};

// ===== LA MADRE =====
function drawMadre(ctx, b, t, broken) {
  ctx.globalAlpha = b.vis; const cx = b.cx(), y = b.y, f = b.face;
  G.glow(ctx, cx, y + 26, 50, broken ? 'rgba(140,80,255,1)' : 'rgba(255,210,90,1)', 0.3);
  ctx.fillStyle = broken ? '#1a1030' : '#e8dcc8'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; // abrigo de pieles
  ctx.beginPath(); ctx.moveTo(cx - 15, y + 54); ctx.lineTo(cx - 10, y + 13); ctx.lineTo(cx + 10, y + 13); ctx.lineTo(cx + 15, y + 54); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#b0102a'; ctx.beginPath(); ctx.moveTo(cx - 4, y + 15); ctx.lineTo(cx + 4, y + 15); ctx.lineTo(cx + 6, y + 54); ctx.lineTo(cx - 6, y + 54); ctx.closePath(); ctx.fill(); // vestido rojo
  ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(cx, y + 17, 1.8, 0, 7); ctx.arc(cx - 3, y + 16, 1.4, 0, 7); ctx.arc(cx + 3, y + 16, 1.4, 0, 7); ctx.fill(); // collar
  head(ctx, cx, y + 6, 8, '#e8c0a8');
  ctx.fillStyle = '#f2f2f6'; ctx.beginPath(); ctx.arc(cx - f * 1, y + 2, 8.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill(); ctx.beginPath(); ctx.arc(cx - f * 7, y - 2, 5, 0, 7); ctx.fill(); // moño blanco
  ctx.fillStyle = '#b0102a'; ctx.fillRect(cx + f * 1 - 3, y + 10, 6, 1.8); // labios
  ctx.fillStyle = OUT; ctx.fillRect(cx + f * 3 - 2, y + 5, 4, 1.6);
  if (broken) { ctx.strokeStyle = '#7a5aff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx - 5, y - 2); ctx.lineTo(cx, y + 6); ctx.lineTo(cx - 3, y + 14); ctx.moveTo(cx + 4, y + 2); ctx.lineTo(cx + 6, y + 12); ctx.stroke(); G.glow(ctx, cx, y + 6, 18, 'rgba(176,122,255,1)', 0.5); }
  const sw = tick(b, 'slash');
  ctx.save(); ctx.translate(cx + f * 10, y + 28); ctx.rotate(f > 0 ? (sw ? 0.1 : -1.1) : (sw ? Math.PI - 0.1 : Math.PI + 1.1)); // aguja-estilete de tatuar
  ctx.fillStyle = '#c9a227'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.fillRect(-2, -4, 12, 8); ctx.strokeRect(-2, -4, 12, 8);
  ctx.strokeStyle = OUT; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(46, 0); ctx.stroke(); ctx.strokeStyle = '#e8e8f0'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#7a5aff'; ctx.beginPath(); ctx.arc(46, 0, 2.6, 0, 7); ctx.fill(); ctx.restore();
  if (sw) arc(ctx, cx, y + 28, 50, f > 0 ? -0.8 : Math.PI - 0.8, f > 0 ? 0.8 : Math.PI + 0.8, 'rgba(176,122,255,0.7)', 7);
  ctx.globalAlpha = 1;
}
S.oyama.draw = function (ctx, b, t) { drawMadre(ctx, b, t); };

// ===== LA BESTIA DEL FONDO =====
S.campana.draw = function (ctx, b, t) {
  if (b.oya) { drawMadre(ctx, b, t, true); return; }
  const cx = b.cx(), y = b.y;
  ctx.strokeStyle = '#0c0818'; ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) { ctx.lineWidth = 14 - Math.abs(i) * 2; ctx.beginPath(); ctx.moveTo(cx + i * 30, y + 40); ctx.bezierCurveTo(cx + i * 50 + Math.sin(t + i) * 30, y - 200, cx + i * 90, y - 300, cx + i * 120, y - 640); ctx.stroke(); }
  ctx.save(); ctx.translate(cx, y); ctx.rotate(b.swing || 0);
  G.glow(ctx, 0, 80, 170, 'rgba(120,60,255,1)', 0.35 + 0.1 * Math.sin(t * 4));
  ctx.fillStyle = '#100a20'; ctx.strokeStyle = OUT; ctx.lineWidth = 4; // masa de tinta con forma de corazón
  const beat = 1 + Math.max(0, Math.sin(t * 5)) * 0.05; ctx.scale(beat, beat);
  ctx.beginPath(); ctx.moveTo(0, 160); ctx.bezierCurveTo(-110, 100, -90, 0, -40, 8); ctx.quadraticCurveTo(-10, 12, 0, 40); ctx.quadraticCurveTo(10, 12, 40, 8); ctx.bezierCurveTo(90, 0, 110, 100, 0, 160); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(176,122,255,0.6)'; ctx.lineWidth = 2; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-60 + i * 24, 40); ctx.quadraticCurveTo(-50 + i * 20 + Math.sin(t * 2 + i) * 8, 90, -30 + i * 12, 140); ctx.stroke(); } // venas
  for (let i = 0; i < 5; i++) { const ex = -55 + i * 27, ey = 50 + (i % 2) * 40; ctx.fillStyle = '#e8e0ff'; ctx.beginPath(); ctx.ellipse(ex, ey, 7, 5, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#7a5aff'; ctx.beginPath(); ctx.arc(ex + Math.sin(t + i) * 2, ey, 2.6, 0, 7); ctx.fill(); } // ojos de la tinta
  ctx.fillStyle = '#e8c0a8'; ctx.beginPath(); ctx.ellipse(0, 92, 16, 20, 0, 0, 7); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke(); // el rostro de La Madre, fundido
  ctx.fillStyle = '#f2f2f6'; ctx.beginPath(); ctx.arc(0, 82, 16, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#7a5aff'; ctx.fillRect(-9, 90, 6, 2.5); ctx.fillRect(3, 90, 6, 2.5);
  ctx.fillStyle = '#b0102a'; ctx.fillRect(-4, 101, 8, 2);
  ctx.strokeStyle = '#100a20'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, 93); ctx.lineTo(-8, 108); ctx.moveTo(6, 93); ctx.lineTo(7, 110); ctx.stroke(); // lágrimas de tinta
  ctx.restore();
};

// ===== NPCs =====
const NPC = {
  tula: { coat: '#3a3a44', skin: '#c99a7a', h: 44, hair: '#d8d8d8' }, // Rufo, viejo tatuador
  kesh: { coat: '#1a6a5a', skin: '#a8724a', h: 42, hair: '#141018' }, // La Perla
  mabu: { coat: '#e8e8f0', skin: '#e0b898', h: 40, hair: '#2a2a3a' }, // Sor Nieves
  doa: { coat: '#2a2a3a', skin: '#c08a60', h: 46, hair: '#ffd24a' } // El Chispa
};
G.drawNPC = function (ctx, n, p, t) {
  const L = NPC[n.who] || NPC.tula, x = n.x, y = n.y, f = p.x > x ? 1 : -1, h = L.h;
  ctx.lineWidth = 2; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  ctx.fillStyle = L.coat; ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.lineTo(x - 7, y - h + 14); ctx.lineTo(x + 7, y - h + 14); ctx.lineTo(x + 10, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  head(ctx, x + f, y - h + 6, 7, L.skin);
  ctx.fillStyle = OUT; ctx.fillRect(x + f * 3 - 1, y - h + 5, 2, 2);
  const s = Math.sin(t * 2) * 1;
  if (n.who === 'tula') { // calvo con barba blanca, brazos tatuados y un cigarro
    ctx.fillStyle = L.hair; ctx.beginPath(); ctx.moveTo(x - 6 + f, y - h + 8); ctx.quadraticCurveTo(x + f, y - h + 22, x + 6 + f, y - h + 8); ctx.fill();
    ctx.fillStyle = '#c99a7a'; ctx.fillRect(x + f * 7 - 2, y - h + 16, 4, 12); ctx.fillStyle = '#1f2a44'; ctx.fillRect(x + f * 7 - 2, y - h + 18, 4, 3); ctx.fillRect(x + f * 7 - 2, y - h + 23, 4, 2);
    ctx.fillStyle = '#f2f2f2'; ctx.fillRect(x + f * 6, y - h + 8, f * 6, 1.6); G.glow(ctx, x + f * 12, y - h + 9, 5, 'rgba(255,120,40,1)', 0.8 + 0.2 * Math.sin(t * 3));
  } else if (n.who === 'kesh') { // camarera con moño, aro de perla y un trapo
    ctx.fillStyle = L.hair; ctx.beginPath(); ctx.arc(x + f, y - h + 3, 7.5, Math.PI, 0); ctx.fill(); ctx.beginPath(); ctx.arc(x - f * 4, y - h - 4, 4, 0, 7); ctx.fill();
    ctx.fillStyle = '#f6f2ea'; ctx.beginPath(); ctx.arc(x - f * 5, y - h + 9, 1.8, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8e0d0'; ctx.fillRect(x + f * 8 - 3, y - h + 20 + s, 6, 10);
  } else if (n.who === 'mabu') { // monja con toca negra y delantal manchado
    ctx.fillStyle = L.hair; ctx.beginPath(); ctx.arc(x + f, y - h + 5, 9, Math.PI * 0.9, Math.PI * 2.1); ctx.fill(); ctx.fillRect(x - f * 9 - 2, y - h + 4, 4, 16);
    ctx.fillStyle = '#f2f2f2'; ctx.fillRect(x - 6 + f, y - h, 12, 2.5);
    ctx.fillStyle = 'rgba(160,10,20,0.7)'; ctx.beginPath(); ctx.arc(x - 2, y - 14, 3, 0, 7); ctx.arc(x + 3, y - 20, 2, 0, 7); ctx.fill();
  } else { // DJ con cresta rubia y cascos
    ctx.fillStyle = L.hair; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(x + f + i * 2.5 - 1.5, y - h); ctx.lineTo(x + f + i * 2.5, y - h - 8 + Math.abs(i) * 2); ctx.lineTo(x + f + i * 2.5 + 1.5, y - h); ctx.fill(); }
    ctx.strokeStyle = '#ff4fd8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + f, y - h + 6, 8.5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); ctx.fillStyle = '#ff4fd8'; ctx.fillRect(x + f - 10, y - h + 4, 4, 6); ctx.fillRect(x + f + 6, y - h + 4, 4, 6);
    G.glow(ctx, x, y - h + 30, 14, 'rgba(106,228,255,1)', 0.3 + 0.2 * Math.sin(t * 8));
  }
  ctx.fillStyle = L.skin; ctx.beginPath(); ctx.arc(x + f * 9, y - h + 22 + s, 2.8, 0, 7); ctx.fill();
};

// ===== objetos =====
const baseItem = G.game.drawItem;
G.game.drawItem = function (ctx, it) {
  const t = this.t;
  if (it.kind === 'bell') { // farola de neón: punto de guardado
    const on = this.save.bell === this.room.id, fl = on || Math.sin(t * 13) > -0.7;
    ctx.fillStyle = '#1a1a22'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.fillRect(it.x - 3, it.y - 72, 6, 72); ctx.strokeRect(it.x - 3, it.y - 72, 6, 72);
    ctx.fillRect(it.x - 8, it.y - 6, 16, 6); ctx.fillRect(it.x - 3, it.y - 74, 20, 4);
    ctx.fillStyle = fl ? (on ? '#ff3d6e' : '#ffb0c4') : '#3a2028'; ctx.beginPath(); ctx.moveTo(it.x + 8, it.y - 70); ctx.lineTo(it.x + 22, it.y - 70); ctx.lineTo(it.x + 18, it.y - 60); ctx.lineTo(it.x + 12, it.y - 60); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (fl) { G.glow(ctx, it.x + 15, it.y - 58, 60, 'rgba(255,61,110,1)', on ? 0.55 : 0.3); ctx.fillStyle = 'rgba(255,61,110,0.08)'; ctx.beginPath(); ctx.moveTo(it.x + 12, it.y - 60); ctx.lineTo(it.x + 18, it.y - 60); ctx.lineTo(it.x + 40, it.y); ctx.lineTo(it.x - 10, it.y); ctx.fill(); }
    return;
  }
  if (it.kind === 'bigbell') { // escena del crimen: silueta de tiza y cinta policial
    ctx.strokeStyle = 'rgba(240,240,240,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(it.x - 40, it.y - 2, 26, 4, 0, 0, 7); ctx.moveTo(it.x - 70, it.y - 2); ctx.lineTo(it.x - 82, it.y - 6); ctx.moveTo(it.x - 10, it.y - 2); ctx.lineTo(it.x + 6, it.y - 5); ctx.stroke();
    ctx.fillStyle = '#1a1a22'; for (const px of [-110, 40]) ctx.fillRect(it.x + px, it.y - 30, 4, 30);
    ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(it.x - 108, it.y - 26); ctx.quadraticCurveTo(it.x - 35, it.y - 18, it.x + 42, it.y - 26); ctx.stroke();
    ctx.fillStyle = OUT; ctx.font = 'bold 5px sans-serif'; ctx.textAlign = 'center'; for (let i = 0; i < 5; i++) ctx.fillText('POLICÍA', it.x - 90 + i * 30, it.y - 20);
    ctx.fillStyle = 'rgba(80,90,130,0.6)'; ctx.fillRect(it.x - 60, it.y - 1, 50, 2);
    return;
  }
  if (it.kind === 'egg') { // Cámara 9: tanque de tinta viva y la taquilla de Teo
    const pulse = Math.sin(t * 1.8);
    G.glow(ctx, it.x, it.y - 90, 160, 'rgba(120,60,255,1)', 0.3 + 0.12 * pulse);
    ctx.fillStyle = '#2a2a32'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.fillRect(it.x - 60, it.y - 190, 120, 190); ctx.strokeRect(it.x - 60, it.y - 190, 120, 190);
    ctx.fillStyle = 'rgba(30,10,60,0.9)'; ctx.fillRect(it.x - 50, it.y - 180, 100, 160);
    ctx.fillStyle = 'rgba(176,122,255,0.35)'; for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(it.x - 40 + (i * 29) % 80, it.y - 30 - ((t * 30 + i * 40) % 150), 3 + i % 3, 0, 7); ctx.fill(); }
    ctx.strokeStyle = '#7a5aff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(it.x - 30, it.y - 20); ctx.bezierCurveTo(it.x - 50 + pulse * 10, it.y - 90, it.x + 30, it.y - 110, it.x + 10 + pulse * 6, it.y - 170); ctx.stroke(); // tentáculo dentro
    ctx.fillStyle = '#5a6a7a'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.fillRect(it.x + 80, it.y - 70, 28, 70); ctx.strokeRect(it.x + 80, it.y - 70, 28, 70);
    ctx.fillStyle = '#e8e8f0'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('TEO', it.x + 94, it.y - 54);
    return;
  }
  if (it.kind === 'echo') { // recuerdo: polaroid flotando
    if (it.taken) return; const y = it.y + Math.sin(t * 2) * 4, r = Math.sin(t * 1.3) * 0.2;
    G.glow(ctx, it.x, y, 36, 'rgba(255,61,110,1)', 0.5);
    ctx.save(); ctx.translate(it.x, y); ctx.rotate(r);
    ctx.fillStyle = '#f2eee6'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.fillRect(-8, -9, 16, 19); ctx.strokeRect(-8, -9, 16, 19);
    ctx.fillStyle = '#3a2a3a'; ctx.fillRect(-6, -7, 12, 11); ctx.fillStyle = '#e8b090'; ctx.beginPath(); ctx.arc(0, -2, 3, 0, 7); ctx.fill(); ctx.fillStyle = '#9be86a'; ctx.fillRect(-3, 1, 6, 3);
    ctx.restore();
    return;
  }
  if (it.kind === 'reach' && !it.taken) { // tramo de cadena enrollado
    const y = it.y + Math.sin(t * 2.5) * 4;
    G.glow(ctx, it.x, y, 44, 'rgba(255,61,110,1)', 0.55);
    for (let i = 0; i < 6; i++) { const a = t * 2 + i * 1.05, lx = it.x + Math.cos(a) * 9, ly = y + Math.sin(a) * 9; ctx.strokeStyle = OUT; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse(lx, ly, 4, 2.6, a, 0, 7); ctx.stroke(); ctx.strokeStyle = '#d8dce6'; ctx.lineWidth = 1.6; ctx.stroke(); }
    return;
  }
  if ((it.kind === 'heart' || it.kind === 'bowl') && !it.taken) {
    const y = it.y + Math.sin(t * 2.5) * 4;
    if (it.kind === 'heart') { // cicatriz: corazón cosido
      G.glow(ctx, it.x, y, 40, 'rgba(215,38,61,1)', 0.6);
      ctx.fillStyle = '#d7263d'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(it.x, y + 9); ctx.bezierCurveTo(it.x - 14, y - 2, it.x - 8, y - 12, it.x, y - 5); ctx.bezierCurveTo(it.x + 8, y - 12, it.x + 14, y - 2, it.x, y + 9); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#f2eee6'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(it.x - 1, y - 4); ctx.lineTo(it.x + 1, y + 6); for (let k = 0; k < 3; k++) { ctx.moveTo(it.x - 3, y - 2 + k * 3); ctx.lineTo(it.x + 3, y - 1 + k * 3); } ctx.stroke();
    } else { // tintero
      G.glow(ctx, it.x, y, 40, 'rgba(120,60,255,1)', 0.6);
      ctx.fillStyle = '#1a1030'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.fillRect(it.x - 7, y - 4, 14, 12); ctx.strokeRect(it.x - 7, y - 4, 14, 12);
      ctx.fillStyle = '#c9a227'; ctx.fillRect(it.x - 4, y - 9, 8, 5); ctx.strokeRect(it.x - 4, y - 9, 8, 5);
      ctx.fillStyle = '#b07aff'; ctx.fillRect(it.x - 5, y, 10, 2);
    }
    return;
  }
  baseItem.call(this, ctx, it);
};

// ===== pantalla de título: Puerto Carmín bajo la lluvia =====
G.drawTitleScene = function (ctx, t, dawn) {
  const VW = G.VW, VH = G.VH;
  const gr = ctx.createLinearGradient(0, 0, 0, VH);
  if (dawn) { gr.addColorStop(0, '#2a3a6a'); gr.addColorStop(0.6, '#d8807a'); gr.addColorStop(1, '#f2c89a'); }
  else { gr.addColorStop(0, '#04050a'); gr.addColorStop(0.6, '#140c22'); gr.addColorStop(1, '#2a0a18'); }
  ctx.fillStyle = gr; ctx.fillRect(0, 0, VW, VH);
  G.glow(ctx, VW * 0.8, VH * 0.18, 50, dawn ? 'rgba(255,230,180,1)' : 'rgba(220,225,255,1)', 0.5);
  // skyline
  for (let layer = 0; layer < 2; layer++) {
    ctx.fillStyle = layer ? '#0a0810' : '#171226';
    for (let i = 0; i < 18; i++) {
      const bw = 30 + ((i * 53) % 40), bx = i * (VW / 16) - 20 + layer * 18, bh = (layer ? 90 : 150) + ((i * 71) % 90);
      ctx.fillRect(bx, VH * 0.75 - bh, bw, bh);
      if (!layer && !dawn) { ctx.fillStyle = 'rgba(255,214,140,0.25)'; for (let k = 0; k < 6; k++) if ((i * 7 + k * 3) % 5 < 2) ctx.fillRect(bx + 5 + (k % 3) * 9, VH * 0.75 - bh + 10 + Math.floor(k / 3) * 16, 4, 6); ctx.fillStyle = '#171226'; }
    }
  }
  // grúas del muelle
  ctx.fillStyle = '#0a0810'; for (const gx of [0.12, 0.62]) { const x = VW * gx; ctx.fillRect(x, VH * 0.3, 6, VH * 0.45); ctx.fillRect(x - 50, VH * 0.3, 150, 5); ctx.fillRect(x + 80, VH * 0.3, 1.5, 50 + Math.sin(t * 0.7 + gx * 9) * 6); }
  // neón del Casino Ovidia
  if (!dawn) {
    const on = Math.sin(t * 9) > -0.8;
    ctx.save(); ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center'; ctx.shadowColor = '#ff4fd8'; ctx.shadowBlur = on ? 16 : 0;
    ctx.fillStyle = on ? '#ff4fd8' : '#4a1a40'; ctx.fillText('CASINO OVIDIA', VW * 0.8, VH * 0.56); ctx.restore();
  }
  // agua del puerto con reflejos
  ctx.fillStyle = dawn ? '#3a4a6a' : '#06060e'; ctx.fillRect(0, VH * 0.75, VW, VH * 0.25);
  ctx.fillStyle = dawn ? 'rgba(255,220,180,0.4)' : 'rgba(255,79,216,0.25)'; for (let i = 0; i < 14; i++) ctx.fillRect(VW * 0.7 + Math.sin(t * 2 + i) * 20, VH * 0.77 + i * 5, 40 - i * 2, 1.5);
  ctx.fillStyle = 'rgba(255,214,140,0.18)'; for (let i = 0; i < 10; i++) ctx.fillRect(((i * 113 + t * 8) % VW), VH * 0.8 + (i % 5) * 9, 30, 1);
  // muelle y una silueta con abrigo bajo la farola
  ctx.fillStyle = '#05040a'; ctx.fillRect(0, VH * 0.86, VW * 0.42, VH * 0.14);
  const lx = VW * 0.3; ctx.fillRect(lx, VH * 0.86 - 90, 4, 90); ctx.fillRect(lx, VH * 0.86 - 90, 18, 3);
  if (!dawn) { G.glow(ctx, lx + 15, VH * 0.86 - 84, 70, 'rgba(255,61,110,1)', 0.5); ctx.fillStyle = 'rgba(255,61,110,0.07)'; ctx.beginPath(); ctx.moveTo(lx + 12, VH * 0.86 - 85); ctx.lineTo(lx + 18, VH * 0.86 - 85); ctx.lineTo(lx + 50, VH * 0.86); ctx.lineTo(lx - 20, VH * 0.86); ctx.fill(); }
  const sx = lx + 26, sy = VH * 0.86; ctx.fillStyle = '#05040a';
  ctx.beginPath(); ctx.moveTo(sx - 7, sy); ctx.lineTo(sx - 9, sy - 26); ctx.lineTo(sx - 6, sy - 38); ctx.lineTo(sx + 6, sy - 38); ctx.lineTo(sx + 10, sy - 26 + Math.sin(t * 2) * 2); ctx.lineTo(sx + 8, sy); ctx.fill();
  ctx.beginPath(); ctx.arc(sx, sy - 44, 6, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(sx - 4, sy - 46); ctx.quadraticCurveTo(sx - 14, sy - 44 + Math.sin(t * 3) * 2, sx - 16, sy - 36); ctx.lineTo(sx - 5, sy - 42); ctx.fill();
  if (dawn) { ctx.fillStyle = '#05040a'; ctx.font = '7px sans-serif'; } // amanece: deja de llover
  else { ctx.strokeStyle = 'rgba(170,200,255,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < (G.lowFx ? 40 : 90); i++) { const rx = ((i * 97 + t * -60) % VW + VW) % VW, ry = ((i * 53 + t * 520) % VH); ctx.moveTo(rx, ry); ctx.lineTo(rx - 2, ry + 9); } ctx.stroke(); }
};
})();
