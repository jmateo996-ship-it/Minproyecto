// ECO DE SAL — portada: escena animada, menú principal y novedades
(function () {
'use strict';
const G = globalThis.G, I = G.Input, g = G.game, FONT = G.FONT, FONT_T = G.FONT_T, TAU = Math.PI * 2;
const calm = () => G.lowFx || (globalThis.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const NEWS = '1.4', NKEY = 'ecodesal_novedades';
const ease = k => 1 - Math.pow(1 - G.clamp(k, 0, 1), 3);

// ---------- escena ----------
let sky = null, skyKey = '';
function drawSky(ctx, W, H, hz) { // cielo, sol y dunas: fijos, se pintan una sola vez
  const key = W + 'x' + H;
  if (skyKey !== key) {
    skyKey = key; sky = document.createElement('canvas'); sky.width = W; sky.height = H; const c = sky.getContext('2d');
    let q = c.createLinearGradient(0, 0, 0, hz); for (const [k, v] of [[0, '#150d2e'], [0.35, '#40204f'], [0.65, '#a8446a'], [0.87, '#f08a5c'], [1, '#ffd08a']]) q.addColorStop(k, v);
    c.fillStyle = q; c.fillRect(0, 0, W, H);
    const sx = W * 0.66, sy = hz - 62; q = c.createRadialGradient(sx, sy, 20, sx, sy, 250); q.addColorStop(0, 'rgba(255,225,160,0.85)'); q.addColorStop(0.35, 'rgba(255,150,110,0.35)'); q.addColorStop(1, 'rgba(255,120,120,0)'); c.fillStyle = q; c.fillRect(0, 0, W, H);
    c.fillStyle = '#ffe6b0'; c.beginPath(); c.arc(sx, sy, 58, 0, TAU); c.fill();
    const dune = (y, a, l, p, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, y - a * (Math.sin(x / l + p) * 0.6 + Math.sin(x / l * 2.3 + p * 2) * 0.4)); c.lineTo(W, H); c.fill(); };
    dune(hz - 12, 14, 90, 1, 'rgba(150,64,100,0.55)'); dune(hz - 3, 8, 60, 4, 'rgba(105,45,88,0.7)');
    q = c.createLinearGradient(0, hz, 0, H); q.addColorStop(0, '#f7b98c'); q.addColorStop(0.3, '#b9708c'); q.addColorStop(1, '#3a2150'); c.fillStyle = q; c.fillRect(0, hz, W, H - hz);
    q = c.createLinearGradient(sx - 70, 0, sx + 70, 0); q.addColorStop(0, 'rgba(255,225,170,0)'); q.addColorStop(0.5, 'rgba(255,225,170,0.5)'); q.addColorStop(1, 'rgba(255,225,170,0)'); c.fillStyle = q; c.fillRect(sx - 70, hz, 140, H - hz);
  }
  ctx.drawImage(sky, 0, 0, W, H);
}
// Kayra: pies en y = 0, camina hacia la derecha. lit (0..1): el eco enciende las ventanas
const TOWERS = Array.from({ length: 17 }, (_, i) => ({ x: -136 + i * 17, h: 20 + (i * 37) % 38, top: i % 4, w: 13 - (i % 3) * 2 }));
function kayra(ctx, t, lit) {
  const bob = Math.sin(t * 2.1) * 1.6, leg = (hx, ph, col) => {
    const a = t * 1.05 + ph, fx = hx + Math.cos(a) * 17, fy = -Math.max(0, Math.sin(a)) * 13, kx = (hx + fx) / 2 + 9, ky = (fy - 72) / 2;
    ctx.strokeStyle = col; ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = 29; ctx.beginPath(); ctx.moveTo(hx, -76 + bob); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy - 13); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(fx + 4, fy - 6, 21, 7, 0, 0, TAU); ctx.fill();
  };
  leg(-88, 2.2, '#2b1639'); leg(92, 5.4, '#2b1639');
  ctx.save(); ctx.translate(0, bob);
  // cola, cuello y cabeza
  const nod = Math.sin(t * 1.05 + 0.6) * 4; ctx.strokeStyle = ctx.fillStyle = '#3a1f4a'; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-150, -92); ctx.quadraticCurveTo(-196, -86, -212, -66 + nod); ctx.quadraticCurveTo(-182, -70, -146, -70); ctx.fill();
  ctx.lineWidth = 33; ctx.beginPath(); ctx.moveTo(142, -88); ctx.quadraticCurveTo(178, -88, 198, -112 + nod); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(184, -132 + nod); ctx.quadraticCurveTo(214, -146 + nod, 240, -122 + nod); ctx.quadraticCurveTo(256, -112 + nod, 246, -102 + nod); ctx.quadraticCurveTo(214, -90 + nod, 186, -98 + nod); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,130,0.75)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(190, -134 + nod); ctx.quadraticCurveTo(216, -144 + nod, 240, -122 + nod); ctx.stroke();
  ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.ellipse(222, -119 + nod, 3.4, 2, 0.3, 0, TAU); ctx.fill(); G.glow(ctx, 222, -119 + nod, 13, 'rgba(255,215,130,1)', 0.7);
  // ciudad
  for (const w of TOWERS) {
    const by = -98 - Math.sqrt(1 - (w.x / 172) ** 2) * 62, y = by - w.h, m = w.x + w.w / 2; ctx.fillStyle = w.top % 2 ? '#2f1840' : '#3b2150'; ctx.fillRect(w.x, y, w.w, w.h + 16);
    ctx.beginPath(); if (w.top === 0) { ctx.moveTo(w.x - 2, y); ctx.lineTo(m, y - 15); ctx.lineTo(w.x + w.w + 2, y); } else if (w.top === 2) ctx.arc(m, y, w.w / 2 + 1, Math.PI, 0); else ctx.rect(w.x - 2, y - 3, w.w + 4, 3); ctx.fill();
    const on = 0.55 + 0.35 * Math.sin(t * 1.7 + w.x) + lit; ctx.fillStyle = 'rgba(255,214,130,' + Math.min(1, on) + ')'; ctx.fillRect(m - 1.5, y + 6, 3, 5); if (w.h > 34) ctx.fillRect(m - 1.5, y + 17, 3, 4);
  }
  if (lit > 0.05) G.glow(ctx, 0, -178, 150, 'rgba(255,215,130,1)', lit * 0.4);
  // caparazón con placas y borde de luz
  ctx.fillStyle = '#4a2757'; ctx.beginPath(); ctx.moveTo(-172, -86); ctx.bezierCurveTo(-150, -184, 150, -184, 172, -86); ctx.quadraticCurveTo(0, -58, -172, -86); ctx.fill();
  ctx.fillStyle = '#331b42'; ctx.beginPath(); ctx.moveTo(-172, -86); ctx.quadraticCurveTo(0, -100, 172, -86); ctx.quadraticCurveTo(120, -58, 0, -56); ctx.quadraticCurveTo(-120, -58, -172, -86); ctx.fill();
  ctx.strokeStyle = 'rgba(25,10,36,0.45)'; ctx.lineWidth = 2; for (const x of [-110, -56, 0, 56, 110]) { ctx.beginPath(); ctx.moveTo(x * 0.62, -157 + Math.abs(x) * 0.16); ctx.quadraticCurveTo(x, -128, x * 1.12, -91); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(-148, -118); ctx.quadraticCurveTo(0, -148, 148, -118); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,190,130,0.6)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(40, -158); ctx.bezierCurveTo(110, -152, 156, -128, 171, -88); ctx.stroke();
  ctx.restore();
  leg(-118, 5.4, '#3f2150'); leg(116, 2.2, '#3f2150');
}
// Iru en primer plano; la tela ondea con el viento
let hero = null;
function drawHero(ctx, x, y, s, t) {
  if (!hero) hero = new G.Player({ maxHp: 5 });
  const p = hero; Object.assign(p, { face: -1, x: -8, y: -40, vx: 0, vy: 0, onGround: true, anim: t, atkT: 0, land: 0 });
  p.scarf.forEach((q, i) => { q.x = 2 + i * 7; q.y = -30 + i * 0.6 + Math.sin(t * 3.4 - i * 0.8) * i * 1.1; });
  p.cape.forEach((q, i) => { q.x = 3 + i * 5.5; q.y = -30 + i * 6 + Math.sin(t * 2.6 - i * 0.7) * i * 0.9; });
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); G.drawIru(ctx, p); ctx.restore();
}
const mod = (a, n) => ((a % n) + n) % n;
G.drawTitleScene = function (ctx, t, hatched) {
  const W = G.VW, H = G.VH, hz = Math.round(H * 0.73), low = calm(), k = G.clamp(W / 780, 0.66, 1);
  drawSky(ctx, W, H, hz);
  for (let i = 0; i < 26; i++) { ctx.fillStyle = 'rgba(255,240,220,' + (0.25 + 0.55 * Math.abs(Math.sin(t * 0.8 + i * 1.7))) * (1 - i / 34) + ')'; ctx.fillRect((i * 131) % W, (i * 47) % (H * 0.4), i % 5 ? 1.2 : 2, i % 5 ? 1.2 : 2); }
  // nubes finas
  ctx.fillStyle = 'rgba(255,190,150,0.13)'; for (let i = 0; i < 5; i++) { const cx = mod(i * 210 - t * (3 + i), W + 260) - 130; ctx.beginPath(); ctx.ellipse(cx, 70 + i * 27, 95 + i * 12, 4 + i, 0, 0, TAU); ctx.fill(); }
  const kx = W * 0.64 + Math.sin(t * 0.13) * 8, s = 0.86 * k, period = 5, e = mod(t, period) / period, hx = W - 62 * k, hy = H - 34;
  const lit = Math.max(0, 1 - Math.abs(e - 0.3) * 5);
  // reflejo en la sal
  if (!low) { ctx.save(); ctx.globalAlpha = 0.2; ctx.translate(kx, hz + 12); ctx.scale(s, -s * 0.42); kayra(ctx, t, 0); ctx.restore(); }
  ctx.save(); ctx.translate(kx, hz + 9); ctx.scale(s, s); ctx.fillStyle = 'rgba(40,16,54,0.4)'; ctx.beginPath(); ctx.ellipse(0, 0, 190, 9, 0, 0, TAU); ctx.fill(); kayra(ctx, t, lit * 0.8); ctx.restore();
  if (hatched) { ctx.fillStyle = '#5a3068'; ctx.strokeStyle = 'rgba(255,190,130,0.8)'; ctx.lineWidth = 1.5; const bx = kx - 215 * k, by = hz + 14; ctx.beginPath(); ctx.ellipse(bx, by, 40 * k, 24 * k, 0, Math.PI, 0); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(bx + 46 * k, by - 8 + Math.sin(t * 2) * 1.5, 11 * k, 8 * k, 0, 0, TAU); ctx.fill(); }
  // el suelo pasa: estrías de sal con perspectiva
  for (let i = 0; i < 16; i++) { const d = (i % 8) / 8, y = hz + 7 + d * d * (H - hz), w = 26 + d * 90, x = mod(i * 137 - t * (10 + d * 46), W + 200) - 100; ctx.fillStyle = 'rgba(255,232,214,' + (0.16 + d * 0.16) + ')'; ctx.fillRect(x, y, w, 1 + d * 1.6); }
  // eco: ondas que nacen del bastón y encienden la ciudad
  for (let i = 0; i < (low ? 1 : 3); i++) { const q = e * 1.5 - i * 0.09; if (q <= 0 || q >= 1) continue; ctx.strokeStyle = 'rgba(150,255,240,' + (1 - q) * (0.6 - i * 0.15) + ')'; ctx.lineWidth = 2.4 - i * 0.6; ctx.beginPath(); ctx.arc(hx - 24 * k, hy - 86 * k, 8 + ease(q) * 330 * k, 0, TAU); ctx.stroke(); }
  // saliente de roca e Iru
  ctx.fillStyle = '#1c0f2a'; ctx.beginPath(); ctx.moveTo(W, H); ctx.lineTo(W - 172 * k, H); ctx.quadraticCurveTo(W - 142 * k, hy + 7, W - 104 * k, hy + 3); ctx.lineTo(W, hy - 3); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,160,0.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(W - 160 * k, H - 8); ctx.quadraticCurveTo(W - 142 * k, hy + 7, W - 104 * k, hy + 3); ctx.lineTo(W, hy - 3); ctx.stroke();
  G.glow(ctx, hx - 10, hy - 45 * k, 90 * k, 'rgba(255,190,120,1)', 0.3); drawHero(ctx, hx, hy, 2.15 * k, t);
  // sal en el aire
  for (let i = 0; i < (low ? 10 : 34); i++) { const x = mod(i * 97 - t * (16 + (i % 5) * 9), W + 20) - 10, y = mod(i * 53 + Math.sin(t * 0.7 + i) * 14 + t * 5, H); ctx.fillStyle = i % 3 ? 'rgba(255,255,255,0.4)' : 'rgba(255,214,130,0.75)'; const r = i % 4 ? 1.3 : 2; ctx.fillRect(x, y, r, r); }
};

// ---------- logotipo ----------
function drawLogo(ctx, x, w, t, k) {
  ctx.save(); ctx.textAlign = 'left'; ctx.globalAlpha = k; const y = 58 + (1 - k) * -10; let fs = 48; ctx.font = 'bold ' + fs + 'px ' + FONT_T; while (fs > 26 && ctx.measureText('ECO DE SAL').width > w) ctx.font = 'bold ' + --fs + 'px ' + FONT_T;
  const tw = ctx.measureText('ECO DE SAL').width; ctx.fillStyle = 'rgba(10,4,18,0.65)'; ctx.fillText('ECO DE SAL', x + 2, y + 3);
  const gr = ctx.createLinearGradient(x, y - fs, x, y + 4); gr.addColorStop(0, '#fff8dc'); gr.addColorStop(0.55, '#ffd27a'); gr.addColorStop(1, '#f08a4c'); ctx.fillStyle = gr; ctx.fillText('ECO DE SAL', x, y);
  const sh = mod(t, 6) / 1.1; if (sh < 1 && !calm()) { const c = x - 60 + sh * (tw + 120), q = ctx.createLinearGradient(c - 34, 0, c + 34, 14); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.5, 'rgba(255,255,255,0.95)'); q.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = q; ctx.fillText('ECO DE SAL', x, y); }
  const ln = ctx.createLinearGradient(x, 0, x + w, 0); ln.addColorStop(0, '#ffd36b'); ln.addColorStop(1, 'rgba(255,211,107,0)'); ctx.fillStyle = ln; ctx.fillRect(x, y + 11, w * k, 1.5);
  ctx.fillStyle = '#e9d9ee'; ctx.font = G.italic() + '11px ' + FONT_T; G.wrap(ctx, '«Durante mil años os he llevado. Nadie me preguntó adónde.»', w).slice(0, 2).forEach((l, i) => ctx.fillText(l, x, y + 28 + i * 14));
  ctx.restore();
}

// ---------- iconos (24 × 24 centrados en 0,0) ----------
const line = (c, ...p) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
const ICON = {
  play(c) { c.beginPath(); c.moveTo(-5, -8); c.lineTo(9, 0); c.lineTo(-5, 8); c.closePath(); c.fill(); c.stroke(); },
  nueva(c) { line(c, [0, -7], [0, 7]); line(c, [-7, 0], [7, 0]); },
  reto(c) { line(c, [-7, 7], [6, -6]); line(c, [7, 7], [-6, -6]); line(c, [-7, 2], [-2, 7]); line(c, [7, 2], [2, 7]); },
  guia(c) { c.beginPath(); c.moveTo(0, -5); c.quadraticCurveTo(-4, -8, -9, -6); c.lineTo(-9, 6); c.quadraticCurveTo(-4, 4, 0, 7); c.quadraticCurveTo(4, 4, 9, 6); c.lineTo(9, -6); c.quadraticCurveTo(4, -8, 0, -5); c.lineTo(0, 7); c.stroke(); },
  nuevo(c) { c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 3 : 9, a = i * Math.PI / 4 - Math.PI / 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.stroke(); },
  ajustes(c) { [-5, 0, 5].forEach((y, i) => { line(c, [-8, y], [8, y]); c.beginPath(); c.arc([3, -4, 5][i], y, 2.4, 0, TAU); c.fill(); }); },
  credito(c) { c.beginPath(); c.moveTo(0, 7); c.bezierCurveTo(-13, -2, -6, -11, 0, -4); c.bezierCurveTo(6, -11, 13, -2, 0, 7); c.stroke(); },
  auto(c) { c.beginPath(); c.arc(0, 0, 7, 0, TAU); c.stroke(); line(c, [0, -4], [0, 0], [3, 2]); }
};
const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };

// ---------- menú: un botón principal y accesos con icono en dos columnas ----------
let shown = false; // la entrada larga solo se ve al abrir el juego
G.TitleMenu = class extends G.Menu {
  constructor(items) { super('', items, {}); this.t0 = g.t; this.slow = shown ? 0.35 : 1; shown = true; this.hot = items.map(() => 0); }
  place() {
    const w = G.clamp(Math.round(G.VW * 0.47), 276, 312), x = G.VW < 560 ? 18 : 26, y = 114, big = 50, gap = 7, rows = Math.ceil((this.items.length - 1) / 2), h = Math.min(42, (G.VH - 26 - y - big - gap) / rows - gap), cw = (w - gap) / 2;
    return { x, w, at: this.items.map((_, i) => i ? { x: x + ((i - 1) % 2) * (cw + gap), y: y + big + gap + ((i - 1) >> 1) * (h + gap), w: cw, h, i } : { x, y, w, h: big, i }) };
  }
  update() {
    const n = this.items.length, go = k => { if (k !== this.sel && k >= 0 && k < n) { this.sel = k; G.Audio.sfx('ui'); } }, s = this.sel;
    if (I.pressed('down')) return go(s === 0 ? 1 : Math.min(n - 1, s + 2)); if (I.pressed('up')) return go(s < 3 ? 0 : s - 2);
    if (I.pressed('right')) return go(s && s % 2 ? s + 1 : s); if (I.pressed('left')) return go(s && s % 2 === 0 ? s - 1 : s);
    this.rects = this.place().at; super.update(); // tocar funciona desde el primer instante, aunque aún estén entrando
  }
  draw(ctx) {
    const t = g.t, el = t - this.t0, P = this.place(), still = calm(), inn = i => still ? 1 : ease((el - i * 0.05 * this.slow) / (0.55 * this.slow)); this.rects = P.at; this.tight = [];
    let q = ctx.createLinearGradient(0, 0, P.x + P.w + 130, 0); q.addColorStop(0, 'rgba(14,7,26,0.86)'); q.addColorStop(0.55, 'rgba(14,7,26,0.6)'); q.addColorStop(1, 'rgba(14,7,26,0)'); ctx.fillStyle = q; ctx.fillRect(0, 0, G.VW, G.VH);
    drawLogo(ctx, P.x, P.w, t, inn(0));
    const fit = (s, max, size, bold) => { let f = size; const set = () => { ctx.font = bold + f + 'px ' + FONT; }; set(); while (f > 9 && ctx.measureText(s).width > max) { f -= 0.5; set(); } if (ctx.measureText(s).width > max + 0.5) this.tight.push(s); };
    P.at.forEach((r, i) => {
      const it = this.items[i], on = i === this.sel, k = inn(i + 1), h = this.hot[i] += ((on ? 1 : 0) - this.hot[i]) * 0.25, big = i === 0;
      ctx.save(); ctx.globalAlpha = k; ctx.translate((1 - k) * -46, 0); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      if (big) { // principal: dorado, respira y se ilumina
        G.glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.62, 'rgba(255,180,90,1)', 0.16 + 0.07 * Math.sin(t * 2.4));
        q = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h); q.addColorStop(0, '#ffe39a'); q.addColorStop(1, '#ff9d5c'); ctx.fillStyle = q; box(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.35 + h * 0.6) + ')'; ctx.lineWidth = 1 + h; ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(' + (h > 0.5 ? '74,44,92' : '38,22,56') + ',0.82)'; box(ctx, r.x, r.y, r.w, r.h, 11); ctx.fill(); ctx.strokeStyle = 'rgba(255,211,107,' + (0.2 + h * 0.75) + ')'; ctx.lineWidth = 1 + h * 0.5; ctx.stroke();
      }
      const ink = big ? '#2a1228' : on ? '#fff3cf' : '#eadff2', cy = r.y + r.h / 2, ix = r.x + (big ? 28 : 21), tx = r.x + (big ? 54 : 40), max = r.x + r.w - tx - (it.badge ? 16 : 8);
      ctx.save(); ctx.translate(ix, cy); if (!big) ctx.scale(0.88, 0.88); ctx.fillStyle = ctx.strokeStyle = big ? ink : '#ffd36b'; ctx.lineWidth = 2; ctx.lineCap = ctx.lineJoin = 'round'; ICON[it.icon](ctx); ctx.restore();
      ctx.fillStyle = ink; fit(it.label, max, big ? 17 : 12.5, big ? 'bold ' : '600 '); ctx.fillText(it.label, tx, big ? cy - (it.bar ? 11 : 7) : cy + 0.5);
      if (big && it.sub) { ctx.fillStyle = 'rgba(42,18,40,0.8)'; fit(it.sub, max, 11, ''); ctx.fillText(it.sub, tx, cy + (it.bar ? 5 : 10)); }
      if (big && it.bar) { ctx.fillStyle = 'rgba(42,18,40,0.25)'; box(ctx, tx, cy + 15, max, 3, 1.5); ctx.fill(); ctx.fillStyle = '#5a2148'; box(ctx, tx, cy + 15, Math.max(3, max * it.bar), 3, 1.5); ctx.fill(); }
      if (it.badge) { const a = 0.6 + 0.4 * Math.sin(t * 4); ctx.fillStyle = '#7dffe6'; ctx.beginPath(); ctx.arc(r.x + r.w - 12, cy, 3.6, 0, TAU); ctx.fill(); G.glow(ctx, r.x + r.w - 12, cy, 12, 'rgba(125,255,230,1)', a * 0.7); }
      ctx.restore();
    });
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.font = '9px ' + FONT; ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillText('v1.4 · Un juego original', P.x, G.VH - 9);
  }
};

// ---------- contenido ----------
// cuánto se lleva descubierto: salas, guardianes y ecos
G.progress = s => { const L = G.world.list, B = L.filter(r => r.o.boss || r.o.mini), n = (a, f) => a.filter(f).length / a.length; return Math.min(1, n(L, r => s.visited[r.id]) * 0.4 + n(B, r => s.flags['b:' + r.id] || (r.id === 'K2' && s.cleared)) * 0.4 + Math.min(20, Object.keys(s.echoes).length) / 20 * 0.2); };
const seen = () => { try { return localStorage.getItem(NKEY) === NEWS; } catch (e) { return true; } };
g.titleMenu = function (save) {
  const back = () => this.toTitle(), items = [], fresh = () => { this.menu = null; this.newGame(); };
  if (save) {
    const s = Object.assign(G.newSave(), save), p = G.progress(s), r = G.world.rooms[s.bell] || G.world.rooms.V1;
    items.push({ label: 'Continuar', icon: 'play', sub: r.name + ' · Progreso ' + Math.round(p * 100) + '%', bar: Math.max(0.01, p), action: () => { this.menu = null; this.continueGame(); } });
    items.push({ label: 'Desafíos', icon: 'reto', action: () => { this.menu = null; this.continueGame(); this.trialsMenu(); } });
    items.push({ label: 'Nueva partida', icon: 'nueva', action: () => { this.menu = new G.Menu('¿Borrar la partida guardada?', [{ label: 'Sí, empezar de nuevo', action: fresh }, { label: 'No', action: back }], { noBg: true, back }); this.menu.sel = 1; } });
  } else items.push({ label: 'Nueva partida', icon: 'play', sub: 'Empieza la aventura', action: fresh });
  items.push({ label: 'Cómo se juega', icon: 'guia', action: () => this.controlsHelp(back) });
  items.push({ label: 'Novedades', icon: 'nuevo', badge: !seen(), action: () => this.newsMenu(back) });
  items.push({ label: 'Opciones', icon: 'ajustes', action: () => this.optionsMenu(back) });
  items.push({ label: 'Créditos', icon: 'credito', action: () => { this.menu = null; this.state = 'credits'; this.creditsT = 0; } });
  if (G.Auto) items.push({ label: 'Modo prueba (juega solo)', icon: 'auto', action: () => { this.menu = null; G.Auto.start(); } });
  return new G.TitleMenu(items);
};
g.newsMenu = function (back, sel) {
  try { localStorage.setItem(NKEY, NEWS); } catch (e) { }
  const guide = k => () => { this.menu = new G.Guide(k, { back: () => this.newsMenu(back, k === 'parar' ? 1 : 0) }); };
  this.menu = new G.Menu('Novedades', [
    { label: 'Escudo', right: 'Ver  ›', sub: 'Mantén PARAR para cubrirte de los golpes de frente.', action: guide('escudo') },
    { label: 'Contragolpe', right: 'Ver  ›', sub: 'Tras una parada perfecta, tu golpe hace el triple de daño.', action: guide('parar') },
    { label: 'Badajos del bastón', right: '', sub: 'Tres formas nuevas de golpear: cámbialas en las campanas.' },
    { label: 'Enemigos de élite', right: '', sub: 'Brillan en dorado, aguantan más y dan un gran premio.' },
    { label: 'Desafíos', right: '', sub: 'Oleadas y jefes a contrarreloj, con tus mejores tiempos.' }
  ], { back, w: 440, ih: 44 });
  this.menu.sel = sel || 0; this.state = 'menu';
};
})();
