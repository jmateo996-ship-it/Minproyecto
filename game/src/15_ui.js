// ECO DE SAL — interfaz: HUD, táctil, diálogos, menús, mapa
(function () {
'use strict';
const G = globalThis.G, I = G.Input;
const FONT_T = 'Georgia, "Times New Roman", serif', FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
G.FONT = FONT; G.FONT_T = FONT_T;

G.wrap = function (ctx, text, maxW) {
  const lines = []; let line = '';
  for (const w of G.breaks(G.T(text))) { if (line && w !== ' ' && ctx.measureText(line + w).width > maxW) { lines.push(line.trimEnd()); line = w; } else if (line || w !== ' ') line += w; }
  if (line.trim()) lines.push(line.trimEnd()); return lines;
};
const rbox = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); };
function panel(ctx, x, y, w, h, a) {
  const gr = ctx.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(44,25,62,' + (a || 0.82) + ')'); gr.addColorStop(1, 'rgba(16,9,28,' + (a || 0.82) + ')');
  ctx.fillStyle = gr; ctx.strokeStyle = 'rgba(255,211,107,0.45)'; ctx.lineWidth = 1.2; rbox(ctx, x, y, w, h, Math.min(14, h / 3)); ctx.fill(); ctx.stroke();
}
G.panel = panel;
// botón ✕ igual en todas las ventanas; devuelve su zona táctil (mayor que el dibujo)
G.closeButton = function (ctx, cx, cy) {
  ctx.save(); ctx.fillStyle = 'rgba(255,211,107,0.16)'; ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, 14, 0, 7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#fff7d8'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx - 5, cy - 5); ctx.lineTo(cx + 5, cy + 5); ctx.moveTo(cx + 5, cy - 5); ctx.lineTo(cx - 5, cy + 5); ctx.stroke(); ctx.restore();
  return { x: cx - 26, y: cy - 22, w: 52, h: 42, back: 1 };
};

// ---------- táctil ----------
const Touch = G.Touch = {
  enabled: false, ids: {}, stick: null, buttons: [], taps: [],
  scale() { const o = G.game && G.game.opts; return (o && o.ctrl) || 0.7; },
  layout() {
    const W = G.VW, H = G.VH, s = G.game && G.game.save, k = this.scale();
    const b = [
      { a: 'attack', x: W - 52, y: H - 58, r: 31, label: 'GOLPE' },
      { a: 'echo', x: W - 122, y: H - 40, r: 28, label: 'ECO' },
      { a: 'dash', x: W - 118, y: H - 108, r: 24, label: 'DASH', need: 'dash' },
      { a: 'use', x: W - 50, y: H - 128, r: 24, label: '', ctx: 1 },
      { a: 'parry', x: W - 186, y: H - 34, r: 22, label: 'PARAR' },
      { a: 'heal', x: W - 240, y: H - 34, r: 22, label: 'CURAR' },
      { a: 'hook', x: W - 50, y: H - 190, r: 22, label: 'GANCHO', need: 'hook' },
      { a: 'pause', x: W - 24, y: 22, r: 16, label: 'II', top: 1 },
      { a: 'map', x: W - 64, y: 22, r: 16, label: 'MAPA', top: 1 }
    ];
    // botones anclados a su esquina y escalados: ocupan menos pantalla
    for (const q of b) { if (q.top) { q.x = W - (W - q.x) * Math.max(k, 0.85); q.r *= Math.max(k, 0.85); q.y *= Math.max(k, 0.85); continue; } q.x = W - (W - q.x) * k - 6 * (1 - k); q.y = H - (H - q.y) * k - 6 * (1 - k); q.r *= k; }
    this.stickR = 50 * k; this.knobR = 18 * k; this.idle = { x: 18 + 62 * k, y: H - 18 - 62 * k, r: 46 * k };
    this.buttons = b.filter(x => !x.need || (s && s.ab[x.need]));
  },
  nearest(p, pad) { let best = null, bd = 1e9; for (const b of this.active()) { const d = G.dist(p.x, p.y, b.x, b.y) - b.r; if (d < pad && d < bd) { bd = d; best = b; } } return best; },
  active() { const it = G.game && G.game.interact; return this.buttons.filter(b => !b.ctx || it); },
  init(canvas) {
    const pos = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * G.VW, y: (e.clientY - r.top) / r.height * G.VH }; };
    const start = e => {
      e.preventDefault(); G.Audio.init(); this.enabled = true; I.lastDevice = 'touch';
      for (const t of e.changedTouches) {
        const p = pos(t), m = G.game.state === 'menu' && G.game.menu;
        // en listas largas el toque cuenta al levantar el dedo, para poder deslizar sin elegir nada
        if (m && m.maxScroll > 0) { this.ids[t.identifier] = { kind: 'list', m, p, s: m.scroll, moved: false }; continue; }
        this.taps.push(p);
        if (G.game.state === 'map') G.MapView.down(t.identifier, p);
        if (G.game.state !== 'play') { this.ids[t.identifier] = { kind: 'menu' }; continue; }
        const btn = this.nearest(p, 8);
        if (btn) { this.ids[t.identifier] = { kind: 'btn', a: btn.a }; }
        else if (p.x < G.VW * 0.45) { this.ids[t.identifier] = { kind: 'stick' }; this.stick = { ox: p.x, oy: p.y, x: p.x, y: p.y, id: t.identifier }; this.lowY = p.y; }
        else this.ids[t.identifier] = { kind: 'none' };
      }
      this.sync();
    };
    const move = e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        const d = this.ids[t.identifier]; if (!d) continue; const p = pos(t);
        if (d.kind === 'list') { if (Math.abs(p.y - d.p.y) > 8) d.moved = true; if (d.moved) d.m.scrollTo(d.s + (d.p.y - p.y) / d.m.rowH); continue; }
        if (d.kind === 'menu' && G.game.state === 'map') G.MapView.move(t.identifier, p);
        if (d.kind === 'stick' && this.stick) { this.stick.x = p.x; this.stick.y = p.y; const dx = p.x - this.stick.ox, dy = p.y - this.stick.oy, L = Math.hypot(dx, dy), R = this.stickR; if (L > R) { this.stick.ox = p.x - dx / L * R; this.stick.oy = p.y - dy / L * R; } }
        else if (d.kind === 'btn') { // deslizar entre botones
          const btn = this.nearest(p, 4);
          if (btn && btn.a !== d.a && !btn.top) d.a = btn.a;
        }
      }
      this.sync();
    };
    const end = e => {
      e.preventDefault();
      for (const t of e.changedTouches) { const d = this.ids[t.identifier]; if (d && d.kind === 'list' && !d.moved && e.type !== 'touchcancel' && G.game.menu === d.m) this.taps.push(d.p); if (d && d.kind === 'stick') { this.stick = null; this.stickJump = false; } if (d && d.kind === 'menu') G.MapView.up(t.identifier, pos(t), e.type === 'touchcancel'); delete this.ids[t.identifier]; }
      this.sync();
    };
    canvas.addEventListener('touchstart', start, { passive: false });
    canvas.addEventListener('touchmove', move, { passive: false });
    canvas.addEventListener('touchend', end, { passive: false });
    canvas.addEventListener('touchcancel', end, { passive: false });
    canvas.addEventListener('mousedown', e => { G.Audio.init(); this.taps.push(pos(e)); if (G.game.state === 'map') G.MapView.down('raton', pos(e)); });
    window.addEventListener('mousemove', e => { if (G.game.state === 'map') G.MapView.move('raton', pos(e)); });
    window.addEventListener('mouseup', e => G.MapView.up('raton', pos(e)));
    canvas.addEventListener('wheel', e => { const m = G.game.state === 'menu' && G.game.menu; if (m && m.maxScroll > 0) { e.preventDefault(); m.scrollTo(m.scroll + Math.sign(e.deltaY)); } if (G.game.state === 'map') { e.preventDefault(); G.MapView.zoomAt(G.MapView.z * Math.exp(-e.deltaY * 0.002), pos(e)); } }, { passive: false });
  },
  sync() {
    const T = {};
    for (const k in this.ids) { const d = this.ids[k]; if (d.kind === 'btn') T[d.a] = true; }
    if (this.stick) {
      const k = this.stickR / 50, dx = (this.stick.x - this.stick.ox) / k, dy = (this.stick.y - this.stick.oy) / k;
      if (dx < -14) T.left = true; if (dx > 14) T.right = true;
      if (dy < -26 && Math.abs(dy) > Math.abs(dx) * 0.8) T.up = true; if (dy > 22 && Math.abs(dy) > Math.abs(dx) * 0.7) T.down = true;
      this.stickToJump(dx, dy);
      if (this.stickJump) T.jump = true;
    } else this.stickJump = false;
    I.touch = T;
  },
  // Salto en el joystick: empujar hacia arriba (también en diagonal). Para el doble salto basta con
  // bajar un poco y volver a subir: se mide el recorrido del dedo (y real), no su distancia al centro.
  stickToJump(dx, dy) {
    const y = this.stick.y, DOWN = 9, UP = 8; // px lógicos; por debajo es temblor del pulgar
    if (this.stickJump) {
      this.peakY = Math.min(this.peakY, y);
      if (dy > -12 || y - this.peakY >= DOWN) { this.stickJump = false; this.lowY = y; }
      return;
    }
    this.lowY = Math.max(this.lowY, y);
    const again = dy < -12 && this.lowY - y >= UP;
    if ((dy < -24 || again) && -dy > Math.abs(dx) * 0.55 && this.lowY - y >= UP) { this.stickJump = true; this.peakY = y; I.tapped.jump = true; }
  },
  takeTap() { return this.taps.shift(); },
  draw(ctx) {
    if (!this.enabled || G.game.state !== 'play' || (G.game.auto && !G.Auto.manual)) return;
    const p = G.game.player;
    ctx.save(); ctx.font = 'bold 8px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const b of this.active()) {
      const on = I.down(b.a);
      let dim = false;
      if (b.a === 'heal' && p && p.res < 33) dim = true;
      ctx.globalAlpha = dim ? 0.18 : (on ? 0.6 : 0.32);
      ctx.fillStyle = on ? '#ffd36b' : '#000'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.globalAlpha = dim ? 0.25 : 0.6; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.globalAlpha = dim ? 0.3 : 0.85; const lb = b.ctx ? (G.game.interact.label || 'USAR').toUpperCase() : b.label; let fs = 8; ctx.font = 'bold ' + fs + 'px ' + FONT; while (fs > 5.5 && ctx.measureText(lb).width > b.r * 1.8) { fs -= 0.5; ctx.font = 'bold ' + fs + 'px ' + FONT; } ctx.fillText(lb, b.x, b.y);
    }
    if (this.stick) {
      ctx.globalAlpha = 0.25; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(this.stick.ox, this.stick.oy, this.stickR, 0, 7); ctx.fill();
      ctx.globalAlpha = 0.5; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(this.stick.x, this.stick.y, this.knobR, 0, 7); ctx.fill();
    } else { ctx.globalAlpha = 0.14; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; const id = this.idle; ctx.beginPath(); ctx.arc(id.x, id.y, id.r, 0, 7); ctx.stroke(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#fff'; ctx.font = 'bold 7px ' + FONT; ctx.fillText('▲ SALTO', id.x, id.y - id.r - 8); }
    ctx.restore();
  }
};

// ---------- menú genérico ----------
G.Menu = class {
  constructor(title, items, opts) { this.title = title; this.items = items; this.sel = 0; this.opts = opts || {}; this.rects = []; this.scroll = 0; this.maxScroll = 0; this.rowH = 26; this.follow = true; this.sel = items.findIndex(i => !i.disabled); } // sel = -1: nada que elegir (p. ej. sin ecos todavía)
  scrollTo(s) { this.scroll = G.clamp(Math.round(s), 0, this.maxScroll); this.follow = false; }
  update() {
    const n = this.items.length; if (!n) return;
    const mv = d => { if (this.sel < 0) { this.scrollTo(this.scroll + d); return; } this.follow = true; let k = this.sel; for (let i = 0; i < n; i++) { k = (k + d + n) % n; if (!this.items[k].disabled) break; } this.sel = k; G.Audio.sfx('ui'); };
    if (I.pressed('down')) mv(1); if (I.pressed('up')) mv(-1);
    const it = this.items[this.sel];
    if (it && it.adjust) { if (I.pressed('left')) it.adjust(-1); if (I.pressed('right')) it.adjust(1); }
    if ((I.pressed('ok') || I.pressed('jump') || I.pressed('attack')) && it && !it.disabled) { G.Audio.sfx('ui'); it.action && it.action(); return; }
    if ((I.pressed('back') || I.pressed('pause')) && this.opts.back) { this.opts.back(); return; }
    let tap; while ((tap = Touch.takeTap())) {
      const r = this.rects.find(r => tap.x >= r.x && tap.x <= r.x + r.w && tap.y >= r.y && tap.y <= r.y + r.h);
      if (r && r.back) { this.opts.back && this.opts.back(); return; }
      if (r && !this.items[r.i].disabled) {
        const item = this.items[r.i];
        if (item.adjust) { item.adjust(tap.x > r.x + r.w / 2 ? 1 : -1); this.sel = r.i; }
        else { this.sel = r.i; G.Audio.sfx('ui'); item.action && item.action(); }
        return;
      }
    }
  }
  draw(ctx) {
    const W = G.VW, H = G.VH, w = this.opts.w || 300, ih = this.opts.ih || 26;
    const vis = Math.min(this.items.length, Math.floor((H - 110) / ih));
    this.maxScroll = Math.max(0, this.items.length - vis); this.rowH = ih;
    if (this.follow && this.sel >= 0) this.scroll = G.clamp(this.scroll, this.sel - vis + 1, this.sel);
    this.scroll = G.clamp(this.scroll, 0, this.maxScroll);
    const h = (this.title ? 60 : 34) + vis * ih + (this.opts.footer ? 16 : 0), x = (W - w) / 2, y = Math.max(10, (H - h) / 2);
    if (!this.opts.noBg) { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, W, H); }
    panel(ctx, x, y, w, h, 0.9);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffd36b'; let ts = 16; ctx.font = 'bold 16px ' + FONT_T; while (this.opts.back && ts > 10 && ctx.measureText(this.title).width > w - 96) { ts -= 0.5; ctx.font = 'bold ' + ts + 'px ' + FONT_T; }
    ctx.fillText(this.title, W / 2, y + 26);
    const top = this.title ? 44 : 18;
    this.rects = [];
    ctx.font = '13px ' + FONT;
    for (let k = 0; k < vis; k++) {
      const i = k + this.scroll, it = this.items[i], iy = y + top + k * ih;
      this.rects.push({ x: x + 10, y: iy, w: w - 20, h: ih - 3, i });
      if (i === this.sel) { ctx.fillStyle = 'rgba(255,211,107,0.17)'; rbox(ctx, x + 10, iy, w - 20, ih - 3, 8); ctx.fill(); ctx.fillStyle = '#ffd36b'; rbox(ctx, x + 10, iy + 5, 3, ih - 13, 1.5); ctx.fill(); }
      ctx.fillStyle = it.disabled ? '#6a6070' : (i === this.sel ? '#fff7d8' : '#d8cfe0');
      ctx.textAlign = it.right !== undefined ? 'left' : 'center';
      const label = (typeof it.label === 'function' ? it.label() : it.label);
      const ty = it.sub ? iy + ih / 2 - 5 : iy + ih / 2 + 1; // con explicación debajo, el nombre sube
      ctx.fillText(label, it.right !== undefined ? x + 22 : W / 2, ty);
      if (it.toggle) { // interruptor
        const on = it.toggle(), sx = x + w - 56, sy = iy + ih / 2 - 11; ctx.fillStyle = on ? '#ffc65a' : 'rgba(255,255,255,0.18)'; rbox(ctx, sx, sy, 34, 18, 9); ctx.fill(); ctx.fillStyle = on ? '#2a1228' : '#eadff2'; ctx.beginPath(); ctx.arc(sx + (on ? 25 : 9), sy + 9, 6.5, 0, 7); ctx.fill();
      } else if (it.bar) { // nivel con − y +
        const bw = 104, sx = x + w - 40 - bw, sy = iy + ih / 2 - 5, v = it.bar(); ctx.textAlign = 'center'; ctx.fillText('◀', sx - 14, ty); ctx.fillText('▶', sx + bw + 14, ty);
        ctx.fillStyle = 'rgba(255,255,255,0.18)'; rbox(ctx, sx, sy, bw, 6, 3); ctx.fill(); if (v > 0) { ctx.fillStyle = '#ffc65a'; rbox(ctx, sx, sy, bw * v, 6, 3); ctx.fill(); } ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(sx + bw * v, sy + 3, 6, 0, 7); ctx.fill();
      } else if (it.right !== undefined) { ctx.textAlign = 'right'; ctx.fillText(typeof it.right === 'function' ? it.right() : it.right, x + w - 22, ty); }
      if (it.sub) { ctx.textAlign = 'left'; ctx.fillStyle = '#b9a8cf'; ctx.font = '11px ' + FONT; ctx.fillText(it.sub, x + 22, iy + ih / 2 + 11); this.subW = Math.max(this.subW || 0, ctx.measureText(it.sub).width); ctx.font = '13px ' + FONT; }
    }
    if (this.opts.footer) { ctx.textAlign = 'center'; ctx.fillStyle = '#a99cb8'; const ft = typeof this.opts.footer === 'function' ? this.opts.footer() : this.opts.footer; let fs = 10; ctx.font = '10px ' + FONT; while (fs > 7 && ctx.measureText(ft).width > w - 20) { fs -= 0.5; ctx.font = fs + 'px ' + FONT; }
      this.footW = ctx.measureText(ft).width; this.footSize = fs; ctx.fillText(ft, W / 2, y + h - 12); }
    if (this.opts.back) { this.rects.unshift(G.closeButton(ctx, x + w - 24, y + 22)); }
    if (this.maxScroll) { const bh = vis * ih, th = Math.max(24, bh * vis / this.items.length); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(x + w - 7, y + top, 3, bh); ctx.fillStyle = '#ffd36b'; ctx.fillRect(x + w - 7, y + top + (bh - th) * this.scroll / this.maxScroll, 3, th); }
    ctx.textBaseline = 'alphabetic';
  }
};

// ---------- diálogo ----------
G.Dialog = class {
  constructor(lines, onEnd) { this.lines = lines; this.i = 0; this.chars = 0; this.onEnd = onEnd; this.done = false; }
  update(dt) {
    const text = G.T(this.lines[this.i][1]);
    const prev = Math.floor(this.chars); this.chars = Math.min(text.length, this.chars + dt * (G.cjk() ? 26 : 48));
    if (Math.floor(this.chars) > prev && Math.floor(this.chars) % 3 === 0) G.Audio.sfx('text');
    let adv = I.pressed('ok') || I.pressed('jump') || I.pressed('attack');
    if (Touch.takeTap()) adv = true; while (Touch.takeTap());
    if (adv) {
      if (this.chars < text.length) this.chars = text.length;
      else { this.i++; this.chars = 0; if (this.i >= this.lines.length) { this.done = true; this.onEnd && this.onEnd(); } }
    }
  }
  draw(ctx, time) {
    if (this.done) return;
    const who = this.lines[this.i][0], text = G.T(this.lines[this.i][1]), c = G.CHARS[who] || G.CHARS.sys, W = G.VW, H = G.VH;
    const w = Math.min(560, W - 40), x = (W - w) / 2, h = 86, y = H - h - 14;
    panel(ctx, x, y, w, h, 0.9);
    let tx = x + 14;
    if (c.name) {
      ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(x + 34, y + 43, 22, 0, 7); ctx.fill();
      ctx.fillStyle = '#120a14'; ctx.font = 'bold 18px ' + FONT_T; ctx.textAlign = 'center'; ctx.fillText(G.T(c.name.replace('Maestra ', '').replace('Archicampanera ', ''))[0], x + 34, y + 50);
      tx = x + 68;
      ctx.textAlign = 'left'; ctx.fillStyle = c.color; ctx.font = 'bold 12px ' + FONT; ctx.fillText(c.name, tx, y + 20);
    }
    ctx.fillStyle = who === 'sys' ? '#d8cfe0' : '#fff'; ctx.font = (who === 'sys' || who === 'voz' || who === 'kayra' ? G.italic() : '') + '13px ' + FONT; ctx.textAlign = 'left';
    const lines = G.wrap(ctx, text.slice(0, Math.floor(this.chars)), x + w - tx - 14);
    lines.forEach((l, i) => ctx.fillText(l, tx, y + (c.name ? 40 : 28) + i * 17));
    if (this.chars >= text.length && Math.sin(time * 6) > 0) { ctx.fillStyle = '#ffd36b'; ctx.fillText('▼', x + w - 22, y + h - 10); }
  }
};

// ---------- HUD ----------
G.drawHUD = function (ctx, g, time) {
  const p = g.player, s = g.save;
  // vidas (campanitas)
  const hs = Math.min(17, 300 / Math.max(1, s.maxHp));
  for (let i = 0; i < Math.min(s.maxHp, 40); i++) {
    const x = 18 + i * hs, y = 16, full = i < p.hp;
    ctx.fillStyle = full ? '#ffd36b' : 'rgba(255,255,255,0.15)'; ctx.strokeStyle = '#120a14'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x - 6, y + 12); ctx.quadraticCurveTo(x - 6, y, x, y); ctx.quadraticCurveTo(x + 6, y, x + 6, y + 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (full) { ctx.fillStyle = '#fff3c0'; ctx.fillRect(x - 3, y + 3, 2, 5); }
  }
  // resonancia
  const bw = 120, bx = 12, by = 34;
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(bx, by, bw, 7);
  const gr = ctx.createLinearGradient(bx, 0, bx + bw, 0); gr.addColorStop(0, '#2fc4b2'); gr.addColorStop(1, '#a8fff0');
  ctx.fillStyle = gr; ctx.fillRect(bx, by, bw * p.res / 100, 7);
  ctx.fillStyle = '#120a14'; ctx.fillRect(bx + bw * 0.33, by, 1.5, 7); ctx.fillRect(bx + bw * 0.66, by, 1.5, 7);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1; ctx.strokeRect(bx, by, bw, 7);
  // sal
  ctx.font = 'bold 11px ' + FONT; ctx.textAlign = 'left'; ctx.fillStyle = '#e8f6ff';
  ctx.save(); ctx.translate(bx + 5, by + 19); ctx.rotate(0.785); ctx.fillRect(-3, -3, 6, 6); ctx.restore();
  ctx.fillText(String(s.salt), bx + 14, by + 23);
  // aviso de interacción
  if (g.interact) {
    const it = g.interact, a = 0.7 + 0.3 * Math.sin(time * 5);
    const sx = it.x - g.cam.x, sy = it.y - g.cam.y - 46;
    ctx.globalAlpha = a; panel(ctx, sx - 50, sy - 12, 100, 20, 0.8); ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffd36b'; ctx.textAlign = 'center'; ctx.font = 'bold 10px ' + FONT;
    ctx.fillText((I.lastDevice === 'touch' ? '' : (I.lastDevice === 'pad' ? '↑ ' : '↑ / W ')) + it.label + (I.lastDevice === 'touch' ? ' ▸' : ''), sx, sy + 2);
  }
  // barra de jefe
  if (g.boss && g.boss.alive && g.bossShown) {
    const b = g.boss, W = G.VW, w = Math.min(360, W - 300), x = (W - w) / 2, y = 26;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - 2, y - 2, w + 4, 10);
    ctx.fillStyle = '#7a1020'; ctx.fillRect(x, y, w, 6);
    ctx.fillStyle = '#ff5a4a'; ctx.fillRect(x, y, w * Math.max(0, b.hp) / b.maxHp, 6);
    if (b.spec.phases) { ctx.fillStyle = '#120a14'; for (const ph of b.spec.phases) ctx.fillRect(x + w * ph, y, 2, 6); }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px ' + FONT_T; ctx.textAlign = 'center'; ctx.fillText(G.BOSS_TITLES[b.kind][0], W / 2, y - 6);
  }
  // avisos (toasts)
  if (g.toast) {
    const t = g.toast, k = Math.min(1, t.t * 3, (t.dur - t.t) * 2);
    ctx.globalAlpha = Math.max(0, k);
    const w = Math.min(420, G.VW - 40), x = (G.VW - w) / 2, y = 60;
    panel(ctx, x, y, w, t.sub ? 52 : 32, 0.9);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffd36b'; ctx.font = 'bold 14px ' + FONT_T; ctx.fillText(t.title, G.VW / 2, y + 21);
    if (t.sub) { ctx.fillStyle = '#e8e0f0'; let fs = 11; ctx.font = '11px ' + FONT; while (fs > 8 && ctx.measureText(t.sub).width > w - 16) { fs -= 0.5; ctx.font = fs + 'px ' + FONT; } g.toastW = ctx.measureText(t.sub).width; ctx.fillText(t.sub, G.VW / 2, y + 40); }
    ctx.globalAlpha = 1;
  }
  // rótulo de zona / jefe
  if (g.banner) {
    const b = g.banner, k = Math.min(1, b.t * 2, (b.dur - b.t) * 1.5);
    ctx.globalAlpha = Math.max(0, k); ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(0, G.VH * 0.32, G.VW, 64);
    ctx.fillStyle = b.boss ? '#ff8a6a' : '#fff3d8'; ctx.font = 'bold ' + (b.boss ? 24 : 22) + 'px ' + FONT_T; ctx.fillText(b.title, G.VW / 2, G.VH * 0.32 + 30);
    ctx.fillStyle = '#d8cfe0'; ctx.font = G.italic() + '12px ' + FONT; ctx.fillText(b.sub, G.VW / 2, G.VH * 0.32 + 50);
    ctx.globalAlpha = 1;
  }
  // frase corta (bark)
  if (g.bark) {
    const k = Math.min(1, g.bark.t * 3, (g.bark.dur - g.bark.t) * 2); ctx.globalAlpha = Math.max(0, k);
    const c = G.CHARS[g.bark.who] || G.CHARS.sys; ctx.font = G.italic() + '13px ' + FONT; ctx.textAlign = 'center';
    ctx.fillStyle = '#000'; ctx.fillText(g.bark.text, G.VW / 2 + 1, 101); ctx.fillStyle = c.color; ctx.fillText(g.bark.text, G.VW / 2, 100); ctx.globalAlpha = 1;
  }
};
})();
