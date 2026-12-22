// MALA TINTA — construcción del mundo y generador determinista de salas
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
  const rnd = G.rng(G.hash(room.id + '#tinta'));
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const set = (x, y, v) => { if (inb(x, y)) t[y * W + x] = v; };
  const get = (x, y) => inb(x, y) ? t[y * W + x] : T.SOLID;
  const reserve = (x0, y0, x1, y1) => { for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) res[y * W + x] = 1; };
  const isRes = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (!inb(x, y) || res[y * W + x]) return true; } return false; };
  const gates = []; // {key, x, y, type}
  const gateTile = (x, y, type, key) => { set(x, y, type); gates.push({ x, y, type, key }); };
  const rings = [], doorCells = [];
  const silentType = room.o.silent ? T.SILENT : T.PLAT;
  const isArena = !!(room.o.boss || room.o.mini);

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
      if (i < rows.length && rows[i] - rows[0] > 7) { // hueco demasiado grande: reponer uno
        const mid = rows[0] + 6; rows.splice(i, 0, mid); removed = removed.filter(r => r < i);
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

  // ---- arquitectura de Puerto Carmín (cada distrito construye lo suyo) ----
  const B = room.biome;
  const fill = (x0, y0, x1, y1, v) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x > 0 && x < W - 1 && y > 0 && y <= floorRow) set(x, y, v); };
  const empty = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!inb(x, y) || get(x, y) !== T.EMPTY) return false; return true; };
  const can = (x0, y0, x1, y1) => x0 > 0 && x1 < W - 1 && y0 > 0 && !isRes(x0, y0, x1, y1) && empty(x0, y0, x1, y1);
  const plat = (x0, x1, y) => { for (let x = x0; x <= x1; x++) if (get(x, y) === T.EMPTY) set(x, y, room.o.silent && rnd() < 0.35 ? T.SILENT : T.PLAT); };
  // escalera de incendios: balcones alternos (izq./dcha.) subiendo de 3 en 3
  function fireEscape(x0, top) {
    let left = rnd() < 0.5;
    for (let y = floorRow - 3; y >= top; y -= 3) {
      const a = left ? x0 : x0 + 9, b = a + 6;
      if (!isRes(a, y - 2, b, y) && empty(a, y - 2, b, y)) { plat(a, b, y); if (top > floorRow - 8) reserve(a - 1, y - 3, b + 1, floorRow); }
      left = !left;
    }
  }
  if (isArena) {
    // arena: suelo despejado; palcos laterales y una pasarela central alta
    const tiers = room.h > 1 ? [4, 8, 12, 16] : [4, 8];
    for (const [k, dy] of tiers.entries()) {
      const y = floorRow - dy; if (y < 3) continue;
      const w = 6, xs = k % 2 ? [Math.floor(W / 2) - 4] : [3, W - 3 - w];
      for (const x of xs) if (!isRes(x, y, x + w, y)) plat(x, x + (k % 2 ? 8 : w), y);
    }
  } else {
    // 1) suelo y techo propios del distrito
    if (B === 'S') { // azoteas: edificios de distinta altura y huecos al vacío
      let x = 1, h = 0;
      while (x < W - 2) {
        const x1 = Math.min(W - 2, x + rnd.int(5, 9) - 1); let nh = G.clamp(h + rnd.int(-2, 2), 0, 3);
        if (isRes(x, floorRow - 4, x1, floorRow - 1)) nh = 0;
        if (nh) fill(x, floorRow - nh, x1, floorRow - 1, T.SOLID);
        x = x1 + 1; h = nh;
        if (x < W - 5 && rnd() < 0.65 && !isRes(x - 1, floorRow - 4, x + 3, floorRow)) {
          const gw = rnd.int(2, 3); for (let k = 0; k < gw; k++) set(x + k, floorRow, T.SPIKE); x += gw; h = Math.min(h, 1);
        }
      }
    }
    if ((B === 'C' || B === 'K') && room.h === 1) { // techo bajo de túnel / de carne de la Bestia
      for (let x = 1; x < W - 1; x++) { const d = B === 'C' ? 3 : 2 + ((x * 7) % 5 === 0 ? 2 : 0); for (let y = 1; y <= d; y++) if (!isRes(x, y, x, y)) set(x, y, T.SOLID); }
    }
    if (room.h === 1 && B !== 'C') for (let i = 0; i < room.w; i++) if (rnd() < 0.6) fireEscape(i * CW + 3 + rnd.int(0, 5), floorRow - 6);
    // 2) estructuras a lo largo del suelo
    let x = 3;
    while (x < W - 6) {
      const r = rnd(); let w = 0;
      const ok = (w2, h2) => can(x - 1, floorRow - h2, x + w2, floorRow - 1) && !isRes(x - 1, floorRow, x + w2, floorRow);
      if (B === 'V') {
        if (r < 0.3 && ok(6, 4)) { w = 6; fill(x, floorRow - 1, x + 1, floorRow - 1, T.SOLID); fill(x + 2, floorRow - 2, x + 3, floorRow - 1, T.SOLID); fill(x + 4, floorRow - 3, x + 5, floorRow - 1, T.SOLID); } // cajas en escalera
        else if (r < 0.5 && ok(6, 3)) { w = 6; fill(x, floorRow - 2, x + 5, floorRow - 1, T.SOLID); } // contenedor
        else if (r < 0.75 && ok(3, 1)) { w = 3; fill(x, floorRow, x + 2, floorRow, T.SPIKE); } // hueco al agua del muelle
        else if (ok(6, 4)) { w = 6; plat(x, x + 5, floorRow - 3); fill(x, floorRow - 1, x, floorRow - 1, T.SOLID); } // toldo y bolardo
      } else if (B === 'C') {
        if (r < 0.35 && ok(3, 1)) { w = 3; fill(x, floorRow, x + 2, floorRow, T.SPIKE); } // canal de ácido
        else if (r < 0.6 && ok(7, 3)) { w = 7; fill(x, floorRow - 2, x + 6, floorRow - 1, T.SOLID); } // andén elevado
        else if (ok(8, 4)) { w = 8; plat(x, x + 7, floorRow - 3); fill(x + 3, floorRow - 1, x + 4, floorRow - 1, T.SOLID); } // tubería con válvula
      } else if (B === 'J') {
        if (r < 0.45 && ok(9, 4)) { // casco varado en escalón y aparejo encima
          w = 9; fill(x, floorRow - 1, x + 8, floorRow - 1, T.SOLID); fill(x + 1, floorRow - 2, x + 7, floorRow - 2, T.SOLID); fill(x + 2, floorRow - 3, x + 6, floorRow - 3, T.SOLID);
          if (floorRow - 10 > 2 && empty(x + 1, floorRow - 10, x + 7, floorRow - 4) && !isRes(x + 1, floorRow - 10, x + 7, floorRow - 4)) { fill(x + 4, floorRow - 10, x + 4, floorRow - 7, T.SOLID); plat(x + 1, x + 7, floorRow - 6); plat(x + 2, x + 6, floorRow - 9); }
        } else if (r < 0.75 && ok(2, 1)) { w = 2; fill(x, floorRow, x + 1, floorRow, T.SPIKE); } // agua entre cascos
        else if (ok(4, 2)) { w = 4; fill(x, floorRow - 1, x + 3, floorRow - 1, T.SOLID); } // pila de tablones
      } else if (B === 'S') {
        const roof = (() => { let y = floorRow; while (y > 2 && G.isSolidType(get(x + 1, y - 1))) y--; return y; })();
        if (roof === floorRow && get(x + 1, floorRow) === T.SPIKE) { x++; continue; }
        if (r < 0.35 && can(x, roof - 3, x + 3, roof - 1) && G.isSolidType(get(x, roof)) && G.isSolidType(get(x + 3, roof))) { w = 4; fill(x, roof - 2, x + 3, roof - 2, T.SOLID); fill(x, roof - 1, x, roof - 1, T.SOLID); fill(x + 3, roof - 1, x + 3, roof - 1, T.SOLID); } // depósito de agua
        else if (r < 0.7 && can(x, roof - 4, x + 6, roof - 3)) { w = 7; plat(x, x + 6, roof - 3); } // cartel publicitario
        else w = 2;
      } else if (B === 'E') {
        if (r < 0.45 && ok(12, 6)) { w = 12; fill(x, floorRow - 2, x + 1, floorRow - 1, T.SOLID); plat(x, x + 11, floorRow - 5); } // altillo con cajas
        else if (r < 0.7 && ok(4, 4)) { w = 4; fill(x, floorRow - 3, x + 3, floorRow - 1, T.SOLID); fill(x - 2 < 1 ? x : x - 2, floorRow - 1, x - 1, floorRow - 1, T.SOLID); } // cámara de frío con escalón
        else if (ok(2, 1)) { w = 2; fill(x, floorRow, x + 1, floorRow, T.SPIKE); } // desagüe de sangre
      } else if (B === 'T') {
        if (r < 0.35 && ok(4, 2)) { w = 4; fill(x, floorRow - 1, x + 3, floorRow - 1, T.SOLID); } // mesa de juego
        else if (r < 0.7 && ok(10, 7)) { w = 10; plat(x, x + 5, floorRow - 3); plat(x + 4, x + 9, floorRow - 6); } // palcos
        else if (ok(5, 3)) { w = 5; fill(x, floorRow - 2, x, floorRow - 1, T.SOLID); fill(x + 2, floorRow - 2, x + 2, floorRow - 1, T.SOLID); fill(x + 4, floorRow - 2, x + 4, floorRow - 1, T.SOLID); } // tragaperras
      } else { // K
        if (r < 0.4 && ok(3, 1)) { w = 3; fill(x, floorRow, x + 2, floorRow, T.SPIKE); } // charco de tinta
        else if (ok(8, 5)) { w = 8; fill(x, floorRow - 3, x + 1, floorRow - 1, T.SOLID); fill(x + 6, floorRow - 3, x + 7, floorRow - 1, T.SOLID); plat(x + 2, x + 5, floorRow - 4); } // costillas con puente
      }
      if (w) reserve(x - 1, floorRow - 6, x + w, floorRow);
      x += Math.max(w, 1) + rnd.int(1, 4);
    }
    // 3) en salas altas: escaleras de incendios / balcones por cada columna de celdas
    if (room.h > 1) for (let i = 0; i < room.w; i++) fireEscape(i * CW + 4 + rnd.int(0, 3), 4);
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
