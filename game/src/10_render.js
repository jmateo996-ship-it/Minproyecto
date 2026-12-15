// ECO DE SAL — render: tiles, fondos, partículas, brillos
(function () {
'use strict';
const G = globalThis.G, TT = G.TT, TILE = G.TILE;

const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
G.mkCanvas = mkCanvas;

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
}
G.shade = shade;

// ---------- brillos (sprites radiales cacheados) ----------
const glowCache = {};
G.glow = function (ctx, x, y, r, color, a) {
  const k = color;
  let c = glowCache[k];
  if (!c) {
    c = mkCanvas(64, 64); const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.4, color.replace(/[\d.]+\)$/, '0.35)')); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); glowCache[k] = c;
  }
  const o = ctx.globalAlpha, op = ctx.globalCompositeOperation;
  ctx.globalAlpha = o * (a === undefined ? 1 : a); ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(c, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = o; ctx.globalCompositeOperation = op;
};
G.rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; };

// ---------- tiles ----------
const tileCache = {};
function tileSprite(bk, type, mask, v) {
  const S = G.S, key = bk + type + '_' + mask + '_' + v + '_' + S;
  let c = tileCache[key]; if (c) return c;
  c = mkCanvas(TILE * S, TILE * S); const g = c.getContext('2d'); g.scale(S, S);
  const B = G.BIOMES[bk], up = mask & 1, rt = mask & 2, dn = mask & 4, lf = mask & 8;
  const rnd = G.rng(G.hash(key));
  if (type === TT.SOLID || type === TT.CRACK) {
    const gr = g.createLinearGradient(0, 0, 0, TILE);
    gr.addColorStop(0, B.tile); gr.addColorStop(1, dn ? B.tileDark : shade(B.tile, -0.18));
    g.fillStyle = gr; g.fillRect(0, 0, TILE, TILE);
    // textura por bioma
    g.globalAlpha = 0.25;
    if (bk === 'V' || bk === 'T' || bk === 'K') { // ladrillo
      g.strokeStyle = B.tileDark; g.lineWidth = 1;
      const off = v % 2 ? 8 : 0;
      g.beginPath(); g.moveTo(0, 16); g.lineTo(32, 16); g.moveTo(off + 12, 0); g.lineTo(off + 12, 16); g.moveTo((off + 26) % 32, 16); g.lineTo((off + 26) % 32, 32); g.stroke();
    } else if (bk === 'C') {
      g.strokeStyle = B.tileDark; g.lineWidth = 2; g.beginPath(); g.ellipse(16, 16 + v * 3, 14, 4, 0.2 * v, 0, Math.PI * 2); g.stroke();
    } else if (bk === 'S') {
      g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.beginPath(); g.moveTo(4, 28); g.lineTo(14 + v * 3, 6); g.lineTo(26, 24); g.stroke();
    } else if (bk === 'E') {
      g.strokeStyle = '#ff7aa0'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 10 + v * 5); g.bezierCurveTo(10, 2, 20, 30, 32, 14 + v * 3); g.stroke();
    } else if (bk === 'J') {
      g.fillStyle = '#2b4a30'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(rnd() * 32, rnd() * 32, 2 + rnd() * 3, 0, 7); g.fill(); }
    }
    g.globalAlpha = 0.18; g.fillStyle = '#000';
    for (let i = 0; i < 5; i++) g.fillRect(rnd() * 30, rnd() * 30, 2, 2);
    g.globalAlpha = 1;
    // bordes
    g.fillStyle = B.edge;
    if (lf) g.fillRect(0, 0, 2.5, TILE);
    if (rt) g.fillRect(TILE - 2.5, 0, 2.5, TILE);
    if (dn) g.fillRect(0, TILE - 3, TILE, 3);
    if (up) {
      g.fillStyle = B.edge; g.fillRect(0, 0, TILE, 9);
      g.fillStyle = B.top; g.fillRect(0, 0, TILE, 6);
      g.fillStyle = shade(B.top, 0.4); g.fillRect(0, 0, TILE, 2);
      // hierba / costra
      g.fillStyle = B.top;
      for (let i = 0; i < 5; i++) { const x = rnd() * 30; g.beginPath(); g.moveTo(x, 1); g.lineTo(x + 2, -4 - rnd() * 3); g.lineTo(x + 4, 1); g.fill(); }
    }
    if (type === TT.CRACK) {
      g.strokeStyle = '#1a0d08'; g.lineWidth = 2; g.beginPath();
      g.moveTo(16, 2); g.lineTo(12, 12); g.lineTo(20, 18); g.lineTo(14, 30); g.moveTo(12, 12); g.lineTo(3, 16); g.moveTo(20, 18); g.lineTo(30, 22); g.stroke();
      g.strokeStyle = '#ffb060'; g.lineWidth = 0.8; g.stroke();
    }
  } else if (type === TT.PLAT) {
    g.fillStyle = B.edge; g.fillRect(0, 0, TILE, 11);
    g.fillStyle = B.plat; g.fillRect(lf ? 2 : 0, 1, TILE - (lf ? 2 : 0) - (rt ? 2 : 0), 8);
    g.fillStyle = shade(B.plat, 0.35); g.fillRect(0, 1, TILE, 2);
    g.fillStyle = B.edge;
    if (lf) { g.fillRect(4, 10, 3, 8); }
    if (rt) { g.fillRect(TILE - 7, 10, 3, 8); }
    g.globalAlpha = 0.3; g.fillRect(10 + v * 4, 3, 1, 5); g.globalAlpha = 1;
  } else if (type === TT.SPIKE) {
    g.fillStyle = B.edge; g.fillRect(0, 26, TILE, 6);
    for (let i = 0; i < 4; i++) {
      const x = i * 8; g.fillStyle = B.edge; g.beginPath(); g.moveTo(x - 1, 28); g.lineTo(x + 4, 8 + (i + v) % 2 * 4); g.lineTo(x + 9, 28); g.fill();
      g.fillStyle = B.spike; g.beginPath(); g.moveTo(x + 1, 27); g.lineTo(x + 4, 11 + (i + v) % 2 * 4); g.lineTo(x + 7, 27); g.fill();
    }
  } else if (type === TT.CRYSTAL) {
    g.fillStyle = '#5a2a08'; g.fillRect(0, 0, TILE, TILE);
    for (let i = 0; i < 3; i++) {
      const x = 4 + i * 10, h = 20 + rnd() * 10;
      g.fillStyle = '#ffb347'; g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 5, 32 - h); g.lineTo(x + 10, 32); g.fill();
      g.fillStyle = '#ffe2a0'; g.beginPath(); g.moveTo(x + 3, 32); g.lineTo(x + 5, 34 - h); g.lineTo(x + 6, 32); g.fill();
    }
  } else if (type === TT.SEAL) {
    g.fillStyle = '#2a1a06'; g.fillRect(0, 0, TILE, TILE);
    g.strokeStyle = '#ffd36b'; g.lineWidth = 2; g.strokeRect(3, 3, 26, 26);
    g.beginPath(); g.arc(16, 16, 7, 0, 7); g.moveTo(16, 6); g.lineTo(16, 26); g.stroke();
  } else if (type === TT.BARS) {
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, TILE, TILE);
    g.fillStyle = '#2a2230'; for (let i = 0; i < 3; i++) g.fillRect(4 + i * 11, 0, 4, TILE);
    g.fillStyle = '#9a8ab0'; for (let i = 0; i < 3; i++) g.fillRect(5 + i * 11, 0, 1.5, TILE);
  }
  tileCache[key] = c; return c;
}

G.drawTiles = function (ctx, room, cam, echoT, time) {
  const gen = room.gen, B = G.BIOMES[room.biome], t = gen.t, W = gen.W, H = gen.H;
  const x0 = Math.max(0, Math.floor(cam.x / TILE) - 1), x1 = Math.min(W - 1, Math.floor((cam.x + G.VW) / TILE) + 1);
  const y0 = Math.max(0, Math.floor(cam.y / TILE) - 1), y1 = Math.min(H - 1, Math.floor((cam.y + G.VH) / TILE) + 1);
  const solidish = v => v === TT.SOLID || v === TT.CRACK;
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? TT.SOLID : t[y * W + x];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const v = t[y * W + x]; if (!v) continue;
    const px = x * TILE, py = y * TILE;
    if (v === TT.SILENT) {
      const a = echoT > 0 ? Math.min(1, echoT * 2) : 0;
      ctx.strokeStyle = 'rgba(120,255,240,' + (0.12 + a * 0.8) + ')'; ctx.lineWidth = 1.5;
      ctx.setLineDash(a > 0 ? [] : [3, 5]); ctx.strokeRect(px + 1, py + 1, TILE - 2, 9); ctx.setLineDash([]);
      if (a > 0) { ctx.fillStyle = 'rgba(120,255,240,' + (0.35 * a) + ')'; ctx.fillRect(px + 1, py + 1, TILE - 2, 9); G.glow(ctx, px + 16, py + 5, 22, 'rgba(120,255,240,1)', 0.25 * a); }
      continue;
    }
    if (v === TT.SALVIVA) {
      const p = 0.6 + 0.4 * Math.sin(time * 3 + x * 0.7 + y);
      ctx.fillStyle = '#3a1060'; ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = 'rgba(200,120,255,' + (0.5 + 0.3 * p) + ')';
      ctx.beginPath(); ctx.moveTo(px + 4, py + 30); ctx.lineTo(px + 12, py + 2); ctx.lineTo(px + 18, py + 30); ctx.moveTo(px + 16, py + 30); ctx.lineTo(px + 24, py + 6); ctx.lineTo(px + 30, py + 30); ctx.fill();
      if ((x + y) % 3 === 0) G.glow(ctx, px + 16, py + 16, 26, 'rgba(190,110,255,1)', 0.35 * p);
      continue;
    }
    let mask = 0;
    if (v === TT.SOLID || v === TT.CRACK) {
      if (!solidish(at(x, y - 1))) mask |= 1; if (!solidish(at(x + 1, y))) mask |= 2; if (!solidish(at(x, y + 1))) mask |= 4; if (!solidish(at(x - 1, y))) mask |= 8;
    } else if (v === TT.PLAT) {
      if (at(x - 1, y) !== TT.PLAT) mask |= 8; if (at(x + 1, y) !== TT.PLAT) mask |= 2;
    }
    ctx.drawImage(tileSprite(room.biome, v, mask, (x * 7 + y * 13) % 3), px, py, TILE, TILE);
    if (v === TT.CRYSTAL && (x + y) % 2 === 0) G.glow(ctx, px + 16, py + 16, 30, 'rgba(255,170,60,1)', 0.3 + 0.1 * Math.sin(time * 4 + y));
    if (v === TT.SEAL) G.glow(ctx, px + 16, py + 16, 28, 'rgba(255,210,100,1)', 0.3);
  }
};

// ---------- fondos parallax ----------
const bgCache = {};
function bgLayer(bk, layer) {
  const S = Math.min(G.S, 2), key = bk + layer + '_' + S;
  if (bgCache[key]) return bgCache[key];
  const LW = 1024, LH = 420, c = mkCanvas(LW * S, LH * S), g = c.getContext('2d'); g.scale(S, S);
  const B = G.BIOMES[bk], rnd = G.rng(G.hash(key)), col = layer === 0 ? B.far : B.mid;
  g.fillStyle = col; g.strokeStyle = col;
  const ground = (base, amp, fr) => { g.beginPath(); g.moveTo(0, LH); for (let x = 0; x <= LW; x += 16) g.lineTo(x, base + Math.sin(x / LW * Math.PI * 2 * fr) * amp + Math.sin(x / LW * Math.PI * 2 * fr * 3.0) * amp * 0.3); g.lineTo(LW, LH); g.fill(); };
  if (bk === 'V') {
    if (layer === 0) {
      for (let i = 0; i < 14; i++) {
        const x = i * 74 + rnd() * 20, w = 40 + rnd() * 40, h = 120 + rnd() * 140;
        g.fillRect(x, LH - h, w, h);
        g.beginPath(); g.arc(x + w / 2, LH - h, w / 2, Math.PI, 0); g.fill();
        if (rnd() < 0.6) { g.fillRect(x + w / 2 - 2, LH - h - w / 2 - 20, 4, 22); }
      }
    } else {
      for (let i = 0; i < 10; i++) {
        const x = i * 104 + rnd() * 30, w = 60 + rnd() * 60, h = 60 + rnd() * 90;
        g.fillRect(x, LH - h, w, h); g.beginPath(); g.moveTo(x - 8, LH - h); g.lineTo(x + w / 2, LH - h - 30); g.lineTo(x + w + 8, LH - h); g.fill();
        g.save(); g.fillStyle = 'rgba(255,200,120,0.55)'; for (let k = 0; k < 4; k++) g.fillRect(x + 8 + rnd() * (w - 16), LH - h + 14 + rnd() * (h - 30), 5, 8); g.restore();
      }
    }
  } else if (bk === 'C' || bk === 'K') {
    g.lineWidth = layer === 0 ? 26 : 16; g.lineCap = 'round';
    for (let i = 0; i < 6; i++) { const x = i * 180 + rnd() * 40; g.beginPath(); g.arc(x + 90, LH + 40, 230 - layer * 70, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); }
    if (layer === 1) for (let i = 0; i < 26; i++) { const x = rnd() * LW, h = 30 + rnd() * 90; g.beginPath(); g.moveTo(x - 8, 0); g.lineTo(x, h); g.lineTo(x + 8, 0); g.fill(); }
    if (bk === 'K' && layer === 0) { g.beginPath(); g.arc(512, 230, 150, 0, 7); g.fill(); }
  } else if (bk === 'J') {
    for (let i = 0; i < (layer ? 8 : 12); i++) {
      const x = rnd() * LW, h = 160 + rnd() * 160, r = 50 + rnd() * 50;
      g.fillRect(x - 6, LH - h, 12 + layer * 6, h);
      g.beginPath(); g.ellipse(x, LH - h, r * 1.4, r * 0.6, 0, 0, 7); g.fill();
      if (layer) { g.save(); g.fillStyle = 'rgba(255,122,184,0.5)'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x - r + rnd() * r * 2, LH - h + r * 0.4, 3, 0, 7); g.fill(); } g.restore(); }
    }
    if (layer) { g.lineWidth = 2; for (let i = 0; i < 30; i++) { const x = rnd() * LW; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 10, 60, x - 4, 60 + rnd() * 120); g.stroke(); } }
  } else if (bk === 'S') {
    if (layer === 0) { ground(300, 30, 2); for (let i = 0; i < 3; i++) { const x = 150 + i * 340; g.fillRect(x, 40, 70, LH); g.beginPath(); g.ellipse(x + 35, 40, 120, 40, 0, Math.PI, 0); g.fill(); } }
    else { ground(340, 18, 3); for (let i = 0; i < 18; i++) { const x = rnd() * LW, h = 30 + rnd() * 80; g.beginPath(); g.moveTo(x - 10, LH); g.lineTo(x - 2, LH - 80 - h); g.lineTo(x + 12, LH); g.fill(); } }
  } else if (bk === 'E') {
    g.lineWidth = layer ? 14 : 30;
    for (let i = 0; i < 7; i++) { const x = i * 150 + rnd() * 40; g.beginPath(); g.moveTo(x, LH); g.bezierCurveTo(x + 40, 100, x + 140, 100, x + 180, LH); g.stroke(); }
    if (layer) { g.save(); g.fillStyle = 'rgba(255,120,210,0.45)'; for (let k = 0; k < 40; k++) { g.beginPath(); g.arc(rnd() * LW, rnd() * LH, 1 + rnd() * 3, 0, 7); g.fill(); } g.restore(); }
  } else if (bk === 'T') {
    if (layer === 0) {
      g.save(); g.fillStyle = 'rgba(255,240,210,0.85)'; g.beginPath(); g.arc(780, 90, 46, 0, 7); g.fill(); g.restore();
      for (let i = 0; i < 9; i++) { const x = i * 120 + rnd() * 30, w = 30 + rnd() * 30, h = 200 + rnd() * 180; g.fillRect(x, LH - h, w, h); g.beginPath(); g.moveTo(x - 4, LH - h); g.lineTo(x + w / 2, LH - h - 70); g.lineTo(x + w + 4, LH - h); g.fill(); }
    } else {
      for (let i = 0; i < 6; i++) {
        const x = i * 180 + 20; g.fillRect(x, 0, 26, LH); g.fillRect(x + 130, 0, 26, LH);
        g.beginPath(); g.moveTo(x, 120); g.quadraticCurveTo(x + 78, 20, x + 156, 120); g.lineTo(x + 156, 80); g.quadraticCurveTo(x + 78, -10, x, 80); g.fill();
        g.fillRect(x + 76, 0, 3, 150); g.beginPath(); g.moveTo(x + 62, 175); g.quadraticCurveTo(x + 77, 135, x + 92, 175); g.fill();
      }
    }
  }
  bgCache[key] = c; return c;
}
const skyCache = {};
G.drawBackground = function (ctx, bk, gx, gy, time) {
  const B = G.BIOMES[bk], VW = G.VW, VH = G.VH;
  let sky = skyCache[bk];
  if (!sky) { sky = mkCanvas(4, 256); const g = sky.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, B.sky[0]); gr.addColorStop(0.55, B.sky[1]); gr.addColorStop(1, B.sky[2]); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); skyCache[bk] = sky; }
  ctx.drawImage(sky, 0, 0, VW, VH);
  if (bk === 'V' || bk === 'J' || bk === 'S') { // sol / luz
    G.glow(ctx, VW * 0.72, VH * 0.35, 220, bk === 'S' ? 'rgba(255,255,255,1)' : 'rgba(255,190,120,1)', 0.35);
  }
  if (bk === 'T') { // estrellas
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 40; i++) { const sx = ((i * 97 - gx * 0.03) % VW + VW) % VW, sy = (i * 53) % 200; ctx.globalAlpha = 0.3 + 0.3 * Math.sin(time * 2 + i); ctx.fillRect(sx, sy, 1.5, 1.5); }
    ctx.globalAlpha = 1;
  }
  const L = 1024;
  for (let layer = 0; layer < 2; layer++) {
    const img = bgLayer(bk, layer), f = layer ? 0.35 : 0.15;
    const ox = -(((gx * f) % L) + L) % L, oy = VH - 420 + 40 - gy * (layer ? 0.06 : 0.03) % 60;
    ctx.globalAlpha = layer ? 0.95 : 0.85;
    for (let x = ox; x < VW; x += L) ctx.drawImage(img, x, oy, L, 420);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = B.fog; ctx.fillRect(0, 0, VW, VH);
};

// ---------- partículas ----------
G.FX = {
  list: [], texts: [], shake: 0, flash: 0, flashCol: '#fff', hitstop: 0,
  add(p) { if (this.list.length < 400) this.list.push(p); },
  burst(x, y, n, col, sp, opts) {
    opts = opts || {};
    for (let i = 0; i < n; i++) {
      const a = (opts.dir !== undefined ? opts.dir + (Math.random() - 0.5) * (opts.spread || 1.2) : Math.random() * 6.28), s = sp * (0.3 + Math.random() * 0.7);
      this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: opts.life || 0.5 + Math.random() * 0.4, max: opts.life || 0.9, col, size: opts.size || 2 + Math.random() * 2, g: opts.g === undefined ? 400 : opts.g, glow: opts.glow, drag: opts.drag || 0.98 });
    }
  },
  ring(x, y, r0, r1, col, dur, w) { this.add({ ring: 1, x, y, r0, r1, col, life: dur, max: dur, w: w || 3 }); },
  text(x, y, s, col) { this.texts.push({ x, y, s, col: col || '#fff', life: 1 }); },
  update(dt) {
    for (const p of this.list) {
      p.life -= dt; if (p.ring) continue;
      p.vx *= p.drag; p.vy = p.vy * p.drag + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
    this.list = this.list.filter(p => p.life > 0);
    for (const t of this.texts) { t.life -= dt; t.y -= 30 * dt; }
    this.texts = this.texts.filter(t => t.life > 0);
    this.shake = Math.max(0, this.shake - dt * 30); this.flash = Math.max(0, this.flash - dt * 3);
  },
  draw(ctx) {
    for (const p of this.list) {
      const a = Math.max(0, p.life / p.max);
      if (p.ring) {
        const k = 1 - a, r = p.r0 + (p.r1 - p.r0) * G.easeOut(k);
        ctx.strokeStyle = p.col; ctx.globalAlpha = a; ctx.lineWidth = p.w * a + 0.5; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.stroke();
        continue;
      }
      ctx.globalAlpha = a; ctx.fillStyle = p.col;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      if (p.glow) G.glow(ctx, p.x, p.y, p.size * 4, p.glow, a * 0.6);
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
    for (const t of this.texts) { ctx.globalAlpha = Math.min(1, t.life * 2); ctx.fillStyle = '#000'; ctx.fillText(t.s, t.x + 1, t.y + 1); ctx.fillStyle = t.col; ctx.fillText(t.s, t.x, t.y); }
    ctx.globalAlpha = 1;
  }
};

// partículas ambientales por bioma (en coordenadas de pantalla)
const amb = [];
G.ambient = function (ctx, bk, dt, time, wind) {
  const VW = G.VW, VH = G.VH, kind = G.BIOMES[bk].part, n = G.lowFx ? 18 : 40;
  while (amb.length < n) amb.push({ x: Math.random() * VW, y: Math.random() * VH, s: Math.random(), p: Math.random() * 6 });
  for (const a of amb) {
    let vx = 0, vy = 0;
    if (kind === 'ember') { vx = 6 * Math.sin(time + a.p); vy = -12 - a.s * 10; }
    else if (kind === 'mote') { vx = 4 * Math.sin(time * 0.7 + a.p); vy = 4 * Math.cos(time * 0.5 + a.p); }
    else if (kind === 'spore') { vx = 10 + 8 * Math.sin(time + a.p); vy = 6 * Math.sin(time * 1.3 + a.p); }
    else if (kind === 'salt') { vx = 40 + a.s * 60 + (wind || 0) * 0.6; vy = 10 + a.s * 20; }
    else if (kind === 'bubble') { vx = 3 * Math.sin(time * 2 + a.p); vy = -10 - a.s * 14; }
    else if (kind === 'star') { vx = 2; vy = 3 * Math.sin(time + a.p); }
    a.x += vx * dt; a.y += vy * dt;
    if (a.x > VW + 5) a.x = -5; if (a.x < -5) a.x = VW + 5; if (a.y < -5) a.y = VH + 5; if (a.y > VH + 5) a.y = -5;
    const col = kind === 'ember' ? 'rgba(255,190,110,' : kind === 'mote' ? 'rgba(95,242,214,' : kind === 'spore' ? 'rgba(255,160,210,' : kind === 'salt' ? 'rgba(255,255,255,' : kind === 'bubble' ? 'rgba(255,120,210,' : 'rgba(220,210,255,';
    ctx.fillStyle = col + (0.35 + 0.4 * Math.sin(time * 2 + a.p) ** 2) + ')';
    const sz = 1 + a.s * 2;
    ctx.fillRect(a.x, a.y, sz, kind === 'salt' ? sz * 0.6 : sz);
  }
};

// viñeta
let vig = null, vigKey = '';
G.drawVignette = function (ctx) {
  const k = G.VW + 'x' + G.VH;
  if (vigKey !== k) {
    vig = mkCanvas(G.VW / 2, G.VH / 2); const g = vig.getContext('2d');
    const gr = g.createRadialGradient(G.VW / 4, G.VH / 4, G.VH * 0.18, G.VW / 4, G.VH / 4, G.VW * 0.32);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.55)'); g.fillStyle = gr; g.fillRect(0, 0, G.VW, G.VH); vigKey = k;
  }
  ctx.drawImage(vig, 0, 0, G.VW, G.VH);
};
G.drawDecor = function (ctx, room, cam, t) {
  const B = G.BIOMES[room.biome], bk = room.biome, OUT = '#120a14';
  for (const d of room.gen.decor) {
    if (d.x < cam.x - 60 || d.x > cam.x + G.VW + 60 || d.y < cam.y - 120 || d.y > cam.y + G.VH + 120) continue;
    const x = d.x, y = d.y, s = d.s, sw = Math.sin(t * 1.5 + x * 0.05);
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.lineWidth = 1.5; ctx.strokeStyle = OUT;
    if (d.hang) {
      ctx.rotate(sw * 0.06);
      if (bk === 'J' || bk === 'E' || bk === 'K') { ctx.strokeStyle = bk === 'J' ? '#3f7a3a' : '#8a2a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(8 * sw, 30, 0, 50 + d.k * 20); ctx.stroke(); if (bk === 'J') { ctx.fillStyle = '#ff7ab8'; ctx.beginPath(); ctx.arc(0, 50 + d.k * 20, 4, 0, 7); ctx.fill(); } else G.glow(ctx, 0, 50 + d.k * 20, 14, G.rgba(B.accent, 1), 0.5); }
      else if (bk === 'C') { ctx.strokeStyle = '#cfc6b0'; ctx.lineWidth = 1; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 6, 0); ctx.lineTo(i * 6, 20 + i * 4); ctx.stroke(); ctx.fillStyle = '#efe8d2'; ctx.fillRect(i * 6 - 2, 20 + i * 4, 4, 10); } }
      else { ctx.strokeStyle = '#3a2a1a'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 26 + d.k * 10); ctx.stroke(); ctx.translate(0, 26 + d.k * 10);
        if (bk === 'V') { ctx.fillStyle = '#ffcf7a'; ctx.fillRect(-5, 0, 10, 12); ctx.strokeRect(-5, 0, 10, 12); G.glow(ctx, 0, 6, 26, 'rgba(255,190,100,1)', 0.55); }
        else { ctx.fillStyle = '#c9a24a'; ctx.beginPath(); ctx.moveTo(-6, 12); ctx.quadraticCurveTo(-6, 0, 0, 0); ctx.quadraticCurveTo(6, 0, 6, 12); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
      ctx.restore(); continue;
    }
    switch (bk) {
      case 'V':
        if (d.k === 0) { ctx.fillStyle = '#7a4a2a'; ctx.fillRect(-10, -16, 20, 16); ctx.strokeRect(-10, -16, 20, 16); ctx.beginPath(); ctx.moveTo(-10, -16); ctx.lineTo(10, 0); ctx.stroke(); }
        else if (d.k === 1) { ctx.fillStyle = '#3a2418'; ctx.fillRect(-1.5, -40, 3, 40); ctx.fillStyle = '#ffcf7a'; ctx.fillRect(-5, -48, 10, 10); ctx.strokeRect(-5, -48, 10, 10); G.glow(ctx, 0, -43, 30, 'rgba(255,190,100,1)', 0.55); }
        else { ctx.fillStyle = '#b06a3a'; ctx.beginPath(); ctx.ellipse(0, -9, 8, 9, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillRect(-4, -20, 8, 4); }
        break;
      case 'C':
        if (d.k === 0) { ctx.fillStyle = '#efe8d2'; ctx.beginPath(); ctx.arc(0, -7, 7, Math.PI, 0); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = OUT; ctx.fillRect(-4, -8, 2.5, 3); ctx.fillRect(1.5, -8, 2.5, 3); }
        else { for (let i = 0; i < 3; i++) { const h = 8 + i * 5; ctx.fillStyle = '#2a5a54'; ctx.fillRect(-6 + i * 5, -h, 2, h); ctx.fillStyle = '#5ff2d6'; ctx.beginPath(); ctx.ellipse(-5 + i * 5, -h, 4, 2.5, 0, 0, 7); ctx.fill(); } G.glow(ctx, 0, -12, 24, 'rgba(95,242,214,1)', 0.45); }
        break;
      case 'J':
        ctx.strokeStyle = '#5fbf5a'; ctx.lineWidth = 2; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 3, 0); ctx.quadraticCurveTo(i * 4 + sw * 3, -8, i * 5 + sw * 5, -14 - (i & 1) * 5); ctx.stroke(); }
        if (d.k > 0) { ctx.fillStyle = d.k === 1 ? '#ff7ab8' : '#ffd36b'; ctx.beginPath(); ctx.arc(sw * 5, -18, 4, 0, 7); ctx.fill(); }
        break;
      case 'S':
        ctx.fillStyle = 'rgba(230,245,255,0.9)'; ctx.strokeStyle = '#8ea3b5';
        for (let i = 0; i < 3; i++) { const h = 10 + ((d.k + i) % 3) * 8; ctx.beginPath(); ctx.moveTo(-8 + i * 6, 0); ctx.lineTo(-5 + i * 6, -h); ctx.lineTo(-2 + i * 6, 0); ctx.fill(); ctx.stroke(); }
        if (d.k === 0) { ctx.fillStyle = '#5a4a3a'; ctx.fillRect(8, -38, 2, 38); ctx.fillStyle = '#c45a2c'; ctx.beginPath(); ctx.moveTo(10, -38); ctx.quadraticCurveTo(22 + sw * 6, -34, 26 + sw * 8, -28); ctx.lineTo(10, -28); ctx.fill(); }
        break;
      case 'E':
        ctx.fillStyle = B.tile; ctx.beginPath(); ctx.ellipse(0, -6, 9, 7 + sw, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffb0e0'; ctx.beginPath(); ctx.arc(0, -9, 3 + sw, 0, 7); ctx.fill(); G.glow(ctx, 0, -9, 20, 'rgba(255,106,213,1)', 0.5);
        break;
      case 'T':
        if (d.k < 2) { for (let i = 0; i < 3; i++) { ctx.fillStyle = '#e9dcc8'; ctx.fillRect(-7 + i * 6, -8 - i * 3, 4, 8 + i * 3); ctx.fillStyle = '#ffd36b'; ctx.beginPath(); ctx.ellipse(-5 + i * 6, -11 - i * 3, 1.6, 3, 0, 0, 7); ctx.fill(); } G.glow(ctx, 0, -14, 22, 'rgba(255,211,107,1)', 0.5); }
        else { const cs = ['#7a3a5a', '#3a5a7a', '#5a7a3a']; for (let i = 0; i < 4; i++) { ctx.fillStyle = cs[i % 3]; ctx.fillRect(-9, -4 - i * 4, 18 - i * 2, 4); ctx.strokeRect(-9, -4 - i * 4, 18 - i * 2, 4); } }
        break;
      case 'K':
        ctx.fillStyle = '#3a0f12'; ctx.beginPath(); ctx.ellipse(0, 0, 10, 5, 0, Math.PI, 0); ctx.fill(); ctx.stroke(); G.glow(ctx, 0, -4, 22, 'rgba(255,150,70,1)', 0.4 + 0.2 * sw);
        if (Math.random() < 0.05) G.FX.add({ x: x, y: y - 4, vx: (Math.random() - 0.5) * 20, vy: -40, life: 0.8, max: 0.8, col: '#ffb060', size: 2, g: -20, drag: 1 });
        break;
    }
    ctx.restore();
  }
};
G.clearRenderCaches = () => { for (const k in tileCache) delete tileCache[k]; for (const k in bgCache) delete bgCache[k]; };
})();
