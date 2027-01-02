// MALA TINTA — estilo cómic negro: cámara cercana, mundo en siluetas de tinta con contorno de neón,
// trama de puntos, viñeta, onomatopeyas, bocadillos y la nueva Lía. Sin Mirada.
(function () {
'use strict';
const g = G.game, TT = G.TT, TILE = G.TILE, OUT = '#07060a';
G.ZOOM = 1.3;
G.w2s = (x, y) => ({ x: (x - g.cam.x) * G.ZOOM, y: (y - g.cam.y) * G.ZOOM });
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return (h ^ (h >>> 16)) >>> 0; };

// ---------------- paleta de cada distrito: negro + un color de neón ----------------
const ST = {
  V: { rim: '#ff3d6e', win: '#ffd36b', ink: '#0b0a10' },
  C: { rim: '#9dff5a', win: '#6aff9a', ink: '#070b08' },
  J: { rim: '#ffb060', win: '#ffd9a0', ink: '#0d0a08' },
  S: { rim: '#6ae4ff', win: '#ff4fd8', ink: '#07080f' },
  E: { rim: '#f2f2f2', win: '#ff3d3d', ink: '#0e0709' },
  T: { rim: '#ffd36b', win: '#ff3d6e', ink: '#0c0906' },
  K: { rim: '#b07aff', win: '#ff6ad5', ink: '#08050d' }
};
const patCache = {};
function hatch(ctx, col) { // rayado de tinta a 45º
  if (patCache[col]) return patCache[col];
  const c = G.mkCanvas(12, 12), q = c.getContext('2d'); q.strokeStyle = col; q.lineWidth = 1; q.beginPath(); q.moveTo(0, 12); q.lineTo(12, 0); q.moveTo(-6, 6); q.lineTo(6, -6); q.moveTo(6, 18); q.lineTo(18, 6); q.stroke();
  return (patCache[col] = ctx.createPattern(c, 'repeat'));
}
function dots(ctx) { // trama de puntos de cómic
  if (patCache.dots) return patCache.dots;
  const c = G.mkCanvas(6, 6), q = c.getContext('2d'); q.fillStyle = '#000'; q.beginPath(); q.arc(3, 3, 1.3, 0, 7); q.fill();
  return (patCache.dots = ctx.createPattern(c, 'repeat'));
}

// ---------------- suelos, muros y barreras ----------------
G.drawTiles = function (ctx, room, cam, echoT, time) {
  const gen = room.gen, t = gen.t, W = gen.W, H = gen.H, s = ST[room.biome] || ST.V, Z = G.ZOOM;
  const x0 = Math.max(0, Math.floor(cam.x / TILE) - 1), x1 = Math.min(W - 1, Math.floor((cam.x + G.VW / Z) / TILE) + 1);
  const y0 = Math.max(0, Math.floor(cam.y / TILE) - 1), y1 = Math.min(H - 1, Math.floor((cam.y + G.VH / Z) / TILE) + 1);
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? TT.SOLID : t[y * W + x];
  const solid = v => v === TT.SOLID;
  // 1) masas negras en tiras (sin juntas de baldosa)
  ctx.fillStyle = s.ink;
  for (let y = y0; y <= y1; y++) { let run = -1; for (let x = x0; x <= x1 + 1; x++) { const v = x <= x1 ? t[y * W + x] : 0; if (solid(v)) { if (run < 0) run = x; } else if (run >= 0) { ctx.fillRect(run * TILE, y * TILE, (x - run) * TILE + 0.5, TILE + 0.5); run = -1; } } }
  ctx.fillStyle = hatch(ctx, 'rgba(255,255,255,0.045)');
  for (let y = y0; y <= y1; y++) { let run = -1; for (let x = x0; x <= x1 + 1; x++) { const v = x <= x1 ? t[y * W + x] : 0; if (solid(v) && solid(at(x, y - 1))) { if (run < 0) run = x; } else if (run >= 0) { ctx.fillRect(run * TILE, y * TILE, (x - run) * TILE, TILE); run = -1; } } }
  // 2) detalles: contornos de neón, ventanas, barreras
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const v = t[y * W + x]; if (!v) continue;
    const px = x * TILE, py = y * TILE, h = hash(x + room.x * 97, y + room.y * 31);
    if (v === TT.SOLID) {
      const up = !solid(at(x, y - 1)) && at(x, y - 1) !== TT.CRACK, dn = !solid(at(x, y + 1)), lf = !solid(at(x - 1, y)), rt = !solid(at(x + 1, y));
      if (up) { ctx.fillStyle = s.rim; ctx.fillRect(px, py, TILE, 2); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(px, py + 2, TILE, 1); if (h % 5 === 0) { ctx.fillStyle = s.ink; ctx.fillRect(px + (h % 20) + 4, py + 2, 2, 3 + (h % 4)); } }
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      if (lf) ctx.fillRect(px, py, 1.2, TILE); if (rt) ctx.fillRect(px + TILE - 1.2, py, 1.2, TILE); if (dn) ctx.fillRect(px, py + TILE - 1.2, TILE, 1.2);
      // ventanas iluminadas en las masas grandes: parecen edificios, no rocas
      if (!up && !dn && !lf && !rt && solid(at(x, y - 2)) && h % 6 === 0) { const on = (h >> 4) % 3; ctx.fillStyle = on ? s.win : '#1a1820'; ctx.globalAlpha = on ? 0.55 + 0.1 * Math.sin(time * 0.7 + h) : 1; ctx.fillRect(px + 9, py + 7, 6, 9); ctx.fillRect(px + 17, py + 7, 6, 9); ctx.globalAlpha = 1; ctx.fillStyle = s.ink; ctx.fillRect(px + 9, py + 11, 14, 1); }
      continue;
    }
    if (v === TT.PLAT || v === TT.SILENT) { // pasarela de escalera de incendios / andamio
      ctx.fillStyle = v === TT.SILENT ? '#c9a227' : '#e8e8f0'; ctx.fillRect(px, py, TILE, 2.5);
      ctx.fillStyle = 'rgba(232,232,240,0.35)'; for (let k = 2; k < TILE; k += 6) ctx.fillRect(px + k, py + 2.5, 1, 6); ctx.fillRect(px, py + 8, TILE, 1);
      if (v === TT.SILENT && x % 2 === 0) { ctx.strokeStyle = 'rgba(201,162,39,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, py + 3); ctx.lineTo(px + TILE, py + 30); ctx.moveTo(px + TILE, py + 3); ctx.lineTo(px, py + 30); ctx.stroke(); }
      continue;
    }
    if (v === TT.SPIKE) { // cristales rotos y alambre de espino
      ctx.fillStyle = s.ink; ctx.fillRect(px, py + 22, TILE, 10);
      for (let k = 0; k < 4; k++) { const bx = px + k * 8 + 1, hh = 10 + ((h >> k) % 8); ctx.fillStyle = '#e8ecf2'; ctx.beginPath(); ctx.moveTo(bx, py + 24); ctx.lineTo(bx + 3 + (k % 2), py + 24 - hh); ctx.lineTo(bx + 7, py + 24); ctx.fill(); ctx.fillStyle = '#d7263d'; ctx.fillRect(bx + 3, py + 24 - hh, 1.5, 3); }
      ctx.strokeStyle = '#8a8a96'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, py + 18); for (let k = 0; k <= 4; k++) ctx.lineTo(px + k * 8, py + 18 + (k % 2 ? 3 : -3)); ctx.stroke();
      continue;
    }
    if (v === TT.CRYSTAL) { // cinta policial: se rompe con DASH
      ctx.fillStyle = 'rgba(8,8,12,0.55)'; ctx.fillRect(px, py, TILE, TILE);
      ctx.save(); ctx.beginPath(); ctx.rect(px, py, TILE, TILE); ctx.clip(); ctx.translate(px + 16, py + 16); ctx.rotate(((x + y) % 2 ? 1 : -1) * 0.5);
      ctx.fillStyle = '#ffd400'; ctx.fillRect(-24, -5, 48, 10); ctx.fillStyle = OUT; ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('NO PASAR', 0, 2.5); ctx.restore();
      continue;
    }
    if (v === TT.CRACK) { // tablones clavados: se rompen con el ANCLA
      ctx.fillStyle = '#4a3222'; ctx.fillRect(px, py, TILE, TILE); ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
      for (let k = 0; k < 3; k++) { ctx.strokeRect(px + 1, py + 1 + k * 10.3, TILE - 2, 9.6); ctx.fillStyle = '#c8c0b0'; ctx.fillRect(px + 4, py + 5 + k * 10.3, 1.5, 1.5); ctx.fillRect(px + TILE - 6, py + 5 + k * 10.3, 1.5, 1.5); }
      ctx.strokeStyle = '#e8e0d0'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px + 6 + (h % 10), py); ctx.lineTo(px + 14, py + 14); ctx.lineTo(px + 10 + (h % 8), py + TILE); ctx.stroke();
      continue;
    }
    if (v === TT.SALVIVA) { // muro de tinta viva: se disuelve con el TATUAJE cargado
      const p = 0.6 + 0.4 * Math.sin(time * 3 + x * 0.7 + y);
      ctx.fillStyle = '#0a0410'; ctx.fillRect(px, py, TILE, TILE); ctx.strokeStyle = 'rgba(255,61,110,' + (0.35 + 0.4 * p) + ')'; ctx.lineWidth = 1.6; const c = px + 16, d = py + 16;
      ctx.beginPath(); if (h % 3 === 0) { ctx.moveTo(c, d + 8); ctx.bezierCurveTo(c - 10, d, c - 6, d - 8, c, d - 3); ctx.bezierCurveTo(c + 6, d - 8, c + 10, d, c, d + 8); } else if (h % 3 === 1) { ctx.moveTo(c, d - 10); ctx.lineTo(c, d + 10); ctx.moveTo(c - 5, d - 4); ctx.lineTo(c + 5, d - 4); } else { ctx.arc(c, d, 7, 0, 7); ctx.moveTo(c - 3, d); ctx.arc(c, d, 2, 0, 7); } ctx.stroke();
      if ((x + y) % 3 === 0) G.glow(ctx, c, d, 24, 'rgba(255,61,110,1)', 0.25 * p);
      continue;
    }
    if (v === TT.SEAL) { // persiana metálica con candado: LLAVE
      ctx.fillStyle = '#3a3a44'; ctx.fillRect(px, py, TILE, TILE); ctx.fillStyle = '#5a5a66'; for (let k = 0; k < TILE; k += 5) ctx.fillRect(px, py + k, TILE, 2);
      if (at(x, y - 1) !== TT.SEAL) { ctx.fillStyle = '#c9a227'; ctx.fillRect(px + 11, py + 14, 10, 9); ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px + 16, py + 14, 4, Math.PI, 0); ctx.stroke(); }
      continue;
    }
    if (v === TT.BARS) { ctx.fillStyle = 'rgba(8,8,12,0.4)'; ctx.fillRect(px, py, TILE, TILE); ctx.fillStyle = '#d8dce6'; for (let k = 3; k < TILE; k += 7) ctx.fillRect(px + k, py, 2, TILE); ctx.fillRect(px, py + 4, TILE, 2); continue; }
  }
};

// ---------------- fondo en duotono con trama, y viñeta de cómic ----------------
const baseBg = G.drawBackground;
G.drawBackground = function (ctx, bk, gx, gy, time) {
  baseBg(ctx, bk, gx, gy, time);
  if (G.lowFx) return;
  ctx.save(); ctx.globalAlpha = 0.22; ctx.fillStyle = dots(ctx); ctx.translate(-(gx * 0.2) % 6, 0); ctx.fillRect(-6, 0, G.VW + 12, G.VH); ctx.restore();
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, G.VW, G.VH);
};
function frame(ctx) { const W = G.VW, H = G.VH; ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.strokeRect(3, 3, W - 6, H - 6); ctx.strokeStyle = 'rgba(244,236,242,0.85)'; ctx.lineWidth = 1.2; ctx.strokeRect(6.5, 6.5, W - 13, H - 13); }

// ---------------- onomatopeyas ----------------
const ONO = G.Ono = { list: [], add(x, y, txt, col) { if (this.list.length > 8) this.list.shift(); this.list.push({ x, y, txt, col: col || '#ffd400', t: 0, r: (Math.random() - 0.5) * 0.5 }); } };
function drawOno(ctx, dt) {
  for (const o of ONO.list) {
    o.t += dt; const k = o.t < 0.08 ? o.t / 0.08 : 1, a = o.t > 0.45 ? Math.max(0, 1 - (o.t - 0.45) / 0.2) : 1; if (a <= 0) continue;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(o.x, o.y - o.t * 14); ctx.rotate(o.r); ctx.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k);
    ctx.font = 'italic 900 15px system-ui, sans-serif'; const w = ctx.measureText(o.txt).width / 2 + 9;
    ctx.fillStyle = o.col; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i < 14; i++) { const an = i / 14 * 6.283, rr = i % 2 ? 0.7 : 1; ctx.lineTo(Math.cos(an) * w * rr, Math.sin(an) * 15 * rr); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = OUT; ctx.fillText(o.txt, 0, 5); ctx.restore();
  }
  ONO.list = ONO.list.filter(o => o.t < 0.65);
}
const E = G.Enemy.prototype, baseDie = E.die;
E.die = function () { const was = this.alive; baseDie.call(this); if (was) ONO.add(this.x + this.w / 2, this.y - 6, this.type === 'bidon' ? '¡BUUM!' : ['¡CRAC!', '¡ZAS!', '¡PAF!'][Math.floor(Math.random() * 3)], this.type === 'bidon' ? '#ff9a3a' : '#ffd400'); };
const PP = G.Player.prototype, baseHurt = PP.hurt;
PP.hurt = function (d, fx, o) { const h0 = this.hp, r = baseHurt.call(this, d, fx, o); if (this.hp < h0) ONO.add(this.x + 8, this.y - 4, '¡AGH!', '#ff3d6e'); return r; };
const baseFire = PP.fireNeedle;
PP.fireNeedle = function (dir, charged) {
  baseFire.call(this, dir, charged);
  if (charged && g.save && g.save.ab.deep) { const c = this.center(), gen = g.room.gen; for (const gt of gen.gates) if (gt.type === TT.SALVIVA && gen.t[gt.y * gen.W + gt.x] === TT.SALVIVA && G.dist(c.x, c.y, gt.x * TILE + 16, gt.y * TILE + 16) < 90) { g.openGateAt(g.room, gt.x, gt.y); ONO.add(gt.x * TILE + 16, gt.y * TILE + 16, '¡SSSHH!', '#ff3d6e'); break; } }
  if (charged) { const c = this.center(); ONO.add(c.x + this.face * 26, c.y - 14, '¡BLAM!', '#ff3d6e'); const s = g.shots[g.shots.length - 1]; if (s && s.kind === 'tattoo') s.onLand = sh => inkHit(sh); }
};
const baseBossDef = g.onBossDefeated; g.onBossDefeated = function (b) { ONO.add(b.cx(), b.y, '¡KO!', '#ffd400'); return baseBossDef.call(this, b); };

// ---------------- sin Mirada: el tatuaje cargado disuelve la tinta viva ----------------
function inkHit(s) {
  const room = g.room, gen = room.gen; G.FX.burst(s.x, s.y, 12, '#ff3d6e', 200);
  for (const gt of gen.gates) if (gt.type === TT.SALVIVA && gen.t[gt.y * gen.W + gt.x] === TT.SALVIVA && G.dist(s.x, s.y, gt.x * TILE + 16, gt.y * TILE + 16) < 70) {
    if (g.save.ab.deep) { g.openGateAt(room, gt.x, gt.y); ONO.add(gt.x * TILE + 16, gt.y * TILE, '¡SSSHH!', '#ff3d6e'); }
    else g.showToast('La tinta viva absorbe tu tatuaje', 'Necesitas una tinta más fuerte para disolverla.');
    return;
  }
}
G.inkHit = inkHit;
g.echo = function () {}; g.canto = function () {};
if (G.ABILITY_INFO && G.ABILITY_INFO.deep) G.ABILITY_INFO.deep = Object.assign({}, G.ABILITY_INFO.deep, { name: 'TINTA VIVA', desc: 'Tu tatuaje cargado disuelve los muros de tinta viva.' });
if (G.BOSS_TITLES && G.BOSS_TITLES.anguila) G.BOSS_TITLES.anguila = ['EL DESPIEZADOR', 'Márcalo con tinta para verlo'];
// el Despiezador se ve mientras está marcado (en vez de con la Mirada)
Object.defineProperty(g, 'echoT', { get() { return this.boss && this.boss.alive && this.boss.kind === 'anguila' && this.boss.markUntil > this.t ? 1 : 0; }, set() {}, configurable: true });

// ---------------- bocadillos de cómic en lugar de la caja de diálogo ----------------
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
G.Dialog.prototype.draw = function (ctx, time) {
  if (this.done) return;
  const [who, text] = this.lines[this.i], c = G.CHARS[who] || G.CHARS.sys, W = G.VW, H = G.VH;
  let sp = null; if (who === 'iru') sp = g.player.center(); else { const n = (g.npcs || []).find(n => n.who === who); if (n) sp = { x: n.x, y: n.y - 20 }; }
  const shown = text.slice(0, Math.floor(this.chars));
  if (!sp || who === 'sys' || who === 'voz') { // cartela de narrador (amarilla, arriba)
    ctx.font = 'italic 600 12px ' + FONT; const w = Math.min(460, W - 60), lines = G.wrap(ctx, shown || ' ', w - 24), h = 18 + lines.length * 16;
    const x = 20, y = 18; ctx.fillStyle = '#f2d36b'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = OUT; ctx.textAlign = 'left'; lines.forEach((l, i) => ctx.fillText(l, x + 12, y + 18 + i * 16));
    if (c.name && who !== 'sys') { ctx.font = '800 10px ' + FONT; ctx.fillStyle = '#d7263d'; ctx.fillText(c.name.toUpperCase(), x + 12, y - 4); }
    if (this.chars >= text.length && Math.sin(time * 6) > 0) { ctx.fillText('▶', x + w - 14, y + h - 6); }
    return;
  }
  const s = G.w2s(sp.x, sp.y - 30);
  ctx.font = '600 13px ' + FONT; const bw = Math.min(330, W - 40), lines = G.wrap(ctx, shown || ' ', bw - 28), bh = 22 + lines.length * 17;
  let bx = G.clamp(s.x - bw / 2, 14, W - bw - 14), by = s.y - bh - 26, below = false; if (by < 12) { by = s.y + 70; below = true; }
  const tx = G.clamp(s.x, bx + 18, bx + bw - 18);
  ctx.fillStyle = '#fbf8f0'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, bw, bh, 16) : ctx.rect(bx, by, bw, bh); ctx.fill(); ctx.stroke();
  ctx.beginPath(); if (!below) { ctx.moveTo(tx - 9, by + bh - 1); ctx.lineTo(s.x, s.y - 4); ctx.lineTo(tx + 9, by + bh - 1); } else { ctx.moveTo(tx - 9, by + 1); ctx.lineTo(s.x, s.y + 20); ctx.lineTo(tx + 9, by + 1); } ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fbf8f0'; ctx.fillRect(tx - 7, below ? by : by + bh - 4, 14, 5);
  if (c.name) { ctx.font = '900 10px ' + FONT; const nw = ctx.measureText(c.name.toUpperCase()).width + 14; ctx.fillStyle = c.color; ctx.fillRect(bx + 14, by - 8, nw, 14); ctx.strokeRect(bx + 14, by - 8, nw, 14); ctx.fillStyle = OUT; ctx.textAlign = 'left'; ctx.fillText(c.name.toUpperCase(), bx + 21, by + 3); }
  ctx.font = (who === 'teo' || who === 'kayra' ? 'italic ' : '') + '600 13px ' + FONT; ctx.fillStyle = '#120a14'; ctx.textAlign = 'left';
  lines.forEach((l, i) => ctx.fillText(l, bx + 14, by + 20 + i * 17));
  if (this.chars >= text.length && Math.sin(time * 6) > 0) { ctx.fillStyle = '#d7263d'; ctx.fillText('▶', bx + bw - 18, by + bh - 8); }
};

// ---------------- la nueva Lía: capucha roja bajo chaqueta de cuero, pañuelo de calavera, mallas rotas ----------------
G.drawLia = function (ctx, p) {
  const f = p.face, cx = p.x + p.w / 2, fy = p.y + p.h, t = p.anim;
  const running = p.onGround && Math.abs(p.vx) > 30, air = !p.onGround && !p.hang, ph = t * 13;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const hipY = fy - 15;
  const leg = (sd, col) => {
    let kx, ky, ax, ay;
    if (air) { const k = p.vy < 0 ? 1 : 0.4; kx = cx + f * (sd > 0 ? 7 : -3); ky = hipY + 5 - k * 3; ax = cx + f * (sd > 0 ? 3 : -7); ay = fy - 2 - k * 4; }
    else if (running) { const a = Math.sin(ph + (sd > 0 ? 0 : Math.PI)); kx = cx + f * (a * 6 + 2); ky = hipY + 7 - Math.max(0, -a) * 2; ax = cx + f * (a * 9 - 1); ay = fy - Math.max(0, Math.cos(ph + (sd > 0 ? 0 : Math.PI))) * 5; }
    else { kx = cx + sd * 4 + f; ky = hipY + 8; ax = cx + sd * 5; ay = fy; }
    ctx.strokeStyle = OUT; ctx.lineWidth = 6.5; ctx.beginPath(); ctx.moveTo(cx + sd * 2.5, hipY); ctx.lineTo(kx, ky); ctx.lineTo(ax, ay); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.8; for (let k = 0.3; k < 1; k += 0.25) { const lx = cx + sd * 2.5 + (kx - cx - sd * 2.5) * k, ly = hipY + (ky - hipY) * k; ctx.beginPath(); ctx.moveTo(lx - 2, ly - 1); ctx.lineTo(lx + 2, ly + 1); ctx.stroke(); } // mallas de rejilla
    ctx.fillStyle = OUT; ctx.fillRect(ax - 4 + f, ay - 7, 9, 8); ctx.fillStyle = '#5a5a66'; ctx.fillRect(ax - 4 + f, ay - 1, 9, 1.5); // botas militares de plataforma
  };
  leg(-1, '#3a1018'); leg(1, '#5a1824');
  const bob = running ? Math.abs(Math.sin(ph)) * 1.5 : (p.onGround ? Math.sin(t * 2.5) * 0.6 : 0), ty = p.y + 9 - bob + (p.land > 0 ? 2 : 0);
  // falda corta de cuadros
  ctx.fillStyle = '#2a0a12'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 7, hipY - 3); ctx.lineTo(cx + 7, hipY - 3); ctx.lineTo(cx + 9, hipY + 4); ctx.lineTo(cx - 9, hipY + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d7263d'; ctx.fillRect(cx - 8, hipY, 16, 1);
  // chaqueta de cuero corta y ancha (hombreras), con parche de corazón
  ctx.fillStyle = '#121016'; ctx.beginPath(); ctx.moveTo(cx - 9, ty + 3); ctx.lineTo(cx + 9, ty + 3); ctx.lineTo(cx + 7, hipY - 2); ctx.lineTo(cx - 7, hipY - 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c0223a'; ctx.beginPath(); ctx.moveTo(cx - 2, ty + 4); ctx.lineTo(cx + 2, ty + 4); ctx.lineTo(cx + 1.5, hipY - 3); ctx.lineTo(cx - 1.5, hipY - 3); ctx.fill(); // sudadera roja asomando
  ctx.fillStyle = '#c9ccd6'; for (let k = 0; k < 3; k++) ctx.fillRect(cx - f * 6, ty + 6 + k * 3, 1.5, 1.5); // tachuelas
  const bx = cx - f * 5, by = ty + 11; ctx.fillStyle = '#ff3d6e'; ctx.beginPath(); ctx.moveTo(bx, by + 3); ctx.bezierCurveTo(bx - 3, by, bx - 2, by - 2, bx, by - 0.5); ctx.bezierCurveTo(bx + 2, by - 2, bx + 3, by, bx, by + 3); ctx.fill();
  // cabeza con capucha roja
  const hx = cx + f * 1, hy = ty - 3;
  ctx.fillStyle = '#c0223a'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx - f * 9, hy + 8); ctx.quadraticCurveTo(hx - f * 11, hy - 11, hx + f * 1, hy - 11); ctx.quadraticCurveTo(hx + f * 10, hy - 10, hx + f * 9, hy + 2); ctx.lineTo(hx + f * 4, hy + 9); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e0a888'; ctx.beginPath(); ctx.ellipse(hx + f * 3, hy, 5, 6, 0, 0, 7); ctx.fill(); // cara
  ctx.fillStyle = '#0a0a10'; ctx.beginPath(); ctx.moveTo(hx + f * 8, hy - 3); ctx.lineTo(hx - f * 1, hy - 5); ctx.lineTo(hx + f * 1, hy); ctx.fill(); // flequillo
  ctx.fillStyle = '#ff3d6e'; ctx.fillRect(hx + f * 5 - 0.8, hy - 5, 1.6, 4); // mechón
  ctx.fillStyle = OUT; ctx.fillRect(hx + f * 5 - 1.5, hy - 1, 3, 1.6); ctx.fillRect(hx + f * 6.5 - 0.5, hy - 2, 1.6, 0.8); // ojo con raya
  // pañuelo de calavera tapando boca y nariz
  ctx.fillStyle = '#e8e4da'; ctx.beginPath(); ctx.moveTo(hx - f * 2, hy + 1); ctx.lineTo(hx + f * 8.5, hy + 1); ctx.lineTo(hx + f * 6, hy + 7); ctx.lineTo(hx, hy + 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = OUT; for (let k = 0; k < 3; k++) ctx.fillRect(hx + f * (2 + k * 2) - 0.5, hy + 4, 1, 2.5);
};
// brazo con la máquina de tatuar (copia de la parte final del dibujo base)
G.drawGunArm = function (ctx, p) {
  const f = p.face, cx = p.x + p.w / 2, t = p.anim, running = p.onGround && Math.abs(p.vx) > 30, ph = t * 13, SKIN = '#e0a888';
  const bob = running ? Math.abs(Math.sin(ph)) * 1.5 : (p.onGround ? Math.sin(t * 2.5) * 0.6 : 0), ty = p.y + 9 - bob + (p.land > 0 ? 2 : 0);
  const aiming = p.aimT > 0 || p.charge > 0.1 || p.aim !== 'f';
  let ang = !aiming ? (f > 0 ? 0.95 + (running ? Math.sin(ph) * 0.15 : Math.sin(t * 2) * 0.04) : Math.PI - 0.95 - (running ? Math.sin(ph) * 0.15 : 0)) : p.aim === 'u' ? -Math.PI / 2 : p.aim === 'd' ? Math.PI / 2 : (p.lastAng !== undefined && p.aimT > 0 ? p.lastAng : (f > 0 ? 0 : Math.PI));
  if (p.hang) ang = -Math.PI / 2;
  const sx = cx + f * 3 + Math.cos(ang) * 7, sy = ty + 8 + Math.sin(ang) * 5;
  ctx.strokeStyle = OUT; ctx.lineWidth = 5.5; ctx.beginPath(); ctx.moveTo(cx + f * 1, ty + 5); ctx.lineTo(sx, sy); ctx.stroke(); ctx.strokeStyle = '#121016'; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang); if (Math.cos(ang) < -0.01) ctx.scale(1, -1); ctx.translate(p.shotT > 0 ? -2 : 0, 0);
  ctx.fillStyle = OUT; ctx.fillRect(-2, -4, 17, 7); ctx.fillRect(1, 2, 4, 6); ctx.fillStyle = '#3a3a46'; ctx.fillRect(-1, -3, 15, 5);
  ctx.fillStyle = '#c9a227'; ctx.fillRect(3, -6, 5, 3); ctx.fillRect(3, 2, 5, 2); ctx.fillStyle = '#d8dce6'; ctx.fillRect(14, -1, 7, 1.5);
  const k = G.clamp(p.ink / p.inkMax(), 0, 1); ctx.fillStyle = OUT; ctx.fillRect(7, -9, 5, 6); ctx.fillStyle = '#1a0a14'; ctx.fillRect(8, -8, 3, 4); ctx.fillStyle = '#d7263d'; ctx.fillRect(8, -8 + 4 * (1 - k), 3, 4 * k);
  ctx.restore();
  ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(sx, sy, 2.4, 0, 7); ctx.fill();
  if (p.shotT > 0) { const mx = sx + Math.cos(ang) * 24, my = sy + Math.sin(ang) * 24; G.glow(ctx, mx, my, 12, 'rgba(255,61,110,1)', 0.8); ctx.fillStyle = '#ffd0dc'; ctx.beginPath(); ctx.arc(mx, my, 2.5, 0, 7); ctx.fill(); }
  if (p.charge > 0.15) { const q = Math.min(1, p.charge / ((p.chargeNeed || 0.42) + 0.15)); G.glow(ctx, sx + Math.cos(ang) * 18, sy + Math.sin(ang) * 18, 8 + q * 14, q >= 1 ? 'rgba(255,211,107,1)' : 'rgba(255,61,110,1)', 0.5 + q * 0.4); }
};
const baseFN = PP.fireNeedle; PP.fireNeedle = function (dir, charged) { baseFN.call(this, dir, charged); const s = g.shots[g.shots.length - 1]; if (s && s.owner === 'player' && s.ang !== undefined) this.lastAng = s.ang; };

// ---------------- enganches de dibujo ----------------
const baseTop = G.drawExtrasTop; G.drawExtrasTop = function (ctx, gg) { if (baseTop) baseTop(ctx, gg); drawOno(ctx, 1 / 60); };
const baseNoir = G.drawNoir; G.drawNoir = function (ctx, gg) { baseNoir(ctx, gg); frame(ctx); };
})();
