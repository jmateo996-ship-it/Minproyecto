// MALA TINTA — datos del mundo: 50 salas, 7 distritos de Puerto Carmín
(function () {
'use strict';
const G = globalThis.G;

G.BIOMES = {
  V: { name: 'Muelle Siete', sub: 'El barrio de las agujas', tier: 1,
    sky: ['#05070d', '#101a2c', '#2a1830'], far: '#141c2c', mid: '#1c2638', fog: 'rgba(255,60,110,0.08)',
    tile: '#3a3f4c', tileDark: '#1c1f28', top: '#8a93a6', edge: '#07080c', accent: '#ff3d6e', spike: '#c8ccd6', plat: '#5a4636', part: 'rain',
    pool: ['crawler', 'crawler', 'flyer', 'hopper'] },
  C: { name: 'Las Cloacas', sub: 'Donde baja todo lo que la ciudad tira', tier: 2,
    sky: ['#020604', '#08160c', '#0f2414'], far: '#0c1e12', mid: '#123018', fog: 'rgba(140,255,90,0.07)',
    tile: '#4a5240', tileDark: '#242a1e', top: '#9aa884', edge: '#0a0c08', accent: '#9dff3a', spike: '#c9d6a6', plat: '#4a3a26', part: 'mote',
    pool: ['crawler', 'hopper', 'spitter', 'shield', 'flyer'] },
  J: { name: 'Cementerio de Barcos', sub: 'Óxido, niebla y gaviotas', tier: 3,
    sky: ['#0e0c0c', '#2c2420', '#5a4a3e'], far: '#2a221e', mid: '#3c302a', fog: 'rgba(220,200,180,0.10)',
    tile: '#6a3c24', tileDark: '#32190e', top: '#c07a4a', edge: '#120806', accent: '#ffb02e', spike: '#d9b08a', plat: '#4a3a30', part: 'mote',
    pool: ['flyer', 'hopper', 'spitter', 'charger', 'crawler'] },
  S: { name: 'Las Azoteas', sub: 'Lluvia de lado, neón y cuchillas', tier: 4,
    sky: ['#04040c', '#14103a', '#3a1450'], far: '#1a1440', mid: '#241a50', fog: 'rgba(120,200,255,0.08)',
    tile: '#2e3446', tileDark: '#151a26', top: '#6ae4ff', edge: '#05060c', accent: '#ff4fd8', spike: '#bfe9ff', plat: '#3a3040', part: 'rain',
    pool: ['charger', 'bomber', 'shield', 'crawler', 'hopper'] },
  E: { name: 'El Matadero', sub: 'Ganchos, frío y azulejos', tier: 5,
    sky: ['#0a0204', '#240a0e', '#3e1216'], far: '#2a0c10', mid: '#3a1216', fog: 'rgba(255,40,40,0.07)',
    tile: '#c9c4b8', tileDark: '#6a6258', top: '#f2eee6', edge: '#1a0a0a', accent: '#ff2a2a', spike: '#e8e2d8', plat: '#5a2a24', part: 'drip',
    pool: ['flyer', 'ghost', 'spitter', 'hopper', 'crawler', 'shield'] },
  T: { name: 'Casino Ovidia', sub: 'La casa siempre cobra', tier: 6,
    sky: ['#050402', '#1a1406', '#3a2a0a'], far: '#1e1808', mid: '#2a2010', fog: 'rgba(255,210,90,0.07)',
    tile: '#1f3a2a', tileDark: '#0c1a12', top: '#d9b44a', edge: '#050806', accent: '#ffd24a', spike: '#f2e2a8', plat: '#5a3a1a', part: 'star',
    pool: ['shield', 'turret', 'ghost', 'charger', 'flyer', 'bomber'] },
  K: { name: 'El Fondo', sub: 'Bajo el puerto, algo respira tinta', tier: 7,
    sky: ['#000003', '#06061a', '#140a2a'], far: '#0a0a1e', mid: '#120c2a', fog: 'rgba(120,60,255,0.10)',
    tile: '#1a1630', tileDark: '#0a0816', top: '#7a5aff', edge: '#020106', accent: '#b07aff', spike: '#c8b8ff', plat: '#2a1a40', part: 'bubble',
    pool: ['ghost', 'shield', 'flyer', 'charger', 'spitter', 'turret'] }
};

// [id, bioma, x, y, w, h, nombre, opciones]
// opciones: bell (farola de descanso), shop, npc, story, item ('heart'|'bowl'|'reach'), echo (índice de recuerdo de Teo), boss/mini (tipo), reward, safe, silent
G.ROOM_DEFS = [
  ['V1', 'V', 6, 5, 2, 1, 'La Aguja (tu estudio)', { bell: 1, start: 1, safe: 1, npc: 'tula', story: 'v1' }],
  ['V2', 'V', 8, 5, 2, 1, 'Calle del Ancla', { echo: 0 }],
  ['V3', 'V', 10, 4, 3, 2, 'Plaza de las Grúas', { bell: 1, shop: 1, safe: 1, npc: 'kesh', story: 'v3', bigbell: 1 }],
  ['V4', 'V', 13, 5, 2, 1, 'Mercado de Pescado', { item: 'reach' }],
  ['V5', 'V', 10, 3, 2, 1, 'Tejados del Muelle', {}],
  ['V6', 'V', 8, 6, 2, 1, 'Almacén de Barriles', { mini: 'badajo', reward: 'dash' }],
  ['V7', 'V', 6, 6, 2, 2, 'Pozo de Amarre', { echo: 1 }],
  ['V8', 'V', 11, 6, 2, 1, 'Aljibe Inundado', { item: 'heart' }],
  ['V9', 'V', 12, 3, 1, 1, 'El Faro Apagado', { echo: 2, safe: 1 }],

  ['C1', 'C', 6, 8, 2, 1, 'Rejilla de Desagüe', {}],
  ['C2', 'C', 3, 8, 3, 1, 'Colector Mayor', { item: 'reach' }],
  ['C3', 'C', 0, 8, 3, 2, 'Clínica de Sor Nieves', { bell: 1, shop: 1, safe: 1, npc: 'mabu', story: 'c3', echo: 3 }],
  ['C4', 'C', 3, 9, 2, 1, 'Nido de Ratas', { mini: 'grillo', reward: 'bowl' }],
  ['C5', 'C', 5, 9, 3, 2, 'Túnel Oscuro', { silent: 1, echo: 4 }],
  ['C6', 'C', 0, 10, 3, 1, 'Osario de Contrabando', { echo: 5 }],
  ['C7', 'C', 3, 11, 4, 1, 'Capilla Ahogada', { boss: 'pastor', reward: 'djump' }],
  ['C8', 'C', 1, 11, 2, 1, 'Grieta del Colector', { item: 'heart' }],

  ['J1', 'J', 13, 3, 2, 1, 'Varadero', { item: 'reach' }],
  ['J2', 'J', 15, 2, 2, 2, 'El Remolcador (bar de La Perla)', { bell: 1, safe: 1, npc: 'kesh', story: 'j2' }],
  ['J3', 'J', 13, 1, 2, 2, 'Mástiles al Viento', { silent: 1, echo: 6 }],
  ['J4', 'J', 17, 2, 2, 1, 'Astillero de las Gemelas', { mini: 'hermanas', reward: 'heart' }],
  ['J5', 'J', 17, 3, 3, 1, 'Cascos Colgantes', { echo: 7 }],
  ['J6', 'J', 13, 0, 3, 1, 'Puente de Mando', { item: 'heart' }],
  ['J7', 'J', 19, 1, 3, 2, 'Proa del Mascarón', { boss: 'reina', reward: 'slam' }],
  ['J8', 'J', 20, 3, 2, 1, 'Dique Seco', { echo: 8 }],

  ['S1', 'S', 13, 6, 3, 1, 'Escalera de Incendios', { echo: 9 }],
  ['S2', 'S', 16, 6, 2, 2, 'Cornisa del Viento', { wind: 1 }],
  ['S3', 'S', 18, 7, 4, 1, 'Mar de Antenas', { wind: 1, echo: 10 }],
  ['S4', 'S', 16, 8, 2, 1, 'Radio Pirata del Chispa', { bell: 1, shop: 1, safe: 1, npc: 'doa', story: 's4' }],
  ['S5', 'S', 18, 8, 2, 1, 'Grúa de las Tenazas', { mini: 'cangrejo', reward: 'bowl' }],
  ['S6', 'S', 20, 8, 3, 2, 'Neón Roto', { echo: 11, wind: 1 }],
  ['S7', 'S', 17, 10, 4, 1, 'Cartel del Hotel Ovidia', { boss: 'pata', reward: 'hook' }],
  ['S8', 'S', 14, 8, 2, 2, 'Ático Sellado', { item: 'heart' }],

  ['E1', 'E', 14, 10, 3, 1, 'Muelle de Carga', {}],
  ['E2', 'E', 11, 10, 3, 2, 'Sala de Despiece', { silent: 1 }],
  ['E3', 'E', 8, 10, 3, 1, 'Tuberías de Sangre', { echo: 12 }],
  ['E4', 'E', 8, 11, 3, 2, 'Cámara de La Perla', { bell: 1, shop: 1, safe: 1, npc: 'kesh', story: 'e4', echo: 13 }],
  ['E5', 'E', 11, 12, 3, 1, 'Pasillo sin Luz', { mini: 'anguila', reward: 'heart' }],
  ['E6', 'E', 14, 11, 3, 2, 'Cámara Frigorífica', { echo: 14, silent: 1 }],
  ['E7', 'E', 10, 13, 5, 1, 'Nave de los Colgados', { boss: 'coro', reward: 'deep' }],
  ['E8', 'E', 8, 13, 2, 2, 'Cámara 9', { echo: 15, story: 'e8', safe: 1, egg: 1 }],

  ['T1', 'T', 10, 2, 2, 1, 'Puerta de Servicio', {}],
  ['T2', 'T', 8, 1, 2, 2, 'Archivo de Deudas', { echo: 16, silent: 1 }],
  ['T3', 'T', 10, 0, 2, 2, 'Escalera de Fichas', { item: 'heart' }],
  ['T4', 'T', 6, 1, 2, 1, 'Mesa del Crupier', { mini: 'centinela', reward: 'heart' }],
  ['T5', 'T', 6, 2, 2, 1, 'Bodega del Casino', { bell: 1, safe: 1, echo: 18 }],
  ['T6', 'T', 7, 0, 3, 1, 'Sala VIP', { echo: 17 }],
  ['T7', 'T', 3, 0, 4, 1, 'Ático de La Madre', { boss: 'oyama', reward: 'key' }],

  ['K1', 'K', 8, 15, 3, 1, 'Compuerta del Fondo', { bell: 1, safe: 1, story: 'k1', echo: 19 }],
  ['K2', 'K', 11, 15, 4, 2, 'El Fondo', { boss: 'campana' }]
];

// [a, b, puerta] — puerta: dash | djump | slam | hook | deep | key
G.LINK_DEFS = [
  ['V1', 'V2'], ['V2', 'V3'], ['V3', 'V4'], ['V3', 'V5', 'djump'], ['V2', 'V6'], ['V1', 'V7', 'slam'], ['V6', 'V7', 'dash'],
  ['V3', 'V8', 'slam'], ['V5', 'V9'], ['V5', 'T1', 'deep'], ['V9', 'J1'], ['V4', 'S1', 'slam'], ['V7', 'C1'],
  ['C1', 'C2'], ['C2', 'C3'], ['C2', 'C4'], ['C4', 'C5'], ['C3', 'C6'], ['C5', 'C7'], ['C6', 'C8', 'slam'], ['C1', 'C5', 'slam'], ['C5', 'E3', 'deep'],
  ['J1', 'J2'], ['J1', 'J3'], ['J3', 'J6', 'hook'], ['J2', 'J4'], ['J2', 'J5'], ['J4', 'J7'], ['J5', 'J8'], ['J7', 'J8'],
  ['S1', 'S2'], ['S2', 'S3'], ['S2', 'S4'], ['S4', 'S5'], ['S5', 'S6'], ['S3', 'S6'], ['S6', 'S7'], ['S4', 'S8', 'deep'], ['S7', 'E1', 'hook'],
  ['E1', 'E2'], ['E1', 'E6'], ['E2', 'E3'], ['E3', 'E4'], ['E2', 'E5'], ['E4', 'E5'], ['E5', 'E7'], ['E6', 'E7'], ['E7', 'E8'], ['E8', 'K1', 'key'], ['K1', 'K2'],
  ['T1', 'T2'], ['T1', 'T3'], ['T2', 'T5'], ['T5', 'T4'], ['T4', 'T7'], ['T3', 'T6'], ['T2', 'T6']
];

G.ABILITY_INFO = {
  dash: { name: 'GOLONDRINA', desc: 'Tatuaje en el cuello. Pulsa DASH para lanzarte en picado. Atraviesa el cristal de neón.' },
  djump: { name: 'ESTRELLA NÁUTICA', desc: 'Vuelve a saltar en el aire. La estrella siempre te lleva a casa.' },
  slam: { name: 'ANCLA', desc: 'En el aire: ABAJO + DASH. Caes como un ancla y revientas suelos podridos.' },
  hook: { name: 'CABO DE AMARRE', desc: 'Pulsa GANCHO cerca de una argolla y la cuerda tatuada te lanza hacia ella.' },
  deep: { name: 'OJO ABIERTO', desc: 'Tu MIRADA ahora disuelve los muros de tinta seca.' },
  key: { name: 'CORAZÓN Y PUÑAL', desc: 'El tatuaje que llevaba Teo. Abre la compuerta de El Fondo.' },
  heart: { name: 'CICATRIZ', desc: '+1 de vida máxima. Lo que no te mata, te marca.' },
  bowl: { name: 'TINTERO', desc: 'Tu tinta se recarga más rápido.' },
  reach: { name: 'TRAMO DE CADENA', desc: 'Tu cadena se alarga: el golpe llega más lejos.' }
};
})();
