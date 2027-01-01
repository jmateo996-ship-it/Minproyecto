// MALA TINTA — interfaz: HUD, táctil, diálogos, menús, mapa
(function () {
'use strict';
const G = globalThis.G, I = G.Input;
const FONT_T = 'Georgia, "Times New Roman", serif', FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
G.FONT = FONT; G.FONT_T = FONT_T;

G.wrap = function (ctx, text, maxW) {
  const words = text.split(' '), lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line); return lines;
};
function panel(ctx, x, y, w, h, a) {
  ctx.fillStyle = 'rgba(12,8,20,' + (a || 0.82) + ')'; ctx.strokeStyle = 'rgba(255,211,107,0.55)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, 8) : ctx.rect(x, y, w, h); ctx.fill(); ctx.stroke();
}
G.panel = panel;

// ---------- táctil ----------
const Touch = G.Touch = {
  enabled: false, ids: {}, stick: null, buttons: [], taps: [],
  scale() { const o = G.game && G.game.opts; return (o && o.ctrl) || 0.7; },
  layout() {
    const W = G.VW, H = G.VH, s = G.game && G.game.save, k = this.scale();
    const b = [
      { a: 'attack', x: W - 52, y: H - 58, r: 31, label: 'DISPARO' },
      { a: 'dash', x: W - 118, y: H - 108, r: 24, label: 'DASH', need: 'dash' },
      { a: 'use', x: W - 50, y: H - 128, r: 24, label: '', ctx: 1 },
      { a: 'parry', x: W - 124, y: H - 38, r: 26, label: 'RODAR' },
      { a: 'heal', x: W - 186, y: H - 32, r: 22, label: 'TRAGO' },
      { a: 'hook', x: W - 50, y: H - 190, r: 22, label: 'GANCHO', need: 'hook' },
      { a: 'pause', x: W - 24, y: 22, r: 16, label: 'II', top: 1 },
      { a: 'map', x: W - 64, y: 22, r: 16, label: 'MAPA', top: 1 }
    ];
    // botones anclados a su esquina y escalados: ocupan menos pantalla
    for (const q of b) { if (q.top) { q.x = W - (W - q.x) * Math.max(k, 0.85); q.r *= Math.max(k, 0.85); q.y *= Math.max(k, 0.85); continue; } q.x = W - (W - q.x) * k - 6 * (1 - k); q.y = H - (H - q.y) * k - 6 * (1 - k); q.r *= k; }
    this.stickR = 50 * k; this.knobR = 18 * k; this.idle = { x: 18 + 62 * k, y: H - 18 - 62 * k, r: 46 * k };
    // hablar / usar: justo encima del joystick, para pulsarlo con el mismo pulgar
    const u = b.find(q => q.a === 'use'); if (u) { u.r = Math.max(22, 30 * k); u.x = this.idle.x; u.y = this.idle.y - this.idle.r - u.r - 12; u.left = 1; }
    this.buttons = b.filter(x => !x.need || (s && s.ab[x.need]));
  },
  nearest(p, pad) { let best = null, bd = 1e9; for (const b of this.active()) { const d = G.dist(p.x, p.y, b.x, b.y) - b.r; if (d < pad && d < bd) { bd = d; best = b; } } return best; },
  active() { const it = G.game && G.game.interact; return this.buttons.filter(b => !b.ctx || it); },
  init(canvas) {
    const pos = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * G.VW, y: (e.clientY - r.top) / r.height * G.VH }; };
    const start = e => {
      e.preventDefault(); G.Audio.init(); this.enabled = true; I.lastDevice = 'touch';
      for (const t of e.changedTouches) {
        const p = pos(t); this.taps.push(p);
        if (G.game.state !== 'play') { this.ids[t.identifier] = { kind: 'menu' }; continue; }
        const btn = this.nearest(p, 8);
        if (btn) { this.ids[t.identifier] = { kind: 'btn', a: btn.a }; }
        else if (p.x < G.VW * 0.45) { this.ids[t.identifier] = { kind: 'stick' }; this.stick = { ox: p.x, oy: p.y, x: p.x, y: p.y, id: t.identifier }; }
        else this.ids[t.identifier] = { kind: 'none' };
      }
      this.sync();
    };
    const move = e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        const d = this.ids[t.identifier]; if (!d) continue; const p = pos(t);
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
      for (const t of e.changedTouches) { const d = this.ids[t.identifier]; if (d && d.kind === 'stick') { this.stick = null; this.stickJump = false; } delete this.ids[t.identifier]; }
      this.sync();
    };
    canvas.addEventListener('touchstart', start, { passive: false });
    canvas.addEventListener('touchmove', move, { passive: false });
    canvas.addEventListener('touchend', end, { passive: false });
    canvas.addEventListener('touchcancel', end, { passive: false });
    canvas.addEventListener('mousedown', e => { G.Audio.init(); this.taps.push(pos(e)); });
  },
  sync() {
    const T = {};
    for (const k in this.ids) { const d = this.ids[k]; if (d.kind === 'btn') T[d.a] = true; }
    if (this.stick) {
      const k = this.stickR / 50, dx = (this.stick.x - this.stick.ox) / k, dy = (this.stick.y - this.stick.oy) / k;
      if (dx < -14) T.left = true; if (dx > 14) T.right = true;
      if (dy < -26 && Math.abs(dy) > Math.abs(dx) * 0.8) T.up = true; if (dy > 22 && Math.abs(dy) > Math.abs(dx) * 0.7) T.down = true;
      // salto en el joystick: empujar hacia arriba (también en diagonal). Para el doble salto, bajar un poco y volver a subir.
      if (!this.stickJump && dy < -24 && -dy > Math.abs(dx) * 0.55) this.stickJump = true;
      else if (this.stickJump && dy > -12) this.stickJump = false;
      if (this.stickJump) T.jump = true;
    } else this.stickJump = false;
    I.touch = T;
  },
  takeTap() { return this.taps.shift(); },
  draw(ctx) {
    if (!this.enabled || G.game.state !== 'play' || (G.game.auto && !G.Auto.manual)) return;
    const p = G.game.player;
    ctx.save(); ctx.font = 'bold 8px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const b of this.active()) {
      const on = I.down(b.a);
      let dim = false;
      if (b.a === 'heal' && p && !(p.flasks > 0)) dim = true;
      if (b.ctx) { ctx.globalAlpha = 1; G.glow(ctx, b.x, b.y, b.r * 2, 'rgba(255,61,110,1)', 0.35 + 0.2 * Math.sin(G.game.t * 6)); ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ff3d6e'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 2, 0, 7); ctx.stroke(); }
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
  constructor(title, items, opts) { this.title = title; this.items = items; this.sel = 0; this.opts = opts || {}; this.rects = []; this.scroll = 0; while (this.items[this.sel] && this.items[this.sel].disabled) this.sel++; }
  update() {
    const n = this.items.length; if (!n) return;
    const mv = d => { let k = this.sel; for (let i = 0; i < n; i++) { k = (k + d + n) % n; if (!this.items[k].disabled) break; } this.sel = k; G.Audio.sfx('ui'); };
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
    if (this.sel < this.scroll) this.scroll = this.sel; if (this.sel >= this.scroll + vis) this.scroll = this.sel - vis + 1;
    const h = (this.title ? 60 : 34) + vis * ih + (this.opts.footer ? 16 : 0), x = (W - w) / 2, y = Math.max(10, (H - h) / 2);
    if (!this.opts.noBg) { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, W, H); }
    panel(ctx, x, y, w, h, 0.9);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffd36b'; ctx.font = 'bold 16px ' + FONT_T; ctx.fillText(this.title, W / 2, y + 26);
    const top = this.title ? 44 : 18;
    this.rects = [];
    ctx.font = '13px ' + FONT;
    for (let k = 0; k < vis; k++) {
      const i = k + this.scroll, it = this.items[i], iy = y + top + k * ih;
      this.rects.push({ x: x + 10, y: iy, w: w - 20, h: ih - 3, i });
      if (i === this.sel) { ctx.fillStyle = 'rgba(255,211,107,0.18)'; ctx.fillRect(x + 10, iy, w - 20, ih - 3); }
      ctx.fillStyle = it.disabled ? '#6a6070' : (i === this.sel ? '#fff7d8' : '#d8cfe0');
      ctx.textAlign = it.right !== undefined ? 'left' : 'center';
      const label = (typeof it.label === 'function' ? it.label() : it.label);
      ctx.fillText(label, it.right !== undefined ? x + 22 : W / 2, iy + ih / 2 + 1);
      if (it.right !== undefined) { ctx.textAlign = 'right'; ctx.fillText(typeof it.right === 'function' ? it.right() : it.right, x + w - 22, iy + ih / 2 + 1); }
    }
    if (this.opts.footer) { ctx.textAlign = 'center'; ctx.fillStyle = '#a99cb8'; ctx.font = '10px ' + FONT; ctx.fillText(typeof this.opts.footer === 'function' ? this.opts.footer() : this.opts.footer, W / 2, y + h - 12); }
    if (this.opts.back) { ctx.fillStyle = '#a99cb8'; ctx.font = '11px ' + FONT; ctx.textAlign = 'right'; ctx.fillText('✕ Volver', x + w - 10, y + 18); this.rects.push({ x: x + w - 70, y: y + 4, w: 66, h: 22, back: 1 }); }
    ctx.textBaseline = 'alphabetic';
  }
};

// ---------- diálogo ----------
G.Dialog = class {
  constructor(lines, onEnd) { this.lines = lines; this.i = 0; this.chars = 0; this.onEnd = onEnd; this.done = false; }
  update(dt) {
    const [who, text] = this.lines[this.i];
    const prev = Math.floor(this.chars); this.chars = Math.min(text.length, this.chars + dt * 48);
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
    const [who, text] = this.lines[this.i], c = G.CHARS[who] || G.CHARS.sys, W = G.VW, H = G.VH;
    const w = Math.min(560, W - 40), x = (W - w) / 2, h = 86, y = H - h - 14;
    panel(ctx, x, y, w, h, 0.9);
    let tx = x + 14;
    if (c.name) {
      ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(x + 34, y + 43, 22, 0, 7); ctx.fill();
      ctx.fillStyle = '#120a14'; ctx.font = 'bold 18px ' + FONT_T; ctx.textAlign = 'center'; ctx.fillText(c.name[0] === '?' ? '?' : c.name.replace('La ', '').replace('El ', '').replace('Sor ', '')[0], x + 34, y + 50);
      tx = x + 68;
      ctx.textAlign = 'left'; ctx.fillStyle = c.color; ctx.font = 'bold 12px ' + FONT; ctx.fillText(c.name, tx, y + 20);
    }
    ctx.fillStyle = who === 'sys' ? '#d8cfe0' : '#fff'; ctx.font = (who === 'sys' || who === 'voz' || who === 'kayra' || who === 'teo' ? 'italic ' : '') + '13px ' + FONT; ctx.textAlign = 'left';
    const lines = G.wrap(ctx, text.slice(0, Math.floor(this.chars)), x + w - tx - 14);
    lines.forEach((l, i) => ctx.fillText(l, tx, y + (c.name ? 40 : 28) + i * 17));
    if (this.chars >= text.length && Math.sin(time * 6) > 0) { ctx.fillStyle = '#ffd36b'; ctx.fillText('▼', x + w - 22, y + h - 10); }
  }
};

// ---------- HUD ----------
G.drawHUD = function (ctx, g, time) {
  const p = g.player, s = g.save;
  if (!(G.hudStats && G.hudStats(ctx, g, time))) {
  // vidas (campanitas)
  const hs = Math.min(17, 300 / Math.max(1, s.maxHp));
  for (let i = 0; i < Math.min(s.maxHp, 40); i++) {
    const x = 18 + i * hs, y = 16, full = i < p.hp;
    ctx.fillStyle = full ? '#d7263d' : 'rgba(255,255,255,0.15)'; ctx.strokeStyle = '#07060a'; ctx.lineWidth = 1.5; // corazones tatuados
    ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.bezierCurveTo(x - 8, y + 6, x - 7, y - 1, x - 3, y + 1); ctx.quadraticCurveTo(x - 1, y + 2, x, y + 4); ctx.quadraticCurveTo(x + 1, y + 2, x + 3, y + 1); ctx.bezierCurveTo(x + 7, y - 1, x + 8, y + 6, x, y + 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (full) { ctx.fillStyle = '#ff9ab4'; ctx.fillRect(x - 4, y + 3, 2, 2); }
  }
  // resonancia
  const bw = 120, bx = 12, by = 34;
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(bx, by, bw, 7);
  const gr = ctx.createLinearGradient(bx, 0, bx + bw, 0); gr.addColorStop(0, '#c8102e'); gr.addColorStop(1, '#ff9ab4');
  ctx.fillStyle = gr; ctx.fillRect(bx, by, bw * p.res / 100, 7);
  ctx.fillStyle = '#120a14'; ctx.fillRect(bx + bw * 0.33, by, 1.5, 7); ctx.fillRect(bx + bw * 0.66, by, 1.5, 7);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1; ctx.strokeRect(bx, by, bw, 7);
  // sal
  ctx.font = 'bold 11px ' + FONT; ctx.textAlign = 'left'; ctx.fillStyle = '#e8f6ff';
  ctx.fillStyle = '#d7263d'; ctx.strokeStyle = '#f2e2a8'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(bx + 5, by + 19, 4.5, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#f2e2a8';
  ctx.fillText(String(s.salt), bx + 14, by + 23);
  }
  // aviso de interacción
  if (g.interact) {
    const it = g.interact, a = 0.7 + 0.3 * Math.sin(time * 5);
    const sx = (it.x - g.cam.x) * (G.ZOOM || 1), sy = (it.y - g.cam.y) * (G.ZOOM || 1) - 56;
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
    if (t.sub) { ctx.fillStyle = '#e8e0f0'; ctx.font = '11px ' + FONT; ctx.fillText(t.sub, G.VW / 2, y + 40); }
    ctx.globalAlpha = 1;
  }
  // rótulo de zona / jefe
  if (g.banner) {
    const b = g.banner, k = Math.min(1, b.t * 2, (b.dur - b.t) * 1.5);
    // cartela de cómic inclinada que entra deslizando
    const sl = (1 - Math.min(1, b.t * 4)) * -260, W = G.VW, x = W - 30 - 300 + sl * -1, y = b.boss ? G.VH * 0.24 : 60;
    ctx.globalAlpha = Math.max(0, k); ctx.save(); ctx.translate(b.boss ? W / 2 : x + 150, y); ctx.rotate(-0.05);
    ctx.font = '900 ' + (b.boss ? 26 : 20) + 'px system-ui, sans-serif'; const tw = Math.max(ctx.measureText(b.title.toUpperCase()).width, 180) + 40;
    ctx.fillStyle = '#07060a'; ctx.fillRect(-tw / 2 + 5, -20, tw, b.boss ? 66 : 56);
    ctx.fillStyle = b.boss ? '#d7263d' : '#f2d36b'; ctx.fillRect(-tw / 2, -25, tw, b.boss ? 66 : 56); ctx.strokeStyle = '#07060a'; ctx.lineWidth = 3; ctx.strokeRect(-tw / 2, -25, tw, b.boss ? 66 : 56);
    ctx.textAlign = 'center'; ctx.fillStyle = b.boss ? '#fff' : '#07060a'; ctx.fillText(b.title.toUpperCase(), 0, b.boss ? 6 : 2);
    ctx.font = 'italic 600 11px system-ui, sans-serif'; ctx.fillStyle = b.boss ? '#ffe0e6' : '#3a2a10'; ctx.fillText(b.sub, 0, b.boss ? 28 : 21);
    if (b.boss) { ctx.font = 'italic 900 16px system-ui, sans-serif'; ctx.fillStyle = '#ffd400'; ctx.strokeStyle = '#07060a'; ctx.lineWidth = 4; ctx.strokeText('VS', -tw / 2 - 6, -20); ctx.fillText('VS', -tw / 2 - 6, -20); }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  // frase corta (bark)
  if (g.bark) {
    const k = Math.min(1, g.bark.t * 3, (g.bark.dur - g.bark.t) * 2); ctx.globalAlpha = Math.max(0, k);
    const c = G.CHARS[g.bark.who] || G.CHARS.sys; ctx.font = 'italic 13px ' + FONT; ctx.textAlign = 'center';
    ctx.fillStyle = '#000'; ctx.fillText(g.bark.text, G.VW / 2 + 1, 101); ctx.fillStyle = c.color; ctx.fillText(g.bark.text, G.VW / 2, 100); ctx.globalAlpha = 1;
  }
};

// ---------- mapa ----------
G.drawMap = function (ctx, g, time) {
  const W = G.VW, H = G.VH, s = g.save;
  ctx.fillStyle = 'rgba(6,4,12,0.6)'; ctx.fillRect(0, 0, W, H);
  // panel del 80% de la pantalla; el mapa llena el panel (salvo título y leyenda)
  const PW = W * 0.8, PH = H * 0.8, PX = (W - PW) / 2, PY = (H - PH) / 2;
  panel(ctx, PX, PY, PW, PH, 0.95);
  const cols = 23, rows = 17, csx = (PW - 16) / cols, csy = (PH - 44) / rows, cs = Math.min(csx, csy), ox = PX + 8, oy = PY + 24;
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd36b'; ctx.font = 'bold 14px ' + FONT_T; ctx.fillText('PUERTO CARMÍN', W / 2, PY + 17);
  ctx.font = '10px ' + FONT; ctx.fillStyle = '#a99cb8'; ctx.textAlign = 'right'; ctx.fillText('✕ cerrar', PX + PW - 10, PY + 16);
  for (const r of G.world.list) {
    const rev = !s.visited[r.id] && s.revealed && s.revealed[r.id];
    if (!s.visited[r.id] && !rev) continue;
    const B = G.BIOMES[r.biome], x = ox + r.x * csx, y = oy + r.y * csy, w = r.w * csx, h = r.h * csy;
    if (rev) { ctx.strokeStyle = '#ff3d6e'; ctx.setLineDash([3, 3]); ctx.strokeRect(x + 1, y + 1, w - 2, h - 2); ctx.setLineDash([]); ctx.fillStyle = '#8ffff0'; ctx.font = 'bold ' + Math.max(8, cs * 0.6) + 'px ' + FONT; ctx.fillText('?', x + w / 2, y + h / 2 + cs * 0.22); continue; }
    ctx.fillStyle = G.rgba(B.tile, r.id === g.room.id ? 0.95 : 0.65); ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.strokeStyle = B.top; ctx.lineWidth = 1; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    for (const d of r.doors) {
      ctx.fillStyle = d.link.gate && !s.gates[d.link.key] ? '#ff5a4a' : '#120a14';
      if (d.side === 'L') ctx.fillRect(x - 1, y + d.idx * csy + csy * 0.55, 3, csy * 0.3);
      if (d.side === 'R') ctx.fillRect(x + w - 2, y + d.idx * csy + csy * 0.55, 3, csy * 0.3);
      if (d.side === 'U') ctx.fillRect(x + d.idx * csx + csx * 0.35, y - 1, csx * 0.3, 3);
      if (d.side === 'D') ctx.fillRect(x + d.idx * csx + csx * 0.35, y + h - 2, csx * 0.3, 3);
    }
    const ic = (txt, col) => { ctx.fillStyle = col; ctx.font = 'bold ' + Math.max(8, cs * 0.6) + 'px ' + FONT; ctx.fillText(txt, x + w / 2, y + h / 2 + cs * 0.22); };
    if (r.o.bell) ic('◆', '#ffd36b');
    else if ((r.o.boss || r.o.mini) && !s.flags['b:' + r.id]) ic('☠', '#ff6a5a');
    else if (r.o.item && !s.items[r.id]) r.o.item === 'reach' ? ic('✦', '#ffcf5a') : ic('♥', '#ff9ad0');
    else if (r.o.echo !== undefined && !s.echoes[r.o.echo]) ic('◎', '#8ffff0');
  }
  // posición
  const p = g.player, rx = ox + (g.room.x + (p.x / (G.CW * G.TILE))) * csx, ry = oy + (g.room.y + (p.y / (G.CH * G.TILE))) * csy;
  if (Math.sin(time * 8) > -0.3) { ctx.fillStyle = '#ff3d6e'; ctx.beginPath(); ctx.arc(rx, ry, 4.5, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); }
  ctx.font = '10px ' + FONT; ctx.fillStyle = '#a99cb8'; ctx.textAlign = 'center';
  const ec = Object.keys(s.echoes).length;
  let leg = G.BIOMES[g.room.biome].name + ' — ' + g.room.name + '  ·  Recuerdos: ' + ec + '/20  ·  ◆ farola  ☠ objetivo  ♥ botín  ✦ cadena  ◎ recuerdo'; let fs = 10; while (fs > 7 && ctx.measureText(leg).width > PW - 16) { fs -= 0.5; ctx.font = fs + 'px ' + FONT; }
  ctx.fillText(leg, W / 2, PY + PH - 8);
};
})();
