// ECO DE SAL — núcleos sonoros, enemigos de élite y desafíos opcionales de las campanas
(function () {
'use strict';
const G = globalThis.G, TILE = G.TILE, WAVES = 3;
const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') + '.' + Math.floor(s * 10 % 10);

// ---------- élites: más duros y rápidos; sueltan mucha sal y curan un punto ----------
const K = 1.25;
class Elite extends G.Enemy {
  constructor(type, x, y, biome) {
    super(type, x, y, biome); const b = this.y + this.h, c = this.x + this.w / 2;
    this.elite = true; this.w0 = this.w; this.h0 = this.h; this.w *= K; this.h *= K; this.x = this.homeX = c - this.w / 2; this.y = this.homeY = b - this.h;
    this.hp = this.maxHp = Math.round(this.hp * 2.4); this.sp *= 1.2;
  }
  die() {
    super.die(); const g = G.game, p = g.player, x = this.x + this.w / 2, y = this.y + this.h / 2;
    g.dropSalt(x, y, (this.c.salt + this.tier) * 3); p.hp = Math.min(g.save.maxHp, p.hp + 1); p.gainRes(30);
    G.FX.burst(x, y, 24, '#ffd36b', 320, { glow: 'rgba(255,211,107,1)' }); G.FX.ring(x, y, 6, 90, 'rgba(255,211,107,1)', 0.5, 4); G.FX.text(p.x + 8, p.y - 12, '+1', '#9fffe0');
    g.stats.elites = (g.stats.elites || 0) + 1;
  }
  draw(ctx, time) { // el mismo dibujo, más grande y con halo dorado
    const { x, y, w, h } = this, cx = x + w / 2, by = y + h;
    G.glow(ctx, cx, y + h / 2, Math.max(w, h) * 1.3, 'rgba(255,200,80,1)', 0.45 + 0.15 * Math.sin(time * 4));
    ctx.save(); ctx.translate(cx, by); ctx.scale(K, K); this.w = this.w0; this.h = this.h0; this.x = -this.w0 / 2; this.y = -this.h0;
    super.draw(ctx, time); this.x = x; this.y = y; this.w = w; this.h = h; ctx.restore();
    if (this.hp < this.maxHp) { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(cx - 19, y - 14, 38, 5); ctx.fillStyle = '#ffd36b'; ctx.fillRect(cx - 18, y - 13, 36 * Math.max(0, this.hp) / this.maxHp, 3); }
  }
}
G.Elite = Elite;
G.eliteChance = 0.3; // probabilidad de que una sala tenga un élite (uno como mucho)
G.rollElite = function (g, r) {
  if (!g.save.ab.dash || Math.random() >= G.eliteChance) return; // no aparecen hasta vencer al primer guardián
  const P = G.Phys, ok = g.enemies.filter(e => { // con sitio alrededor: el élite es más grande
    const x0 = Math.floor((e.x - 8) / TILE), x1 = Math.floor((e.x + e.w + 8) / TILE), y0 = Math.floor((e.y - 14) / TILE), y1 = Math.floor((e.y + e.h - 2) / TILE);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (P.solid(r, x, y)) return false; return true;
  });
  if (!ok.length) return;
  const e = ok[Math.floor(Math.random() * ok.length)];
  g.enemies[g.enemies.indexOf(e)] = new Elite(e.type, e.x + e.w / 2, e.y + e.h, e.biome);
};

// ---------- desafíos: oleadas por zona y jefes a contrarreloj ----------
const arenas = {};
const arena = (bio, home) => { // sala cerrada de dos pantallas, fuera del mapa
  const r = arenas[bio] || (arenas[bio] = { id: '~' + bio, biome: bio, w: 2, h: 1, name: 'Desafío', o: { arena: 1, safe: 1 }, doors: [], trial: 1 });
  r.x = home.x; r.y = home.y; return r;
};
const T = G.Trials = {
  fmt, WAVES,
  best: k => { const b = G.game.save.best; return b && b[k]; },
  // zonas y jefes disponibles según lo descubierto (y lo comprado)
  zones() { const g = G.game, s = g.save; return Object.keys(G.BIOMES).filter(b => G.world.list.some(r => r.biome === b && s.visited[r.id] && !G.Store.locked(r.id))); },
  bosses() { const s = G.game.save; return G.world.list.filter(r => (r.o.boss || r.o.mini) && !G.Store.locked(r.id) && (s.flags['b:' + r.id] || (r.id === 'K2' && s.cleared))); },
  prize: b => 40 + G.BIOMES[b].tier * 20,
  begin(room, t) {
    const g = G.game; g.menu = null; g.state = 'play'; G.Input.clear(); g.timers = []; t.t = 0;
    g.trial = t; g.loadRoom(room); // loadRoom respeta el desafío en marcha
    const gen = g.room.gen, spot = gen.stand.filter(s => s.floor && s.x > 4).sort((a, b) => a.x - b.x)[0] || gen.stand[0], p = g.player;
    p.place(spot.x * TILE + 8, spot.y * TILE - p.h - 1); p.vx = p.vy = 0; p.dead = false; p.hp = g.save.maxHp; p.lastSafe = { x: p.x, y: p.y }; p.iT = 1; g.fade = 1; g.snapCam();
  },
  waves(bio) { this.begin(arena(bio, G.game.room), { kind: 'waves', bio, key: 'w' + bio, wave: 0, wait: 1.2 }); },
  boss(id) { const r = G.world.rooms[id]; this.begin(id, { kind: 'boss', key: 'b' + id }); G.game.pendingBoss = r.o.boss || r.o.mini; },
  spawn(t) {
    const g = G.game, r = g.room, gen = r.gen, B = G.BIOMES[t.bio], P = G.Phys, p = g.player, n = 2 + t.wave;
    const far = gen.stand.filter(s => s.floor && Math.abs(s.x * TILE - p.x) > 170);
    for (let i = 0; i < n; i++) {
      const type = B.pool[Math.floor(Math.random() * B.pool.length)], s = far[Math.floor(Math.random() * far.length)] || gen.stand[0], C = t.wave === WAVES && i === 0 ? Elite : G.Enemy;
      const e = new C(type, s.x * TILE + 16, s.y * TILE - (G.ENEMY_CFG[type].fly ? 90 : 0), t.bio); e.stun = 0.6; g.enemies.push(e);
      G.FX.ring(e.x + e.w / 2, e.y + e.h / 2, 40, 6, G.rgba(B.accent, 1), 0.5, 3);
    }
    G.Audio.sfx('roar'); g.banner = { title: 'Oleada ' + t.wave + '/' + WAVES, sub: B.name, t: 0, dur: 1.6 };
  },
  update(dt) {
    const g = G.game, t = g.trial, p = g.player; if (!t || t.done || p.dead) return;
    if (t.kind === 'boss') { if (g.boss && g.bossShown) t.t += dt; return; }
    if (t.wave) t.t += dt;
    if (g.enemies.some(e => e.alive)) return;
    if (t.wave >= WAVES) { this.win(); return; }
    if ((t.wait -= dt) <= 0) { t.wave++; t.wait = 1; this.spawn(t); }
  },
  win() {
    const g = G.game, s = g.save, t = g.trial; if (!t || t.done) return; t.done = true;
    const B = s.best || (s.best = {}), old = B[t.key], secs = Math.round(t.t * 10) / 10, rec = old === undefined || secs < old; if (rec) B[t.key] = secs;
    let sub = 'Tiempo: ' + fmt(secs) + (old !== undefined && !rec ? ' · Récord: ' + fmt(old) : '');
    if (old === undefined) { const n = t.kind === 'waves' ? this.prize(t.bio) : 60; s.salt += n; sub += ' · Premio: ' + n + ' ◆'; }
    g.shots = []; g.zones = []; g.player.iT = 6; G.Audio.sfx('ability'); G.FX.flash = 0.4; G.FX.flashCol = '#ffe9a0';
    g.writeSave(); g.showToast(old !== undefined && rec ? '¡Nuevo récord!' : '¡Desafío superado!', sub, 4);
    g.later(2.6, () => { g.respawnAtBell(); if (!s.flags.retos && Object.keys(G.BIOMES).every(b => B['w' + b] !== undefined)) { s.flags.retos = 1; g.grant('heart'); g.writeSave(); } });
  },
  hud(ctx) {
    const t = G.game.trial; if (!t) return; const x = G.VW / 2, y = t.kind === 'boss' ? 48 : 22, S = fmt(t.t);
    ctx.textAlign = 'center'; ctx.font = 'bold 14px ' + G.FONT_T; ctx.fillStyle = '#000'; ctx.fillText(S, x + 1, y + 1); ctx.fillStyle = t.done ? '#9fffe0' : '#ffd36b'; ctx.fillText(S, x, y);
    if (t.kind === 'waves' && t.wave) { ctx.font = '11px ' + G.FONT; ctx.fillStyle = '#fff'; ctx.fillText('Oleada ' + t.wave + '/' + WAVES, x, y + 15); }
  }
};

// ---------- menús de la campana ----------
const g = G.game, back = () => g.restMenu();
g.clapperMenu = function () {
  const s = this.save, cur = () => this.player.clap();
  const items = Object.keys(G.CLAPPERS).map(id => { const c = G.CLAPPERS[id], has = G.hasClapper(id);
    return { label: has ? c.name : '— ??? —', disabled: !has, right: () => has && cur() === c ? 'PUESTO' : '', sub: has ? c.why : 'Lo guarda un guardián: ' + G.world.rooms[c.from].name, action: () => { s.clap = id; G.Audio.sfx('pickup'); this.writeSave(); } }; });
  this.menu = new G.Menu('Núcleos sonoros', items, { back, w: 440, ih: 44, footer: 'Cambia de núcleo cuando quieras en cualquier campana' });
  this.menu.sel = Math.max(0, Object.values(G.CLAPPERS).indexOf(cur())); this.state = 'menu';
};
g.trialsMenu = function (sel) {
  const mark = k => { const b = T.best(k); return b === undefined ? '' : '★ ' + fmt(b); };
  const items = T.zones().map(b => ({ label: 'Oleadas: ' + G.BIOMES[b].name, right: mark('w' + b) || '◆ ' + T.prize(b), action: () => T.waves(b) }))
    .concat(T.bosses().map(r => ({ label: G.BOSS_TITLES[r.o.boss || r.o.mini][0], right: mark('b' + r.id) || '◆ 60', action: () => T.boss(r.id) })));
  this.menu = new G.Menu('Desafíos', items, { back, w: 440, ih: 28, footer: 'Contrarreloj y sin perder sal. Supera las oleadas de todas las zonas y ganarás un punto de vida' });
  this.menu.sel = sel || 0; this.state = 'menu';
};
})();
