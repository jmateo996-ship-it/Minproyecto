// ECO DE SAL — construcción del mundo y generador determinista de salas
(function () {
'use strict';
const G = globalThis.G;
const { CW, CH } = G;

// Tipos de tile
const T = G.TT = { EMPTY: 0, SOLID: 1, PLAT: 2, SPIKE: 3, SILENT: 4, CRYSTAL: 5, CRACK: 6, SALVIVA: 7, SEAL: 8, BARS: 9 };
G.isSolidType = t => t === 1 || t === 5 || t === 6 || t === 7 || t === 8 || t === 9;

G.buildWorld = function () {
  const rooms = {}, list = [];
  for (const d of G.ROOM_DEFS) {
    const r = { id: d[0], biome: d[1], x: d[2], y: d[3], w: d[4], h: d[5], name: d[6], o: d[7] || {}, doors: [] };
    rooms[r.id] = r; list.push(r);
  }
  // celdas
  const cell = {};
  for (const r of list) for (let i = 0; i < r.w; i++) for (let j = 0; j < r.h; j++) {
    const k = (r.x + i) + ',' + (r.y + j);
    if (cell[k]) throw new Error('Solape de salas ' + r.id + ' y ' + cell[k]);
    cell[k] = r.id;
  }
  const links = [];
  for (const [a, b, gate] of G.LINK_DEFS) {
    const A = rooms[a], B = rooms[b];
    if (!A || !B) throw new Error('Enlace con sala inexistente ' + a + '-' + b);
    let found = null;
    // horizontal
    if (A.x + A.w === B.x || B.x + B.w === A.x) {
      const left = A.x < B.x ? A : B, right = left === A ? B : A;
      const y0 = Math.max(A.y, B.y), y1 = Math.min(A.y + A.h, B.y + B.h) - 1;
      if (y0 <= y1) {
        const gy = y1; // banda inferior compartida
        found = { kind: 'h', gy, left: left.id, right: right.id };
      }
    }
    if (!found && (A.y + A.h === B.y || B.y + B.h === A.y)) {
      const top = A.y < B.y ? A : B, bot = top === A ? B : A;
      const x0 = Math.max(A.x, B.x), x1 = Math.min(A.x + A.w, B.x + B.w) - 1;
      if (x0 <= x1) {
        const gx = Math.floor((x0 + x1) / 2);
        found = { kind: 'v', gx, top: top.id, bot: bot.id };
      }
    }
    if (!found) throw new Error('Salas no adyacentes ' + a + '-' + b);
    const key = 'g:' + a + '-' + b;
    const L = { a, b, gate: gate || null, key, ...found };
    links.push(L);
    if (found.kind === 'h') {
      const lr = rooms[found.left], rr = rooms[found.right];
      lr.doors.push({ side: 'R', idx: found.gy - lr.y, to: rr.id, link: L });
      rr.doors.push({ side: 'L', idx: found.gy - rr.y, to: lr.id, link: L });
    } else {
      const tr = rooms[found.top], br = rooms[found.bot];
      tr.doors.push({ side: 'D', idx: found.gx - tr.x, to: br.id, link: L });
      br.doors.push({ side: 'U', idx: found.gx - br.x, to: tr.id, link: L });
    }
  }
  G.world = { rooms, list, links, cell };
  return G.world;
};

G.roomAtCell = (cx, cy) => { const id = G.world.cell[cx + ',' + cy]; return id ? G.world.rooms[id] : null; };

// --------- generador ---------
G.genRoom = function (room) {
  if (room.gen) return room.gen;
  const W = room.w * CW, H = room.h * CH, floorRow = H - 2;
  const t = new Uint8Array(W * H).fill(T.SOLID);
  const res = new Uint8Array(W * H);
  const rnd = G.rng(G.hash(room.id + '#eco'));
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const set = (x, y, v) => { if (inb(x, y)) t[y * W + x] = v; };
  const get = (x, y) => inb(x, y) ? t[y * W + x] : T.SOLID;
  const reserve = (x0, y0, x1, y1) => { for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) res[y * W + x] = 1; };
  const isRes = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (!inb(x, y) || res[y * W + x]) return true; } return false; };
  const gates = []; // {key, x, y, type}
  const gateTile = (x, y, type, key) => { set(x, y, type); gates.push({ x, y, type, key }); };
  const rings = [], doorCells = [];
  const silentType = room.o.silent ? T.SILENT : T.PLAT;
  const isArena = !!(room.o.boss || room.o.mini || room.o.arena);

  for (let y = 1; y < floorRow; y++) for (let x = 1; x < W - 1; x++) set(x, y, T.EMPTY);

  // escalera de plataformas de sentido único desde el suelo hasta la fila objetivo
  function ladder(ax, target, dir, opts) {
    opts = opts || {};
    const span = floorRow - target;
    const n = Math.max(1, Math.ceil(span / 3));
    const step = span / n;
    const rows = [];
    for (let k = 0; k < n; k++) rows.push(Math.round(target + k * step));
    // rows[0] = target (escalón superior)
    let removed = [];
    if (opts.djump) { // quitar escalones bajo el superior hasta crear un hueco > 4.5
      let i = 1; while (i < rows.length && rows[i] - rows[0] <= 4.5) { removed.push(i); i++; }
      if (i < rows.length && rows[i] - rows[0] > 5) { // 5 casillas: imposible con un salto (3,5) y con margen para el doble (6,4)
        const mid = rows[0] + 5; rows.splice(i, 0, mid); removed = removed.filter(r => r < i);
      }
    }
    const ringSet = [];
    if (opts.hook) {
      let i = 1; while (i < rows.length && rows[i] - rows[0] < 12) { removed.push(i); i++; }
      for (let rr = rows[0] + 1; rr < rows[0] + 13 && rr < floorRow - 2; rr += 4) ringSet.push(rr);
    }
    rows.forEach((ry, k) => {
      const px = (k % 2 === 0) ? ax : ax + 4 * dir;
      if (removed.includes(k)) return;
      for (let x = px; x < px + 4; x++) if (x > 0 && x < W - 1 && get(x, ry) === T.EMPTY) set(x, ry, k === 0 && opts.top !== undefined ? opts.top : silentType);
    });
    ringSet.forEach((ry, i) => rings.push({ x: (ax + 2 + (i % 2 ? 3 * dir : 0)) * 32, y: ry * 32 + 16 }));
    const xa = Math.min(ax, ax + 4 * dir), xb = Math.max(ax + 3, ax + 4 * dir + 3);
    reserve(xa - 1, target - 4, xb + 1, floorRow);
  }

  for (const d of room.doors) {
    const gate = d.link.gate, key = d.link.key;
    if (d.side === 'L' || d.side === 'R') {
      const fy = (d.idx + 1) * CH - 2;
      const wx = d.side === 'L' ? 0 : W - 1, dir = d.side === 'L' ? 1 : -1;
      for (let y = fy - 4; y < fy; y++) { set(wx, y, T.EMPTY); doorCells.push({ x: wx, y }); }
      reserve(d.side === 'L' ? 0 : W - 7, fy - 5, d.side === 'L' ? 6 : W - 1, fy + 1);
      if (fy !== floorRow) {
        for (let k = 1; k <= 5; k++) { const x = d.side === 'L' ? k : W - 1 - k; set(x, fy, T.SOLID); set(x, fy + 1, T.SOLID); for (let y = fy - 4; y < fy; y++) set(x, y, T.EMPTY); }
        const ax = d.side === 'L' ? 7 : W - 11;
        ladder(ax, fy, dir);
      }
      if (gate === 'dash') for (let y = fy - 4; y < fy; y++) { gateTile(wx + dir * 2, y, T.CRYSTAL, key); gateTile(wx + dir * 3, y, T.CRYSTAL, key); }
      if (gate === 'deep') for (let y = fy - 4; y < fy; y++) { gateTile(wx + dir, y, T.SALVIVA, key); gateTile(wx + dir * 2, y, T.SALVIVA, key); }
      if (gate === 'key') for (let y = fy - 4; y < fy; y++) gateTile(wx, y, T.SEAL, key);
      if (gate === 'hook' && d.link.a === room.id) {
        const x0 = d.side === 'L' ? 4 : W - 21, x1 = x0 + 16;
        for (let x = x0; x <= x1; x++) { set(x, floorRow, T.SPIKE); for (let y = 1; y < floorRow; y++) if (get(x, y) !== T.EMPTY && y > 2) set(x, y, T.EMPTY); }
        for (let i = 0; i < 4; i++) rings.push({ x: (d.side === 'L' ? x0 + 2 + i * 4.5 : x1 - 2 - i * 4.5) * 32 + 16, y: (floorRow - 5) * 32 });
        reserve(Math.min(x0, x1) - 1, 1, Math.max(x0, x1) + 1, floorRow);
      }
    } else if (d.side === 'U') {
      const ox = d.idx * CW + 10;
      for (let x = ox; x < ox + 3; x++) { set(x, 0, T.EMPTY); doorCells.push({ x, y: 0 }); }
      const dir = (ox + 2 < W / 2) ? 1 : -1;
      ladder(ox, 3, dir, { djump: gate === 'djump', hook: gate === 'hook' });
      reserve(ox - 2, 0, ox + 5, 4);
      if (gate === 'slam') for (let x = ox; x < ox + 3; x++) gateTile(x, 0, T.CRACK, key);
      if (gate === 'deep') for (let x = ox; x < ox + 3; x++) gateTile(x, 0, T.SALVIVA, key);
      if (gate === 'key') for (let x = ox; x < ox + 3; x++) gateTile(x, 0, T.SEAL, key);
    } else if (d.side === 'D') {
      const ox = d.idx * CW + 10;
      for (let x = ox; x < ox + 3; x++) { set(x, floorRow, T.EMPTY); set(x, floorRow + 1, T.EMPTY); doorCells.push({ x, y: H - 1 }); }
      reserve(ox - 3, floorRow - 6, ox + 6, H - 1);
      if (gate === 'slam') for (let x = ox; x < ox + 3; x++) { gateTile(x, floorRow, T.CRACK, key); gateTile(x, floorRow + 1, T.CRACK, key); }
      if (gate === 'deep') for (let x = ox; x < ox + 3; x++) { gateTile(x, floorRow, T.SALVIVA, key); gateTile(x, floorRow + 1, T.SALVIVA, key); }
      if (gate === 'key') for (let x = ox; x < ox + 3; x++) { gateTile(x, floorRow, T.SEAL, key); gateTile(x, floorRow + 1, T.SEAL, key); }
    }
  }

  // zona central reservada para campana / NPC / jefes
  const cx = Math.floor(Math.min(W, CW) / 2) + (room.o.bigbell ? CW : 0);
  if (room.o.bell || room.o.npc || room.o.egg || room.o.bigbell) reserve(cx - 6, floorRow - 6, cx + 6, floorRow);

  if (isArena) {
    // arena: suelo plano y plataformas simétricas
    const n = Math.max(2, room.w);
    for (let i = 0; i < n; i++) {
      const px = Math.round((i + 0.5) * W / n) - 2, py = floorRow - (i % 2 ? 4 : 7) - (room.h > 1 ? 6 : 0);
      if (!isRes(px, py, px + 4, py)) for (let x = px; x < px + 5; x++) set(x, py, T.PLAT);
    }
    if (room.h > 1) for (let i = 0; i < n; i++) {
      const px = Math.round((i + 0.5) * W / n) - 2, py = floorRow - (i % 2 ? 4 : 3);
      if (!isRes(px, py, px + 4, py)) for (let x = px; x < px + 5; x++) set(x, py, T.PLAT);
    }
  } else {
    // montículos en el suelo
    const nm = Math.floor(room.w * 1.6);
    for (let i = 0; i < nm * 3 && i < 60; i++) {
      const w = rnd.int(3, 7), h = rnd.int(1, 3), x = rnd.int(2, W - w - 2);
      if (isRes(x - 1, floorRow - h - 3, x + w, floorRow)) continue;
      for (let xx = x; xx < x + w; xx++) for (let yy = floorRow - h; yy < floorRow; yy++) set(xx, yy, T.SOLID);
      reserve(x - 2, floorRow - h - 3, x + w + 1, floorRow);
      if (i > nm) break;
    }
    // fosos de pinchos (máx 3 de ancho)
    const np = Math.floor(room.w * 1.3);
    for (let i = 0, made = 0; i < 40 && made < np; i++) {
      const w = rnd.int(2, 3), x = rnd.int(3, W - w - 3);
      if (isRes(x - 2, floorRow - 3, x + w + 1, floorRow)) continue;
      for (let xx = x; xx < x + w; xx++) set(xx, floorRow, T.SPIKE);
      reserve(x - 2, floorRow - 4, x + w + 1, floorRow); made++;
    }
    // islas flotantes y plataformas
    const ni = room.w * room.h * 3;
    for (let i = 0, made = 0; i < 80 && made < ni; i++) {
      const w = rnd.int(3, 6), plat = rnd() < 0.55, h = plat ? 1 : rnd.int(1, 2);
      const x = rnd.int(3, W - w - 3), y = rnd.int(4, floorRow - 4);
      if (isRes(x - 2, y - 3, x + w + 1, y + h + 2)) continue;
      let clear = true;
      for (let yy = y - 3; yy <= y + h + 2 && clear; yy++) for (let xx = x - 2; xx <= x + w + 1; xx++) if (get(xx, yy) !== T.EMPTY) { clear = false; break; }
      if (!clear) continue;
      for (let xx = x; xx < x + w; xx++) for (let yy = y; yy < y + h; yy++) set(xx, yy, plat ? (rnd() < 0.3 && room.o.silent ? T.SILENT : T.PLAT) : T.SOLID);
      made++;
    }
    // estalactitas
    for (let i = 0; i < room.w * 4; i++) {
      const x = rnd.int(2, W - 3), h = rnd.int(1, 2);
      if (isRes(x - 1, 0, x + 1, h + 3)) continue;
      for (let yy = 1; yy <= h; yy++) set(x, yy, T.SOLID);
    }
  }

  // lugares donde se puede estar de pie (para colocar cosas)
  const stand = [];
  for (let x = 2; x < W - 2; x++) for (let y = 2; y < floorRow + 1; y++) {
    const b = get(x, y);
    if ((b === T.SOLID || b === T.PLAT) && get(x, y - 1) === T.EMPTY && get(x, y - 2) === T.EMPTY && get(x - 1, y) !== T.SPIKE && get(x + 1, y) !== T.SPIKE && get(x, y - 3) === T.EMPTY)
      stand.push({ x, y, floor: y === floorRow });
  }

  // decoración
  const decor = [];
  for (const st of stand) if (rnd() < (st.floor ? 0.22 : 0.12)) decor.push({ x: st.x * 32 + 16 + rnd.range(-8, 8), y: st.y * 32, k: rnd.int(0, 3), s: rnd.range(0.8, 1.25), hang: 0 });
  for (let x = 2; x < W - 2; x++) for (let y = 1; y < floorRow - 4; y++) {
    if (get(x, y) === T.EMPTY && G.isSolidType(get(x, y - 1)) && get(x, y + 1) === T.EMPTY && rnd() < 0.09) decor.push({ x: x * 32 + 16, y: y * 32, k: rnd.int(0, 2), s: rnd.range(0.7, 1.4), hang: 1 });
  }
  room.gen = { W, H, floorRow, t, gates, rings, stand, doorCells, cx, rnd, decor };
  return room.gen;
};

// --------- comprobador de progresión (sin bloqueos) ---------
G.solveProgression = function () {
  const W = G.world, have = new Set(), reached = new Set(['V1']);
  const can = g => !g || have.has(g === 'key' ? 'key' : g);
  let changed = true, order = [];
  while (changed) {
    changed = false;
    for (const L of W.links) {
      if (!can(L.gate)) continue;
      if (reached.has(L.a) && !reached.has(L.b)) { reached.add(L.b); changed = true; }
      if (reached.has(L.b) && !reached.has(L.a)) { reached.add(L.a); changed = true; }
    }
    for (const id of reached) {
      const r = W.rooms[id];
      if (r.o.reward && !have.has(r.o.reward)) { have.add(r.o.reward); order.push(r.o.reward + '@' + id); changed = true; }
    }
  }
  return { reached: [...reached], have: [...have], order, all: reached.size === W.list.length };
};
})();
