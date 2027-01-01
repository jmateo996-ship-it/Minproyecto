// MALA TINTA — HUD de la máquina de tatuar, botellas, rodada y menú principal moderno.
(function () {
'use strict';
const g = G.game, I = G.Input, FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const skew = (ctx, x, y, w, h, k) => { ctx.beginPath(); ctx.moveTo(x + k, y); ctx.lineTo(x + w + k, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); };

// ---------------- HUD ----------------
G.hudStats = function (ctx, gg, time) {
  const p = gg.player, s = gg.save; if (!p || !s) return false;
  const x0 = 10, y0 = 10;
  // placa
  ctx.fillStyle = 'rgba(8,4,10,0.72)'; skew(ctx, x0, y0, 178, 44, 8); ctx.fill();
  ctx.fillStyle = '#d7263d'; ctx.fillRect(x0 + 2, y0, 3, 44);
  // vida: segmentos inclinados
  const n = s.maxHp, sw = Math.min(16, 150 / n);
  for (let i = 0; i < n; i++) {
    const full = i < p.hp, x = x0 + 14 + i * sw;
    ctx.fillStyle = full ? (p.hp <= 1 ? '#ff3d6e' : '#d7263d') : 'rgba(255,255,255,0.12)'; skew(ctx, x, y0 + 7, sw - 3, 9, 3); ctx.fill();
    if (full) { ctx.fillStyle = 'rgba(255,200,210,0.5)'; ctx.fillRect(x + 3, y0 + 8, sw - 6, 2); }
  }
  // tinta de la máquina (munición): barras finas
  const im = p.inkMax(), iw = 150 / im;
  for (let i = 0; i < im; i++) { const k = G.clamp(p.ink - i, 0, 1); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(x0 + 14 + i * iw, y0 + 21, iw - 1.5, 6); if (k > 0) { ctx.fillStyle = k >= 1 ? '#e8e8f0' : 'rgba(232,232,240,0.45)'; ctx.fillRect(x0 + 14 + i * iw, y0 + 21 + 6 * (1 - k), iw - 1.5, 6 * k); } }
  // mirada (resonancia)
  ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(x0 + 14, y0 + 31, 150, 3);
  ctx.fillStyle = '#b07aff'; ctx.fillRect(x0 + 14, y0 + 31, 150 * p.res / 100, 3);
  ctx.fillStyle = '#08040a'; ctx.fillRect(x0 + 14 + 50, y0 + 31, 1.5, 3); ctx.fillRect(x0 + 14 + 100, y0 + 31, 1.5, 3);
  // botellas y fichas
  let bx = x0 + 14; const by = y0 + 50;
  for (let i = 0; i < p.flaskMax(); i++) { const full = i < p.flasks; ctx.fillStyle = full ? '#d7263d' : 'rgba(255,255,255,0.15)'; ctx.fillRect(bx + 2, by, 6, 9); ctx.fillRect(bx + 3.5, by - 3, 3, 3); ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1; ctx.strokeRect(bx + 2, by, 6, 9); bx += 11; }
  ctx.font = 'bold 11px ' + FONT; ctx.textAlign = 'left';
  ctx.fillStyle = '#d7263d'; ctx.beginPath(); ctx.arc(bx + 10, by + 4.5, 4.5, 0, 7); ctx.fill(); ctx.strokeStyle = '#f2e2a8'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#f2e2a8'; ctx.fillText(String(s.salt), bx + 18, by + 9);
  return true;
};

// ---------------- botellas: se rellenan al descansar ----------------
const refill = () => { const p = g.player; if (p) p.flasks = p.flaskMax(); };
const baseResp = g.respawnAtBell; g.respawnAtBell = function () { baseResp.call(this); refill(); };
const baseRest = g.restMenu; g.restMenu = function () { baseRest.call(this); refill(); };
const baseGrant = g.grant; g.grant = function (rw) { baseGrant.call(this, rw); if (rw === 'bowl') refill(); };
G.ABILITY_INFO.bowl = Object.assign({}, G.ABILITY_INFO.bowl, { name: 'BOTELLA EXTRA', desc: 'Una botella más de Trago. Se rellenan en las farolas.' });

// ---------------- rodada y marcas ----------------
const baseIru = G.drawIru;
G.drawIru = function (ctx, p) {
  if (p.rollT > 0) { const c = p.center(), k = 1 - p.rollT / 0.3; ctx.save(); ctx.translate(c.x, c.y + 8); ctx.rotate(k * Math.PI * 2 * p.rollDir); ctx.scale(0.85, 0.85); ctx.translate(-c.x, -c.y - 8); baseIru(ctx, p); ctx.restore(); return; }
  baseIru(ctx, p);
};
const baseEDraw = G.Enemy.prototype.draw;
G.Enemy.prototype.draw = function (ctx, t) {
  baseEDraw.call(this, ctx, t);
  if (this.alive && this.markUntil > g.t) { const x = this.x + this.w / 2, y = this.y - 10 + Math.sin(t * 5) * 2; G.glow(ctx, x, y, 12, 'rgba(255,61,110,1)', 0.6); ctx.fillStyle = '#d7263d'; ctx.beginPath(); ctx.moveTo(x, y + 5); ctx.bezierCurveTo(x - 7, y, x - 5, y - 5, x, y - 2); ctx.bezierCurveTo(x + 5, y - 5, x + 7, y, x, y + 5); ctx.fill(); ctx.strokeStyle = '#e8e8f0'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x - 6, y - 6); ctx.lineTo(x + 6, y + 6); ctx.stroke(); }
};

// ---------------- menú principal moderno ----------------
const ICON = { 'Continuar': '▶', 'Nueva partida': '✚', 'Desafío del día': '◷', 'Modo prueba (juega solo)': '◉', 'Opciones': '⚙', 'Créditos': '✦' };
const SUB = { 'Nueva partida': 'Empieza la historia de Lía', 'Desafío del día': 'El mismo reto para todos, hoy', 'Modo prueba (juega solo)': 'Mira cómo se pasa el juego', 'Opciones': 'Sonido, vibración, controles', 'Créditos': 'Quién hay detrás' };
G.TitleMenu = class {
  constructor(items) { this.items = items; this.sel = 0; this.opts = {}; this.rects = []; this.modern = true; this.t = 0; this.anim = items.map(() => 0); this.title = ''; }
  act(i) { const it = this.items[i]; if (it && !it.disabled) { G.Audio.sfx('ui'); G.haptic && G.haptic(15); it.action && it.action(); } }
  update() {
    const n = this.items.length; this.t += 1 / 60;
    if (I.pressed('down')) { this.sel = (this.sel + 1) % n; G.Audio.sfx('ui'); }
    if (I.pressed('up')) { this.sel = (this.sel + n - 1) % n; G.Audio.sfx('ui'); }
    if (I.pressed('ok') || I.pressed('jump') || I.pressed('attack')) return this.act(this.sel);
    let tap; while ((tap = G.Touch.takeTap())) { const r = this.rects.find(r => tap.x >= r.x && tap.x <= r.x + r.w && tap.y >= r.y && tap.y <= r.y + r.h); if (r) { this.sel = r.i; return this.act(r.i); } }
  }
  info() {
    const s = G.Save.load(); if (!s || !s.bell) return null;
    const room = G.world && G.world.rooms[s.bell], pct = Math.round(Object.keys(s.visited || {}).length / G.world.list.length * 100);
    const t = Math.floor(s.time || 0), hh = Math.floor(t / 3600), mm = String(Math.floor(t / 60) % 60).padStart(2, '0');
    return (room ? room.name : '') + '  ·  ' + hh + 'h ' + mm + 'm  ·  ' + pct + '%  ·  ' + Object.keys(s.tats || {}).length + ' tatuajes' + (s.ngp ? '  ·  NG+' + s.ngp : '');
  }
  draw(ctx) { this.drawFull(ctx, g.t); }
  drawFull(ctx, t) {
    const W = G.VW, H = G.VH;
    // oscurece la izquierda para que se lea el menú
    const gr = ctx.createLinearGradient(0, 0, W * 0.75, 0); gr.addColorStop(0, 'rgba(6,2,8,0.92)'); gr.addColorStop(0.55, 'rgba(6,2,8,0.6)'); gr.addColorStop(1, 'rgba(6,2,8,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    // título: MALA / TINTA con parpadeo de neón
    const x0 = 28, fl = Math.sin(t * 23) > 0.96 ? 0.55 : 1;
    ctx.textAlign = 'left';
    ctx.font = '900 44px ' + FONT; ctx.fillStyle = '#f4ecf2'; ctx.fillText('MALA', x0, 62);
    ctx.save(); ctx.globalAlpha = fl; ctx.shadowColor = '#ff3d6e'; ctx.shadowBlur = 18; ctx.fillStyle = '#ff3d6e'; ctx.fillText('TINTA', x0, 104); ctx.restore();
    ctx.fillStyle = '#ff3d6e'; ctx.fillRect(x0, 114, 46, 3);
    ctx.font = '600 10px ' + FONT; ctx.fillStyle = 'rgba(244,236,242,0.75)'; ctx.fillText('UN NOIR DE PUERTO CARMÍN', x0 + 54, 118);
    // tarjetas
    const cw = Math.min(300, W * 0.42), chS = 36, ch = 26, gap = 5; let y = 134; this.rects = [];
    const inf = this.info();
    this.items.forEach((it, i) => {
      const on = i === this.sel; this.anim[i] += ((on ? 1 : 0) - this.anim[i]) * 0.25; const a = this.anim[i];
      const big = it.label === 'Continuar' && inf, h = big ? chS + 6 : (on ? chS : ch) ;
      const x = x0 + a * 8;
      ctx.fillStyle = on ? 'rgba(215,38,61,0.92)' : 'rgba(255,255,255,0.06)'; skew(ctx, x, y, cw, h, 6); ctx.fill();
      if (!on) { ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1; skew(ctx, x, y, cw, h, 6); ctx.stroke(); }
      const lbl = it.label.startsWith('Nueva partida+') ? it.label : it.label, ic = ICON[it.label] || (it.label.startsWith('Nueva partida+') ? '✚' : '•');
      ctx.font = '700 14px ' + FONT; ctx.fillStyle = on ? '#fff' : 'rgba(244,236,242,0.6)'; ctx.fillText(ic, x + 12, y + (big || on ? 17 : 17));
      ctx.font = (on ? '800 ' : '600 ') + '13px ' + FONT; ctx.fillStyle = on ? '#fff' : 'rgba(244,236,242,0.85)'; ctx.fillText(lbl.toUpperCase(), x + 32, y + 17);
      const sub = big ? inf : (on ? (SUB[it.label] || (it.label.startsWith('Nueva partida+') ? 'Conservas tatuajes y premios. La noche no acaba' : '')) : '');
      if (sub && (on || big)) { ctx.font = '500 9px ' + FONT; ctx.fillStyle = on ? 'rgba(255,255,255,0.85)' : 'rgba(244,236,242,0.55)'; ctx.fillText(sub, x + 32, y + 30); }
      if (on) { ctx.font = '800 14px ' + FONT; ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.fillText('›', x + cw - 8, y + 18); ctx.textAlign = 'left'; }
      this.rects.push({ x, y, w: cw + 6, h, i });
      y += h + gap;
    });
    // pie
    ctx.font = '500 9px ' + FONT; ctx.fillStyle = 'rgba(244,236,242,0.45)'; ctx.textAlign = 'right';
    ctx.fillText('v1.5.1 · +18 · ' + (I.lastDevice === 'touch' ? 'toca una opción' : '↑ ↓ elegir · ENTER aceptar'), W - 12, H - 10);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,61,110,0.9)'; ctx.font = '800 10px ' + FONT; ctx.fillText('+18', W - 40, 22);
    ctx.strokeStyle = 'rgba(255,61,110,0.9)'; ctx.lineWidth = 1.5; ctx.strokeRect(W - 45, 11, 30, 15);
  }
};
const baseTitle = g.toTitle;
g.toTitle = function () { baseTitle.call(this); if (this.menu && !this.menu.modern && this.state === 'title') this.menu = new G.TitleMenu(this.menu.items); };
const baseCards = g.renderCards;
g.renderCards = function (ctx) {
  if (this.state === 'title' && this.menu && this.menu.modern) { G.drawTitleScene(ctx, this.t, false); if (G.drawNoir && !G.lowFx) { } this.menu.drawFull(ctx, this.t); return; }
  if (this.state === 'title' && this.menu) { G.drawTitleScene(ctx, this.t, false); ctx.fillStyle = 'rgba(6,2,8,0.6)'; ctx.fillRect(0, 0, G.VW, G.VH); this.menu.opts.noBg = false; this.menu.draw(ctx); return; }
  return baseCards.call(this, ctx);
};
})();
