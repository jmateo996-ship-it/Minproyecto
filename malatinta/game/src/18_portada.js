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
// menú principal: pestañas (JUGAR · MODOS · MÁS) y Lía en la azotea bajo la lluvia
const TABS = [['JUGAR', l => l === 'Continuar' || l.startsWith('Nueva partida')], ['MODOS', l => l.startsWith('Desafío') || l.startsWith('Modo prueba')], ['MÁS', () => true]];
const ICO = { 'Continuar': '▶', 'Nueva partida': '✚', 'Desafío del día': '◷', 'Modo prueba (juega solo)': '◉', 'Opciones': '⚙', 'Créditos': '✦' };
const SUBT = { 'Nueva partida': 'Empieza la historia de Lía', 'Desafío del día': 'Tres oleadas. El mismo reto para todos, hoy', 'Modo prueba (juega solo)': 'Mira cómo se pasa el juego solo', 'Opciones': 'Sonido, vibración, tamaño de controles', 'Créditos': 'Quién hay detrás de la tinta' };
G.TitleMenu = class {
  constructor(items) {
    this.items = items; this.opts = {}; this.rects = []; this.modern = true; this.t = 0; this.title = '';
    this.groups = TABS.map(() => []); const used = new Set();
    TABS.forEach(([, f], k) => items.forEach(it => { if (!used.has(it) && f(it.label)) { this.groups[k].push(it); used.add(it); } }));
    this.groups = this.groups.map((gr, k) => ({ name: TABS[k][0], items: gr })).filter(gr => gr.items.length);
    this.tab = 0; this.sel = 0; this.slide = 0; this.fire = 0;
    this.lia = { x: 0, y: 0, w: 16, h: 40, face: -1, anim: 0, onGround: true, vx: 0, vy: 0, land: 0, hang: false, aimT: 0, charge: 0, aim: 'f', shotT: 0, ink: 10, inkMax: () => 12, chargeNeed: 0.42 };
  }
  get cur() { return this.groups[this.tab].items; }
  act(it) { if (!it || it.disabled) return; G.Audio.sfx('ui'); G.haptic && G.haptic(15); it.action && it.action(); if (g.state === 'menu' && !g.room) g.state = 'title'; }
  setTab(k) { if (k === this.tab) return; this.tab = (k + this.groups.length) % this.groups.length; this.sel = 0; this.slide = 1; G.Audio.sfx('ui'); }
  update() {
    this.t += 1 / 60; this.slide *= 0.82; const n = this.cur.length;
    if (I.pressed('right')) this.setTab(this.tab + 1);
    if (I.pressed('left')) this.setTab(this.tab - 1);
    if (I.pressed('down')) { this.sel = (this.sel + 1) % n; G.Audio.sfx('ui'); }
    if (I.pressed('up')) { this.sel = (this.sel + n - 1) % n; G.Audio.sfx('ui'); }
    if (I.pressed('ok') || I.pressed('jump') || I.pressed('attack')) return this.act(this.cur[this.sel]);
    let tap; while ((tap = G.Touch.takeTap())) {
      const r = this.rects.find(r => tap.x >= r.x && tap.x <= r.x + r.w && tap.y >= r.y && tap.y <= r.y + r.h); if (!r) continue;
      if (r.tab !== undefined) { this.setTab(r.tab); continue; }
      this.sel = r.i; return this.act(this.cur[r.i]);
    }
  }
  info() {
    const s = G.Save.load(); if (!s || !s.bell) return null;
    const room = G.world && G.world.rooms[s.bell], pct = Math.round(Object.keys(s.visited || {}).length / G.world.list.length * 100), t = Math.floor(s.time || 0);
    return (room ? room.name : '') + ' · ' + Math.floor(t / 3600) + 'h ' + String(Math.floor(t / 60) % 60).padStart(2, '0') + 'm · ' + pct + '%' + (s.ngp ? ' · NG+' + s.ngp : '');
  }
  draw(ctx) { this.drawFull(ctx, g.t); }
  drawLiaHero(ctx, t) {
    const W = G.VW, H = G.VH, Z = Math.min(3.4, H / 105), bx = W - 150 * (Z / 3.4) - 40, base = H - 24;
    // cartel de neón "TATTOO" que parpadea detrás
    const on = Math.sin(t * 17) > -0.9 && !(Math.sin(t * 1.3) > 0.97);
    ctx.save(); ctx.font = 'italic 900 34px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.globalAlpha = on ? 1 : 0.25;
    ctx.shadowColor = '#ff3d6e'; ctx.shadowBlur = on ? 22 : 0; ctx.fillStyle = on ? '#ff6a8e' : '#5a1a2a'; ctx.fillText('TATTOO', bx, base - 190 * (Z / 3.4)); ctx.restore();
    // azotea
    ctx.fillStyle = '#07060a'; ctx.fillRect(bx - 140, base, 320, H - base); ctx.fillStyle = '#ff3d6e'; ctx.fillRect(bx - 140, base, 320, 2);
    for (let i = 0; i < 5; i++) { ctx.fillStyle = '#07060a'; ctx.fillRect(bx - 120 + i * 60, base - 10, 3, 10); } ctx.fillRect(bx - 120, base - 10, 250, 2);
    G.glow(ctx, bx, base - 60, 130, 'rgba(255,61,110,1)', 0.22);
    // Lía grande: respira, mira al menú y a veces dispara
    const L = this.lia; L.anim = t; L.face = -1; this.fire -= 1 / 60;
    if (this.fire <= 0 && Math.random() < 0.006) { this.fire = 0.12; L.aimT = 1.2; }
    L.shotT = this.fire > 0 ? this.fire : 0; if (L.aimT > 0) L.aimT -= 1 / 60;
    ctx.save(); ctx.translate(bx, base); ctx.scale(Z, Z); L.x = -8; L.y = -40; G.drawLia(ctx, L); G.drawGunArm(ctx, L); ctx.restore();
    if (L.shotT > 0) { ctx.font = 'italic 900 16px system-ui, sans-serif'; ctx.fillStyle = '#ffd400'; ctx.strokeStyle = '#07060a'; ctx.lineWidth = 4; ctx.strokeText('¡BLAM!', bx - 20 * Z, base - 30 * Z); ctx.fillText('¡BLAM!', bx - 20 * Z, base - 30 * Z); }
  }
  drawFull(ctx, t) {
    const W = G.VW, H = G.VH;
    const gr = ctx.createLinearGradient(0, 0, W * 0.7, 0); gr.addColorStop(0, 'rgba(6,2,8,0.94)'); gr.addColorStop(0.6, 'rgba(6,2,8,0.55)'); gr.addColorStop(1, 'rgba(6,2,8,0)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    this.drawLiaHero(ctx, t);
    const x0 = 26; ctx.textAlign = 'left';
    ctx.font = '900 38px system-ui, sans-serif'; ctx.fillStyle = '#f4ecf2'; ctx.fillText('MALA', x0, 50);
    ctx.save(); ctx.shadowColor = '#ff3d6e'; ctx.shadowBlur = 16; ctx.fillStyle = '#ff3d6e'; ctx.fillText('TINTA', x0 + 112, 50); ctx.restore();
    ctx.font = '600 9px system-ui, sans-serif'; ctx.fillStyle = 'rgba(244,236,242,0.7)'; ctx.fillText('UN NOIR DE PUERTO CARMÍN  ·  +18', x0 + 2, 66);
    this.rects = [];
    // pestañas
    let tx = x0; const ty = 82;
    this.groups.forEach((gp, k) => {
      ctx.font = '800 12px system-ui, sans-serif'; const w = ctx.measureText(gp.name).width + 26, on = k === this.tab;
      ctx.fillStyle = on ? '#f4ecf2' : 'rgba(255,255,255,0.07)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(tx, ty, w, 24, 12) : ctx.rect(tx, ty, w, 24); ctx.fill();
      ctx.fillStyle = on ? '#07060a' : 'rgba(244,236,242,0.7)'; ctx.fillText(gp.name, tx + 13, ty + 16);
      this.rects.push({ x: tx, y: ty, w, h: 24, tab: k }); tx += w + 6;
    });
    // tarjetas de la pestaña
    const inf = this.info(), cw = Math.min(300, W * 0.44), off = this.slide * 40; let y = ty + 36;
    this.cur.forEach((it, i) => {
      const on = i === this.sel, big = it.label === 'Continuar' && inf, h = big || on ? 44 : 34, x = x0 + off;
      ctx.globalAlpha = 1 - this.slide * 0.8;
      ctx.fillStyle = on ? '#d7263d' : 'rgba(255,255,255,0.06)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, cw, h, 10) : ctx.rect(x, y, cw, h); ctx.fill();
      if (!on) { ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1; ctx.stroke(); }
      ctx.fillStyle = on ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.arc(x + 20, y + h / 2, 12, 0, 7); ctx.fill();
      ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(ICO[it.label] || (it.label.startsWith('Nueva partida+') ? '★' : '•'), x + 20, y + h / 2 + 4); ctx.textAlign = 'left';
      const sub = big ? inf : SUBT[it.label] || (it.label.startsWith('Nueva partida+') ? 'Conservas tatuajes y mejoras' : '');
      ctx.font = '800 13px system-ui, sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText(it.label.toUpperCase(), x + 40, y + (sub && (on || big) ? 19 : h / 2 + 5));
      if (sub && (on || big)) { ctx.font = '500 9px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillText(sub, x + 40, y + 33); }
      if (on) { ctx.font = '800 16px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.fillText('›', x + cw - 12, y + h / 2 + 5); ctx.textAlign = 'left'; }
      this.rects.push({ x, y, w: cw, h, i }); y += h + 6; ctx.globalAlpha = 1;
    });
    ctx.font = '500 9px system-ui, sans-serif'; ctx.fillStyle = 'rgba(244,236,242,0.45)'; ctx.textAlign = 'left';
    ctx.fillText('v1.7  ·  ' + (I.lastDevice === 'touch' ? 'toca una pestaña y una opción' : '← → pestañas · ↑ ↓ elegir · ENTER'), x0, H - 12);
  }
};
// red de seguridad: un menú abierto sin partida cargada se dibuja sobre la portada (antes se quedaba colgado)
const baseRender = g.render;
g.render = function (ctx) {
  if (!this.room && (this.state === 'menu' || this.state === 'play' || this.state === 'dialog' || this.state === 'map')) {
    ctx.setTransform(G.S, 0, 0, G.S, 0, 0); G.drawTitleScene(ctx, this.t, false); ctx.fillStyle = 'rgba(6,2,8,0.6)'; ctx.fillRect(0, 0, G.VW, G.VH);
    if (this.menu) { this.menu.opts.noBg = false; this.menu.draw(ctx); } return;
  }
  return baseRender.call(this, ctx);
};
const baseUpd = g.update;
g.update = function (dt) { if (!this.room && this.state !== 'title' && this.state !== 'boot' && this.state !== 'intro' && this.state !== 'credits' && this.state !== 'ending') { if (this.menu) this.menu.update(dt); else this.toTitle(); return; } return baseUpd.call(this, dt); };
const baseTitle = g.toTitle;
g.toTitle = function () { baseTitle.call(this); if (this.menu && !this.menu.modern && this.state === 'title') this.menu = new G.TitleMenu(this.menu.items); };
const baseCards = g.renderCards;
g.renderCards = function (ctx) {
  if (this.state === 'title' && this.menu && this.menu.modern) { G.drawTitleScene(ctx, this.t, false); if (G.drawNoir && !G.lowFx) { } this.menu.drawFull(ctx, this.t); return; }
  if (this.state === 'title' && this.menu) { G.drawTitleScene(ctx, this.t, false); ctx.fillStyle = 'rgba(6,2,8,0.6)'; ctx.fillRect(0, 0, G.VW, G.VH); this.menu.opts.noBg = false; this.menu.draw(ctx); return; }
  return baseCards.call(this, ctx);
};
})();
