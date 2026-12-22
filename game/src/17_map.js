// ECO DE SAL — mapa: ampliar (pellizco, doble toque, − / +), arrastrar y cerrar con ✕
(function () {
'use strict';
const G = globalThis.G, I = G.Input, FONT = G.FONT, FONT_T = G.FONT_T;
const COLS = 23, ROWS = 17, ZMAX = 4, HEAD = 42, R = 15, HIT = 23;

// cx, cy: punto del mapa (0..1) que queda en el centro de la vista; z: ampliación
const M = G.MapView = {
  z: 1, cx: 0.5, cy: 0.5, ptr: {}, moved: false, held: null, lastTap: null,
  open() { this.z = 1; this.cx = this.cy = 0.5; this.ptr = {}; this.moved = false; this.held = null; this.lastTap = null; I.clear(); G.game.state = 'map'; },
  close() { this.ptr = {}; this.held = null; G.Audio.sfx('ui'); G.game.state = 'play'; },
  frame() { const w = G.VW * 0.92, h = G.VH * 0.94; return { x: (G.VW - w) / 2, y: (G.VH - h) / 2, w, h }; },
  view() { const f = this.frame(); return { x: f.x + 8, y: f.y + HEAD, w: f.w - 16, h: f.h - HEAD - 22 }; },
  buttons() { const f = this.frame(), y = f.y + 21; return [{ id: 'out', x: f.x + 24, y }, { id: 'in', x: f.x + 72, y }, { id: 'close', x: f.x + f.w - 24, y }]; },
  buttonAt(p) { return this.buttons().find(b => G.dist(p.x, p.y, b.x, b.y) <= HIT) || null; },
  player() { const g = G.game, p = g.player; return { x: (g.room.x + p.x / (G.CW * G.TILE)) / COLS, y: (g.room.y + p.y / (G.CH * G.TILE)) / ROWS }; },
  clamp() { const h = 0.5 / this.z; this.cx = G.clamp(this.cx, h, 1 - h); this.cy = G.clamp(this.cy, h, 1 - h); },
  at(p) { const v = this.view(); return { x: this.cx + (p.x - v.x - v.w / 2) / (v.w * this.z), y: this.cy + (p.y - v.y - v.h / 2) / (v.h * this.z) }; },
  // deja el punto n del mapa justo debajo del punto p de la pantalla
  pin(n, p) { const v = this.view(); this.cx = n.x - (p.x - v.x - v.w / 2) / (v.w * this.z); this.cy = n.y - (p.y - v.y - v.h / 2) / (v.h * this.z); this.clamp(); },
  zoomAt(z, p) { const n = this.at(p); this.z = G.clamp(z, 1, ZMAX); this.pin(n, p); },
  // botones y teclado: la primera ampliación se centra en donde estás
  step(k) { if (this.z === 1 && k > 1) { const q = this.player(); this.cx = q.x; this.cy = q.y; } this.z = G.clamp(this.z * k, 1, ZMAX); if (this.z < 1.05) this.z = 1; this.clamp(); G.Audio.sfx('ui'); },

  down(id, p) {
    this.ptr[id] = p; const n = Object.keys(this.ptr).length;
    if (n === 1) { this.moved = false; this.start = p; this.held = this.buttonAt(p); } else { this.moved = true; this.held = null; }
  },
  move(id, p) {
    const old = this.ptr[id]; if (!old) return;
    const ids = Object.keys(this.ptr);
    if (ids.length === 1) {
      if (!this.moved && G.dist(p.x, p.y, this.start.x, this.start.y) < 7) return; // temblor del dedo
      this.moved = true; const n = this.at(old); this.ptr[id] = p; if (!this.held) this.pin(n, p); return;
    }
    const other = this.ptr[ids.find(k => k !== String(id))], mid = q => ({ x: (q.x + other.x) / 2, y: (q.y + other.y) / 2 }), len = q => Math.max(20, G.dist(q.x, q.y, other.x, other.y));
    const n = this.at(mid(old)); this.z = G.clamp(this.z * len(p) / len(old), 1, ZMAX); this.ptr[id] = p; this.pin(n, mid(p));
  },
  up(id, p, cancel) {
    if (!this.ptr[id]) return; delete this.ptr[id];
    if (Object.keys(this.ptr).length || cancel) return;
    const b = this.held; this.held = null;
    if (b) { const e = this.buttonAt(p); if (e && e.id === b.id) { if (b.id === 'close') this.close(); else this.step(b.id === 'in' ? 1.6 : 1 / 1.6); } this.lastTap = null; return; }
    if (this.moved) { this.lastTap = null; return; }
    const t = performance.now(), l = this.lastTap;
    if (l && t - l.t < 350 && G.dist(p.x, p.y, l.p.x, l.p.y) < 40) { this.lastTap = null; this.zoomAt(this.z > 1.05 ? 1 : 2.5, p); G.Audio.sfx('ui'); }
    else this.lastTap = { t, p };
  },
  update(dt) {
    while (G.Touch.takeTap()); // los toques los gestionan down/move/up: tocar el mapa no lo cierra
    if (I.pressed('map') || I.pressed('pause') || I.pressed('back') || I.pressed('ok')) { this.close(); return; }
    if (I.pressed('jump')) this.step(this.z >= ZMAX ? 1 / ZMAX : 1.6);
    const s = 0.7 * dt / this.z; this.cx += ((I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0)) * s; this.cy += ((I.down('down') ? 1 : 0) - (I.down('up') ? 1 : 0)) * s; this.clamp();
  }
};

G.drawMap = function (ctx, g, time) {
  const W = G.VW, H = G.VH, s = g.save, f = M.frame(), v = M.view(), z = M.z;
  ctx.fillStyle = 'rgba(6,4,12,0.6)'; ctx.fillRect(0, 0, W, H);
  G.panel(ctx, f.x, f.y, f.w, f.h, 0.95);
  const csx = v.w * z / COLS, csy = v.h * z / ROWS, cs = Math.min(csx, csy), ox = v.x + v.w / 2 - M.cx * v.w * z, oy = v.y + v.h / 2 - M.cy * v.h * z;
  ctx.save(); ctx.beginPath(); ctx.rect(v.x, v.y, v.w, v.h); ctx.clip(); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'center';
  const e = Math.min(2.2, 1 + (z - 1) * 0.4); // las puertas engordan al ampliar
  for (const r of G.world.list) {
    if (!s.visited[r.id]) continue;
    const B = G.BIOMES[r.biome], x = ox + r.x * csx, y = oy + r.y * csy, w = r.w * csx, h = r.h * csy;
    if (x > v.x + v.w || y > v.y + v.h || x + w < v.x || y + h < v.y) continue;
    ctx.fillStyle = G.rgba(B.tile, r.id === g.room.id ? 0.95 : 0.65); ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.strokeStyle = B.top; ctx.lineWidth = 1; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    for (const d of r.doors) {
      ctx.fillStyle = d.link.gate && !s.gates[d.link.key] ? '#ff5a4a' : '#120a14';
      if (d.side === 'L') ctx.fillRect(x - 1, y + d.idx * csy + csy * 0.55, 3 * e, csy * 0.3);
      if (d.side === 'R') ctx.fillRect(x + w + 1 - 3 * e, y + d.idx * csy + csy * 0.55, 3 * e, csy * 0.3);
      if (d.side === 'U') ctx.fillRect(x + d.idx * csx + csx * 0.35, y - 1, csx * 0.3, 3 * e);
      if (d.side === 'D') ctx.fillRect(x + d.idx * csx + csx * 0.35, y + h + 1 - 3 * e, csx * 0.3, 3 * e);
    }
    let icon = null;
    if (r.o.bell) icon = ['◆', '#ffd36b'];
    else if ((r.o.boss || r.o.mini) && !s.flags['b:' + r.id]) icon = ['☠', '#ff6a5a'];
    else if (r.o.item && !s.items[r.id]) icon = r.o.item === 'reach' ? ['✦', '#ffcf5a'] : ['♥', '#ff9ad0'];
    else if (r.o.echo !== undefined && !s.echoes[r.o.echo]) icon = ['◎', '#8ffff0'];
    // con el mapa ampliado cabe el nombre de la sala
    let lines = []; if (z >= 1.8) { ctx.font = '10px ' + FONT; lines = G.wrap(ctx, r.name, w - 14); if (lines.length * 12 + (icon ? 18 : 0) > h - 8 || lines.some(l => ctx.measureText(l).width > w - 10)) lines = []; }
    const is = Math.min(18, Math.max(8, cs * 0.6)), top = y + h / 2 - (lines.length * 12) / 2;
    if (icon) { ctx.fillStyle = icon[1]; ctx.font = 'bold ' + is + 'px ' + FONT; ctx.fillText(icon[0], x + w / 2, lines.length ? top + 4 : y + h / 2 + is * 0.36); }
    ctx.font = '10px ' + FONT; ctx.fillStyle = '#fff7e8'; ctx.strokeStyle = 'rgba(18,10,20,0.75)'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    lines.forEach((l, i) => { const ty = top + 9 + i * 12 + (icon ? 8 : 0); ctx.strokeText(l, x + w / 2, ty); ctx.fillText(l, x + w / 2, ty); });
  }
  // posición
  const q = M.player(), rx = ox + q.x * v.w * z, ry = oy + q.y * v.h * z;
  if (Math.sin(time * 8) > -0.3) { ctx.fillStyle = '#5fe0d0'; ctx.beginPath(); ctx.arc(rx, ry, 4.5 + (z - 1), 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); }
  ctx.restore();
  // cabecera
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd36b'; ctx.font = 'bold 14px ' + FONT_T; ctx.fillText('MAPA DE KAYRA', W / 2, f.y + 18);
  ctx.font = '10px ' + FONT; ctx.fillStyle = '#b9a8cf';
  ctx.fillText(I.lastDevice === 'touch' ? (z > 1 ? 'Arrastra para moverte · dos toques: ver entero' : 'Pellizca o toca dos veces para ampliar') : (z > 1 ? 'Arrastra o usa las flechas para moverte' : 'Rueda del ratón o Espacio para ampliar'), W / 2, f.y + 33);
  for (const b of M.buttons()) {
    const off = (b.id === 'out' && z <= 1) || (b.id === 'in' && z >= ZMAX), on = M.held && M.held.id === b.id;
    ctx.globalAlpha = off ? 0.35 : 1; ctx.fillStyle = on ? 'rgba(255,211,107,0.45)' : 'rgba(255,211,107,0.14)'; ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#fff7d8'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath();
    if (b.id === 'close') { ctx.moveTo(b.x - 5, b.y - 5); ctx.lineTo(b.x + 5, b.y + 5); ctx.moveTo(b.x + 5, b.y - 5); ctx.lineTo(b.x - 5, b.y + 5); }
    else { ctx.moveTo(b.x - 6, b.y); ctx.lineTo(b.x + 6, b.y); if (b.id === 'in') { ctx.moveTo(b.x, b.y - 6); ctx.lineTo(b.x, b.y + 6); } }
    ctx.stroke(); ctx.lineCap = 'butt'; ctx.globalAlpha = 1;
  }
  const ec = Object.keys(s.echoes).length, leg = G.BIOMES[g.room.biome].name + ' — ' + g.room.name + '  ·  Ecos: ' + ec + '/20  ·  ◆ campana  ☠ guardián  ♥ tesoro  ✦ alcance  ◎ eco';
  let fs = 10; ctx.textAlign = 'center'; ctx.fillStyle = '#a99cb8'; ctx.font = fs + 'px ' + FONT; while (fs > 7 && ctx.measureText(leg).width > f.w - 16) { fs -= 0.5; ctx.font = fs + 'px ' + FONT; }
  ctx.fillText(leg, W / 2, f.y + f.h - 8);
};
})();
