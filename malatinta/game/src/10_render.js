// MALA TINTA — render: tiles, fondos, partículas, brillos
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
    // textura por distrito
    g.globalAlpha = 0.3; g.lineWidth = 1; g.strokeStyle = B.tileDark; g.fillStyle = B.tileDark;
    if (bk === 'V') { g.strokeRect(0.5, 0.5, 31, 31); g.beginPath(); g.moveTo(0, 10 + v * 6); g.lineTo(9 + v * 5, 14); g.lineTo(20, 9); g.stroke(); } // losas de hormigón agrietadas
    else if (bk === 'C') { const off = v % 2 ? 0 : 8; for (const y of [0, 8, 16, 24]) { g.strokeRect(-0.5 + ((y / 8) % 2 ? off : 0), y + 0.5, 16, 8); g.strokeRect(15.5 + ((y / 8) % 2 ? off : 0), y + 0.5, 16, 8); } } // ladrillo de alcantarilla
    else if (bk === 'J') { g.strokeRect(0.5, 0.5, 31, 31); for (const [x, y] of [[4, 4], [28, 4], [4, 28], [28, 28]]) { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); } g.fillStyle = '#8a3a14'; g.fillRect(6 + v * 6, 12, 6, 10); } // chapa oxidada con remaches
    else if (bk === 'S') { g.beginPath(); for (let y = 6; y < 32; y += 8) { g.moveTo(0, y); g.lineTo(32, y); } g.stroke(); } // tela asfáltica
    else if (bk === 'E') { g.strokeStyle = '#8a8478'; g.strokeRect(0.5, 0.5, 15, 15); g.strokeRect(16.5, 0.5, 15, 15); g.strokeRect(0.5, 16.5, 15, 15); g.strokeRect(16.5, 16.5, 15, 15); g.fillStyle = '#7a1020'; if (v === 1) { g.globalAlpha = 0.5; g.fillRect(10, 18, 3, 12); } } // azulejo blanco
    else if (bk === 'T') { g.strokeStyle = '#d9b44a'; g.strokeRect(2.5, 2.5, 27, 27); g.beginPath(); g.moveTo(16, 6); g.lineTo(26, 16); g.lineTo(16, 26); g.lineTo(6, 16); g.closePath(); g.stroke(); } // mármol verde con oro
    else { g.strokeStyle = '#7a5aff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 8 + v * 6); g.bezierCurveTo(10, 30, 22, 0, 32, 18); g.stroke(); } // carne con venas de tinta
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
      if (bk === 'V' || bk === 'S') { g.fillStyle = shade(B.top, -0.3); for (let x = 0; x < 32; x += 8) g.fillRect(x, 6, 7, 2); } // bordillo / pretil
      else if (bk === 'C' || bk === 'K') { g.fillStyle = bk === 'C' ? 'rgba(157,255,58,0.5)' : 'rgba(176,122,255,0.5)'; g.fillRect(rnd() * 24, 6, 6, 3 + rnd() * 6); } // limo / tinta que chorrea
      else if (bk === 'T') { g.fillStyle = '#7a1020'; g.fillRect(0, 6, TILE, 3); } // alfombra roja
    }
    if (type === TT.CRACK) {
      g.strokeStyle = '#1a0d08'; g.lineWidth = 2; g.beginPath();
      g.moveTo(16, 2); g.lineTo(12, 12); g.lineTo(20, 18); g.lineTo(14, 30); g.moveTo(12, 12); g.lineTo(3, 16); g.moveTo(20, 18); g.lineTo(30, 22); g.stroke();
      g.strokeStyle = '#7a1020'; g.lineWidth = 0.8; g.stroke();
    }
  } else if (type === TT.PLAT) {
    if (bk === 'V' || bk === 'S') { // rejilla de escalera de incendios
      g.fillStyle = '#1a1a22'; g.fillRect(0, 0, TILE, 4); g.fillRect(0, 8, TILE, 2);
      g.fillStyle = '#4a4a56'; for (let x = 1; x < 32; x += 4) g.fillRect(x, 1, 2, 8);
      if (lf || rt) { g.fillStyle = '#1a1a22'; g.fillRect(lf ? 1 : TILE - 3, -6, 2, 16); }
    } else if (bk === 'C') { // tubería
      g.fillStyle = '#2a3226'; g.fillRect(0, 0, TILE, 10); g.fillStyle = '#5a6a4a'; g.fillRect(0, 2, TILE, 4);
      if (v === 0) { g.fillStyle = '#7a8a5a'; g.fillRect(12, 0, 4, 10); }
    } else if (bk === 'J') { // tablón de cubierta
      g.fillStyle = B.edge; g.fillRect(0, 0, TILE, 9); g.fillStyle = '#7a5a3a'; g.fillRect(lf ? 1 : 0, 1, TILE - (lf ? 1 : 0) - (rt ? 1 : 0), 6);
      g.fillStyle = '#4a3020'; g.fillRect(10 + v * 5, 1, 1, 6);
    } else if (bk === 'E') { // raíl con ganchos
      g.fillStyle = '#5a5a64'; g.fillRect(0, 0, TILE, 6); g.fillStyle = '#9a9aa6'; g.fillRect(0, 1, TILE, 2);
      g.strokeStyle = '#9a9aa6'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(16, 6); g.lineTo(16, 12); g.arc(19, 12, 3, Math.PI, Math.PI * 2.4, true); g.stroke();
    } else if (bk === 'T') { // palco dorado
      g.fillStyle = '#3a1010'; g.fillRect(0, 0, TILE, 6); g.fillStyle = '#d9b44a'; g.fillRect(0, 0, TILE, 2);
      g.fillStyle = '#d9b44a'; for (let x = 3; x < 32; x += 7) g.fillRect(x, 6, 2, 8); g.fillRect(0, 13, TILE, 2);
    } else { // membrana de tinta
      g.fillStyle = '#1a1030'; g.beginPath(); g.moveTo(0, 0); g.lineTo(32, 0); g.lineTo(32, 6); g.quadraticCurveTo(16, 14, 0, 6); g.fill();
      g.fillStyle = 'rgba(176,122,255,0.6)'; g.fillRect(0, 0, TILE, 2);
    }
  } else if (type === TT.SPIKE) {
    if (bk === 'C' || bk === 'K' || bk === 'J' || bk === 'V') { // líquido: ácido, tinta, agua sucia del puerto
      const col = bk === 'C' ? ['#2a5a10', '#9dff3a'] : bk === 'K' ? ['#100a20', '#b07aff'] : ['#0a1a2a', '#6aa8c8'];
      g.fillStyle = col[0]; g.fillRect(0, 12, TILE, 20); g.fillStyle = col[1]; g.globalAlpha = 0.8;
      g.beginPath(); g.moveTo(0, 13); for (let x = 0; x <= 32; x += 8) g.quadraticCurveTo(x + 4, 10 + (v % 2) * 2, x + 8, 13); g.lineTo(32, 16); g.lineTo(0, 16); g.fill(); g.globalAlpha = 1;
    } else if (bk === 'S') { // vacío entre edificios: solo se ve la calle muy abajo
      g.fillStyle = '#05040a'; g.fillRect(0, 0, TILE, TILE); g.fillStyle = 'rgba(255,214,140,0.35)'; g.fillRect(6 + v * 7, 22, 3, 2);
    } else if (bk === 'E') { // cuchillas de la cadena de despiece
      g.fillStyle = '#3a3a44'; g.fillRect(0, 26, TILE, 6);
      for (let i = 0; i < 2; i++) { g.fillStyle = '#d8dce6'; g.beginPath(); g.moveTo(2 + i * 16, 26); g.lineTo(9 + i * 16, 10 + v * 2); g.lineTo(14 + i * 16, 26); g.fill(); }
    } else { // T: cristales rotos de copas
      g.fillStyle = '#1a3a2a'; g.fillRect(0, 28, TILE, 4);
      for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(220,240,255,0.85)'; const x = 2 + i * 6; g.beginPath(); g.moveTo(x, 29); g.lineTo(x + 2 + (i + v) % 3, 16 + ((i * 5 + v) % 8)); g.lineTo(x + 5, 29); g.fill(); }
    }
  } else if (type === TT.CRYSTAL) {
    // cristal de neón: vidrio con un tubo encendido dentro
    g.fillStyle = '#1a0a1e'; g.fillRect(0, 0, TILE, TILE);
    g.fillStyle = 'rgba(255,90,200,0.25)'; g.fillRect(2, 2, TILE - 4, TILE - 4);
    g.strokeStyle = '#ff5ad0'; g.lineWidth = 3; g.beginPath(); g.moveTo(6, 8 + v * 4); g.quadraticCurveTo(16, 26, 26, 8 + v * 3); g.stroke();
    g.strokeStyle = '#ffe0f6'; g.lineWidth = 1; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(4, 28); g.lineTo(12, 20); g.stroke();
  } else if (type === TT.SEAL) {
    // compuerta de acero con el corazón y el puñal
    g.fillStyle = '#20202a'; g.fillRect(0, 0, TILE, TILE);
    g.strokeStyle = '#6a6a7a'; g.lineWidth = 2; g.strokeRect(3, 3, 26, 26);
    g.fillStyle = '#d7263d'; g.beginPath(); g.moveTo(16, 25); g.bezierCurveTo(6, 18, 8, 9, 12, 9); g.bezierCurveTo(14, 9, 16, 11, 16, 13); g.bezierCurveTo(16, 11, 18, 9, 20, 9); g.bezierCurveTo(24, 9, 26, 18, 16, 25); g.fill();
    g.strokeStyle = '#e8e8f0'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(24, 5); g.lineTo(9, 24); g.stroke();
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
      ctx.strokeStyle = 'rgba(255,61,110,' + (0.10 + a * 0.85) + ')'; ctx.lineWidth = 1.5;
      ctx.setLineDash(a > 0 ? [] : [3, 5]); ctx.strokeRect(px + 1, py + 1, TILE - 2, 9); ctx.setLineDash([]);
      if (a > 0) { ctx.fillStyle = 'rgba(255,61,110,' + (0.4 * a) + ')'; ctx.fillRect(px + 1, py + 1, TILE - 2, 9); ctx.fillRect(px + 6 + (x % 3) * 6, py + 10, 2, 4 + (x % 4) * 2); G.glow(ctx, px + 16, py + 5, 22, 'rgba(255,61,110,1)', 0.25 * a); }
      continue;
    }
    if (v === TT.SALVIVA) {
      const p = 0.6 + 0.4 * Math.sin(time * 3 + x * 0.7 + y);
      ctx.fillStyle = '#0a0612'; ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = 'rgba(120,60,200,' + (0.45 + 0.3 * p) + ')';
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
    if (v === TT.CRYSTAL && (x + y) % 2 === 0) G.glow(ctx, px + 16, py + 16, 30, 'rgba(255,90,210,1)', 0.3 + 0.12 * (Math.sin(time * 9 + y) > -0.8 ? 1 : 0));
    if (v === TT.SEAL) G.glow(ctx, px + 16, py + 16, 28, 'rgba(215,38,61,1)', 0.3);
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
  const neon = (x, y, w, h, c1) => { g.save(); g.shadowColor = c1; g.shadowBlur = 14; g.fillStyle = c1; g.globalAlpha = 0.75; g.fillRect(x, y, w, h); g.restore(); };
  const windows = (x, y, w, h, c1, p) => { g.save(); g.fillStyle = c1; for (let yy = y + 10; yy < y + h - 8; yy += 14) for (let xx = x + 6; xx < x + w - 6; xx += 10) if (rnd() < p) g.fillRect(xx, yy, 4, 6); g.restore(); };
  if (bk === 'V') { // muelle: ciudad, grúas y almacenes con neón
    if (layer === 0) {
      for (let i = 0; i < 16; i++) { const x = i * 66 + rnd() * 20, w = 36 + rnd() * 40, h = 140 + rnd() * 180; g.fillRect(x, LH - h, w, h); if (rnd() < 0.5) g.fillRect(x + w / 2 - 1, LH - h - 30, 2, 30); windows(x, LH - h, w, h, 'rgba(255,214,140,0.35)', 0.25); }
    } else {
      for (let i = 0; i < 4; i++) { const x = i * 260 + rnd() * 60; g.fillRect(x, LH - 260, 10, 260); g.fillRect(x - 60, LH - 260, 180, 8); g.beginPath(); g.moveTo(x, LH - 252); g.lineTo(x - 50, LH - 252); g.lineTo(x, LH - 200); g.fill(); g.fillRect(x + 100, LH - 252, 2, 70); }
      for (let i = 0; i < 7; i++) { const x = i * 150 + rnd() * 40, w = 100 + rnd() * 40, h = 70 + rnd() * 50; g.fillRect(x, LH - h, w, h); g.beginPath(); g.moveTo(x - 6, LH - h); g.lineTo(x + w / 2, LH - h - 24); g.lineTo(x + w + 6, LH - h); g.fill(); if (rnd() < 0.7) neon(x + 14, LH - h + 14, 30 + rnd() * 40, 6, rnd() < 0.5 ? '#ff3d6e' : '#3df2ff'); }
    }
  } else if (bk === 'C') { // cloacas: arcos de ladrillo y tuberías
    g.lineWidth = layer === 0 ? 30 : 18;
    for (let i = 0; i < 6; i++) { const x = i * 180 + rnd() * 30; g.beginPath(); g.arc(x + 90, LH, 200 - layer * 60, Math.PI, 0); g.stroke(); }
    if (layer) { g.lineWidth = 10; for (let i = 0; i < 5; i++) { const y = 60 + i * 60 + rnd() * 20; g.beginPath(); g.moveTo(0, y); g.lineTo(LW, y + rnd() * 10); g.stroke(); for (let k = 0; k < 6; k++) g.fillRect(rnd() * LW, y - 9, 6, 18); } }
  } else if (bk === 'J') { // cementerio de barcos: cascos ladeados y mástiles
    for (let i = 0; i < (layer ? 5 : 7); i++) {
      const x = i * (layer ? 220 : 150) + rnd() * 60, w = 160 + rnd() * 120, h = 60 + rnd() * 50, tilt = (rnd() - 0.5) * 0.3;
      g.save(); g.translate(x, LH - 40 - layer * 10); g.rotate(tilt);
      g.beginPath(); g.moveTo(-w / 2, -h); g.lineTo(w / 2 + 30, -h); g.lineTo(w / 2, 0); g.lineTo(-w / 2 + 20, 0); g.closePath(); g.fill();
      g.fillRect(-6, -h - 140 - rnd() * 60, 6, 150); g.fillRect(-60, -h - 110, 120, 4);
      g.lineWidth = 1.5; g.beginPath(); g.moveTo(-3, -h - 150); g.lineTo(w / 2 + 25, -h); g.moveTo(-3, -h - 150); g.lineTo(-w / 2, -h); g.stroke();
      g.restore();
    }
  } else if (bk === 'S') { // azoteas: depósitos de agua, antenas y carteles
    for (let i = 0; i < (layer ? 9 : 14); i++) {
      const x = i * (layer ? 120 : 76) + rnd() * 30, w = 50 + rnd() * 60, h = (layer ? 60 : 160) + rnd() * 120;
      g.fillRect(x, LH - h, w, h);
      if (layer === 0) windows(x, LH - h, w, h, 'rgba(160,220,255,0.3)', 0.2);
      if (layer && rnd() < 0.5) { g.fillRect(x + 8, LH - h - 46, 34, 30); g.fillRect(x + 12, LH - h - 16, 3, 16); g.fillRect(x + 35, LH - h - 16, 3, 16); g.beginPath(); g.moveTo(x + 6, LH - h - 46); g.lineTo(x + 25, LH - h - 60); g.lineTo(x + 44, LH - h - 46); g.fill(); }
      else if (layer) { g.fillRect(x + w / 2, LH - h - 70, 2, 70); g.fillRect(x + w / 2 - 14, LH - h - 56, 30, 2); neon(x + 6, LH - h - 34, w - 12, 18, rnd() < 0.5 ? '#ff4fd8' : '#6ae4ff'); }
    }
  } else if (bk === 'E') { // matadero: raíles con ganchos y reses colgadas
    if (layer === 0) { g.save(); g.globalAlpha = 0.5; for (let x = 0; x < LW; x += 24) g.fillRect(x, 0, 1, LH); for (let y = 0; y < LH; y += 24) g.fillRect(0, y, LW, 1); g.restore(); }
    g.fillRect(0, 30 + layer * 30, LW, 6);
    for (let i = 0; i < (layer ? 9 : 14); i++) { const x = i * (layer ? 116 : 74) + rnd() * 20, len = 30 + rnd() * 40; g.fillRect(x, 36 + layer * 30, 2, len); const y = 36 + layer * 30 + len;
      g.beginPath(); g.ellipse(x + 1, y + 40, 16 + layer * 6, 42 + layer * 10, 0, 0, 7); g.fill(); g.fillRect(x - 3, y, 8, 10); }
  } else if (bk === 'T') { // casino: arañas de cristal, columnas y naipes gigantes
    if (layer === 0) {
      for (let i = 0; i < 8; i++) { const x = i * 130 + 30; g.fillRect(x, 0, 30, LH); g.fillRect(x - 8, 0, 46, 20); }
      g.save(); g.fillStyle = 'rgba(255,210,90,0.5)'; for (let i = 0; i < 5; i++) { const x = 100 + i * 200; g.fillRect(x, 0, 2, 60); g.beginPath(); g.moveTo(x - 40, 60); g.lineTo(x + 42, 60); g.lineTo(x + 1, 110); g.fill(); for (let k = 0; k < 7; k++) g.fillRect(x - 36 + k * 12, 62, 2, 30 + (k % 2) * 10); } g.restore();
    } else {
      for (let i = 0; i < 6; i++) { const x = i * 180 + rnd() * 30, y = LH - 200 - rnd() * 60; g.save(); g.translate(x, y); g.rotate((rnd() - 0.5) * 0.5); g.fillRect(-45, -65, 90, 130); g.fillStyle = 'rgba(255,60,60,0.5)'; g.font = 'bold 40px serif'; g.fillText(rnd() < 0.5 ? '♥' : '♦', -14, 14); g.restore(); }
      g.beginPath(); g.ellipse(512, LH, 420, 80, 0, Math.PI, 0); g.fill();
    }
  } else if (bk === 'K') { // el fondo: tentáculos y un ojo enorme
    g.lineCap = 'round';
    if (layer === 0) { g.beginPath(); g.ellipse(512, 210, 170, 110, 0, 0, 7); g.fill(); g.save(); g.fillStyle = 'rgba(176,122,255,0.35)'; g.beginPath(); g.ellipse(512, 210, 60, 90, 0, 0, 7); g.fill(); g.restore(); }
    for (let i = 0; i < (layer ? 7 : 5); i++) { const x = rnd() * LW; g.lineWidth = layer ? 22 : 40; g.beginPath(); g.moveTo(x, LH + 20); g.bezierCurveTo(x - 80, LH - 160, x + 120, LH - 220, x + 30 - rnd() * 80, LH - 300 - rnd() * 80); g.stroke(); }
  }
  bgCache[key] = c; return c;
}
const skyCache = {};
G.drawBackground = function (ctx, bk, gx, gy, time) {
  const B = G.BIOMES[bk], VW = G.VW, VH = G.VH;
  let sky = skyCache[bk];
  if (!sky) { sky = mkCanvas(4, 256); const g = sky.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, B.sky[0]); gr.addColorStop(0.55, B.sky[1]); gr.addColorStop(1, B.sky[2]); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); skyCache[bk] = sky; }
  ctx.drawImage(sky, 0, 0, VW, VH);
  if (bk === 'V' || bk === 'S') { // luna tras la lluvia y resplandor de neón
    G.glow(ctx, VW * 0.78, VH * 0.18, 60, 'rgba(230,235,255,1)', 0.5); G.glow(ctx, VW * 0.3, VH * 0.85, 260, bk === 'S' ? 'rgba(255,79,216,1)' : 'rgba(255,61,110,1)', 0.22);
  }
  if (bk === 'J') G.glow(ctx, VW * 0.65, VH * 0.4, 240, 'rgba(255,190,140,1)', 0.18);
  if (bk === 'K') G.glow(ctx, VW * 0.5, VH * 0.45, 200 + 20 * Math.sin(time * 1.3), 'rgba(140,80,255,1)', 0.25);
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
    else if (kind === 'rain') { vx = -60 + (wind || 0) * 0.5; vy = 420 + a.s * 200; }
    else if (kind === 'drip') { vx = 0; vy = 30 + a.s * 120; }
    a.x += vx * dt; a.y += vy * dt;
    if (a.x > VW + 5) a.x = -5; if (a.x < -5) a.x = VW + 5; if (a.y < -5) a.y = VH + 5; if (a.y > VH + 5) a.y = -5;
    if (kind === 'rain') { ctx.strokeStyle = 'rgba(170,200,255,' + (0.18 + a.s * 0.25) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x + vx * 0.03, a.y + vy * 0.03); ctx.stroke(); continue; }
    if (kind === 'drip') { ctx.fillStyle = 'rgba(200,20,30,' + (0.35 + a.s * 0.4) + ')'; ctx.fillRect(a.x, a.y, 1.5, 3 + a.s * 3); continue; }
    const col = kind === 'ember' ? 'rgba(255,190,110,' : kind === 'mote' ? 'rgba(200,255,140,' : kind === 'spore' ? 'rgba(255,160,210,' : kind === 'salt' ? 'rgba(255,255,255,' : kind === 'bubble' ? 'rgba(255,120,210,' : 'rgba(220,210,255,';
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
G.drawDecor = function (ctx, room, cam, t) { // atrezo urbano de Puerto Carmín
  const bk = room.biome, OUT = '#07060a';
  for (const d of room.gen.decor) {
    if (d.x < cam.x - 60 || d.x > cam.x + G.VW + 60 || d.y < cam.y - 120 || d.y > cam.y + G.VH + 120) continue;
    const x = d.x, y = d.y, s = d.s, sw = Math.sin(t * 1.5 + x * 0.05);
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.lineWidth = 1.5; ctx.strokeStyle = OUT;
    if (d.hang) {
      ctx.rotate(sw * 0.06);
      if (bk === 'E') { // gancho de carnicero
        ctx.strokeStyle = '#6a6a74'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 30 + d.k * 14); ctx.stroke(); ctx.translate(0, 30 + d.k * 14);
        ctx.strokeStyle = '#c9ccd6'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 6); ctx.arc(4, 6, 4, Math.PI, Math.PI * 2.4, true); ctx.stroke();
        if (d.k === 1) { ctx.fillStyle = 'rgba(160,10,20,0.8)'; ctx.fillRect(-1, 14, 2, 5 + sw * 2); }
      } else if (bk === 'J' || bk === 'K') { // cadenas oxidadas / tentáculos
        ctx.strokeStyle = bk === 'J' ? '#7a4a2a' : '#2a1a40'; ctx.lineWidth = bk === 'J' ? 2 : 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(8 * sw, 30, 0, 50 + d.k * 20); ctx.stroke();
      } else if (bk === 'C') { // tubería que gotea
        ctx.fillStyle = '#3a4234'; ctx.fillRect(-4, 0, 8, 14 + d.k * 6); ctx.strokeRect(-4, 0, 8, 14 + d.k * 6);
        ctx.fillStyle = 'rgba(157,255,58,0.7)'; ctx.fillRect(-1, 16 + d.k * 6 + ((t * 40 + x) % 30), 2, 3);
      } else { // bombilla desnuda / lámpara de casino
        ctx.strokeStyle = '#1a1a22'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 26 + d.k * 10); ctx.stroke(); ctx.translate(0, 26 + d.k * 10);
        const on = bk === 'T' || Math.sin(t * 11 + x) > -0.9, col = bk === 'T' ? '#ffd24a' : bk === 'S' ? '#6ae4ff' : '#ffe0a0';
        ctx.fillStyle = on ? col : '#3a3020'; ctx.beginPath(); ctx.arc(0, 4, 4, 0, 7); ctx.fill(); ctx.stroke();
        if (on) G.glow(ctx, 0, 4, 26, G.rgba(col, 1), 0.5);
      }
      ctx.restore(); continue;
    }
    switch (bk) {
      case 'V': // cajas, bolardos de amarre y bidones
        if (d.k === 0) { ctx.fillStyle = '#5a3a24'; ctx.fillRect(-10, -16, 20, 16); ctx.strokeRect(-10, -16, 20, 16); ctx.beginPath(); ctx.moveTo(-10, -16); ctx.lineTo(10, 0); ctx.stroke(); }
        else if (d.k === 1) { ctx.fillStyle = '#2a2a32'; ctx.fillRect(-6, -12, 12, 12); ctx.strokeRect(-6, -12, 12, 12); ctx.beginPath(); ctx.ellipse(0, -12, 8, 3, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, -8); ctx.quadraticCurveTo(-16, -2, -20, 0); ctx.stroke(); }
        else { ctx.fillStyle = '#7a1a1a'; ctx.fillRect(-7, -18, 14, 18); ctx.strokeRect(-7, -18, 14, 18); ctx.fillStyle = '#ffd24a'; ctx.fillRect(-7, -11, 14, 2); }
        break;
      case 'C': // cráneo de rata y charco tóxico
        if (d.k === 0) { ctx.fillStyle = '#e8e0d0'; ctx.beginPath(); ctx.ellipse(0, -3, 6, 3, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = OUT; ctx.fillRect(1, -4, 2, 2); }
        else { ctx.fillStyle = 'rgba(157,255,58,0.35)'; ctx.beginPath(); ctx.ellipse(0, -1, 14, 3, 0, 0, 7); ctx.fill(); G.glow(ctx, 0, -2, 22, 'rgba(157,255,58,1)', 0.3); }
        break;
      case 'J': // boya, ancla y redes
        if (d.k === 0) { ctx.fillStyle = '#d7263d'; ctx.beginPath(); ctx.arc(0, -8, 8, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#f2f2f2'; ctx.fillRect(-8, -10, 16, 3); }
        else if (d.k === 1) { ctx.strokeStyle = '#4a3a30'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(0, 0); ctx.moveTo(-9, -4); ctx.quadraticCurveTo(0, 4, 9, -4); ctx.moveTo(-6, -18); ctx.lineTo(6, -18); ctx.stroke(); }
        else { ctx.strokeStyle = 'rgba(200,180,150,0.6)'; ctx.lineWidth = 1; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 5, 0); ctx.lineTo(i * 6 + sw * 2, -14); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-12, -i * 3 - 6); ctx.lineTo(12, -i * 3 - 6); ctx.stroke(); } }
        break;
      case 'S': // antenas, aires acondicionados y cristales rotos
        ctx.fillStyle = 'rgba(190,230,255,0.8)'; for (let i = 0; i < 3; i++) { const h = 4 + ((d.k + i) % 3) * 3; ctx.beginPath(); ctx.moveTo(-8 + i * 6, 0); ctx.lineTo(-6 + i * 6, -h); ctx.lineTo(-3 + i * 6, 0); ctx.fill(); }
        if (d.k === 0) { ctx.fillStyle = '#3a3a46'; ctx.fillRect(8, -38, 2, 38); ctx.fillRect(2, -34, 14, 2); ctx.fillRect(4, -26, 10, 2); }
        else if (d.k === 1) { ctx.fillStyle = '#8a8a96'; ctx.fillRect(-12, -16, 22, 16); ctx.strokeRect(-12, -16, 22, 16); ctx.strokeStyle = '#3a3a46'; ctx.beginPath(); ctx.arc(-1, -8, 5, 0, 7); ctx.moveTo(-1 + Math.cos(t * 9) * 5, -8 + Math.sin(t * 9) * 5); ctx.lineTo(-1, -8); ctx.stroke(); }
        break;
      case 'E': // cubos con vísceras y charcos de sangre
        if (d.k === 0) { ctx.fillStyle = '#8a8a96'; ctx.beginPath(); ctx.moveTo(-7, -14); ctx.lineTo(7, -14); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#7a1020'; ctx.fillRect(-6, -15, 12, 2); }
        else { ctx.fillStyle = 'rgba(140,0,10,0.75)'; ctx.beginPath(); ctx.ellipse(0, -1, 12 + d.k * 3, 2.5, 0, 0, 7); ctx.fill(); }
        break;
      case 'T': // pilas de fichas, botellas de champán y dados
        if (d.k < 2) { for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#d7263d' : '#f2e2a8'; ctx.fillRect(-5, -3 - i * 3, 10, 3); } ctx.fillStyle = '#1a3a2a'; ctx.fillRect(7, -16, 5, 16); ctx.fillRect(8.5, -20, 2, 5); ctx.fillStyle = '#ffd24a'; ctx.fillRect(7, -10, 5, 3); }
        else { ctx.fillStyle = '#f2f2f2'; ctx.save(); ctx.rotate(0.3); ctx.fillRect(-5, -10, 10, 10); ctx.strokeRect(-5, -10, 10, 10); ctx.fillStyle = OUT; ctx.fillRect(-1, -6, 2, 2); ctx.restore(); }
        break;
      case 'K': // charcos de tinta viva que burbujean
        ctx.fillStyle = '#100a20'; ctx.beginPath(); ctx.ellipse(0, 0, 12, 5, 0, Math.PI, 0); ctx.fill(); ctx.stroke(); G.glow(ctx, 0, -4, 22, 'rgba(140,80,255,1)', 0.35 + 0.2 * sw);
        if (Math.random() < 0.04) G.FX.add({ x: x, y: y - 4, vx: (Math.random() - 0.5) * 20, vy: -30, life: 0.8, max: 0.8, col: '#b07aff', size: 2, g: -20, drag: 1 });
        break;
    }
    ctx.restore();
  }
};
G.clearRenderCaches = () => { for (const k in tileCache) delete tileCache[k]; for (const k in bgCache) delete bgCache[k]; };
})();

// ---------- capa noir: grano, barras de cine, tiempo bala y racha ----------
let grainC = null;
G.drawNoir = function (ctx, g) {
  const VW = G.VW, VH = G.VH, p = g.player;
  if (!G.lowFx) {
    if (!grainC) { grainC = G.mkCanvas(128, 128); const x = grainC.getContext('2d'), im = x.createImageData(128, 128); for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = Math.random() < 0.5 ? 38 : 0; } x.putImageData(im, 0, 0); }
    const f = Math.floor(g.t * 24), ox = (f * 37) % 128, oy = (f * 61) % 128;
    ctx.globalAlpha = 0.5; for (let y = -oy; y < VH; y += 128) for (let x = -ox; x < VW; x += 128) ctx.drawImage(grainC, x, y, 128, 128); ctx.globalAlpha = 1;
  }
  if (g.slowT > 0) { // tiempo bala: el mundo pierde el color
    ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = Math.min(1, g.slowT * 2) * 0.85; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, VW, VH); ctx.restore();
  }
  const want = (g.boss && g.boss.alive && g.bossShown) || g.slowT > 0 ? 20 : 0;
  g.bars = (g.bars || 0) + (want - (g.bars || 0)) * 0.12;
  if (g.bars > 0.5) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, g.bars); ctx.fillRect(0, VH - g.bars, VW, g.bars); }
  if (p && p.hp <= 1 && !p.dead) { const a = 0.25 + Math.sin(g.t * 6) * 0.12; const gr = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.35, VW / 2, VH / 2, VW * 0.7); gr.addColorStop(0, 'rgba(120,0,20,0)'); gr.addColorStop(1, 'rgba(160,0,30,' + a + ')'); ctx.fillStyle = gr; ctx.fillRect(0, 0, VW, VH); }
  if (g.streak >= 3) {
    const k = Math.min(1, g.streakT / 3.2);
    ctx.textAlign = 'center'; ctx.font = 'italic 700 18px Georgia, serif'; ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText('RACHA ×' + g.streak, VW / 2 + 1, 41);
    ctx.fillStyle = g.streak >= 20 ? '#ffd36b' : '#ff3d6e'; ctx.fillText('RACHA ×' + g.streak, VW / 2, 40);
    ctx.font = '10px sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillText('fichas ×' + g.streakMul().toFixed(2), VW / 2, 53);
    ctx.fillStyle = 'rgba(255,61,110,0.8)'; ctx.fillRect(VW / 2 - 40, 57, 80 * k, 2); ctx.textAlign = 'left';
  }
  if (p && p.charge > 0.15) { const c = Math.min(1, p.charge / (p.chargeNeed || 0.42)), x = (p.x + 8 - g.cam.x) * (G.ZOOM || 1), y = (p.y - 12 - g.cam.y) * (G.ZOOM || 1); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - 14, y, 28, 4); ctx.fillStyle = c >= 1 ? '#ffd36b' : '#ff3d6e'; ctx.fillRect(x - 14, y, 28 * c, 4); }
};
