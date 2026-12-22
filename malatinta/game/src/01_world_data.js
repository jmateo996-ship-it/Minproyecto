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
  // Muelle Siete: la calle, de oeste a este, con el faro al final
  ['V1', 'V', 9, 5, 2, 1, 'La Aguja (tu estudio)', { bell: 1, safe: 1, npc: 'tula', story: 'v1' }],
  ['V2', 'V', 11, 5, 3, 1, 'Calle del Ancla', { echo: 0 }],
  ['V3', 'V', 14, 4, 3, 2, 'Plaza de las Grúas', { bell: 1, safe: 1, shop: 1, npc: 'kesh', story: 'v3', bigbell: 1 }],
  ['V4', 'V', 17, 5, 2, 1, 'Mercado de Pescado', { item: 'reach' }],
  ['V5', 'V', 6, 5, 3, 1, 'Callejón de los Gatos', { echo: 1 }],
  ['V6', 'V', 19, 5, 2, 1, 'Almacén de Barriles', { mini: 'badajo', reward: 'dash' }],
  ['V7', 'V', 21, 1, 1, 5, 'El Faro Apagado', { echo: 2 }],
  ['V8', 'V', 11, 4, 3, 1, 'Tejados del Muelle', { item: 'heart' }],
  // Las Cloacas: túneles largos bajo la calle
  ['C1', 'C', 6, 6, 2, 1, 'Rejilla de Desagüe', { bell: 1, safe: 1 }],
  ['C2', 'C', 3, 7, 6, 1, 'Colector Mayor', { echo: 3 }],
  ['C3', 'C', 9, 7, 2, 1, 'Clínica de Sor Nieves', { safe: 1, npc: 'mabu', story: 'c3' }],
  ['C4', 'C', 11, 7, 2, 1, 'Nido de Ratas', { mini: 'grillo', reward: 'bowl' }],
  ['C5', 'C', 13, 7, 4, 1, 'Túnel Oscuro', { echo: 4, silent: 1 }],
  ['C6', 'C', 13, 8, 2, 1, 'Osario de Contrabando', { item: 'reach' }],
  ['C7', 'C', 17, 7, 4, 1, 'Capilla Ahogada', { boss: 'pastor', reward: 'djump' }],
  ['C8', 'C', 3, 8, 2, 1, 'Desagüe Profundo', { echo: 5 }],
  // Cementerio de Barcos: el puerto viejo, al sureste
  ['J1', 'J', 18, 6, 3, 1, 'Varadero', { echo: 6 }],
  ['J2', 'J', 21, 6, 2, 1, 'El Remolcador (bar de La Perla)', { bell: 1, safe: 1, story: 'j2' }],
  ['J3', 'J', 23, 5, 1, 3, 'Mástiles al Viento', { echo: 7 }],
  ['J4', 'J', 21, 7, 2, 1, 'Astillero de las Gemelas', { mini: 'hermanas', reward: 'heart' }],
  ['J5', 'J', 24, 6, 2, 3, 'Cascos Colgantes', { echo: 8 }],
  ['J6', 'J', 24, 4, 2, 2, 'Puente de Mando', { item: 'heart' }],
  ['J7', 'J', 22, 9, 3, 2, 'Proa del Mascarón', { boss: 'reina', reward: 'hook' }],
  ['J8', 'J', 20, 9, 2, 1, 'Dique Seco', { echo: 9 }],
  // Las Azoteas: encima de la plaza
  ['S1', 'S', 14, 2, 1, 2, 'Escalera de Incendios', {}],
  ['S2', 'S', 15, 3, 3, 1, 'Cornisa del Viento', { wind: 1 }],
  ['S3', 'S', 15, 1, 3, 2, 'Mar de Antenas', { echo: 10 }],
  ['S4', 'S', 18, 1, 2, 1, 'Radio Pirata del Chispa', { bell: 1, shop: 1, safe: 1, npc: 'doa', story: 's4' }],
  ['S5', 'S', 18, 2, 2, 1, 'Grúa de las Tenazas', { mini: 'cangrejo', reward: 'heart' }],
  ['S6', 'S', 18, 3, 3, 1, 'Neón Roto', { echo: 11, item: 'reach' }],
  ['S7', 'S', 14, 0, 4, 1, 'Cartel del Hotel Ovidia', { boss: 'pata', reward: 'slam' }],
  ['S8', 'S', 20, 1, 1, 2, 'Ático Sellado', { echo: 12 }],
  // El Matadero: bajo las cloacas, al oeste
  ['E1', 'E', 2, 9, 3, 1, 'Muelle de Carga', {}],
  ['E2', 'E', 5, 9, 3, 2, 'Sala de Despiece', { silent: 1 }],
  ['E3', 'E', 8, 9, 3, 1, 'Tuberías de Sangre', { echo: 13 }],
  ['E4', 'E', 8, 10, 2, 1, 'Cámara de La Perla', { bell: 1, shop: 1, safe: 1, npc: 'kesh', story: 'e4' }],
  ['E5', 'E', 10, 10, 3, 1, 'Pasillo sin Luz', { mini: 'anguila', reward: 'heart' }],
  ['E6', 'E', 11, 9, 2, 1, 'Cámara Frigorífica', { echo: 14, silent: 1 }],
  ['E7', 'E', 5, 11, 5, 1, 'Nave de los Colgados', { boss: 'coro', reward: 'deep' }],
  ['E8', 'E', 10, 11, 2, 2, 'Cámara 9', { echo: 15, story: 'e8', safe: 1, egg: 1 }],
  // Casino Ovidia: la torre del oeste
  ['T1', 'T', 3, 5, 3, 1, 'Puerta de Servicio', {}],
  ['T2', 'T', 3, 3, 2, 2, 'Archivo de Deudas', { echo: 16, silent: 1 }],
  ['T3', 'T', 5, 1, 1, 4, 'Escalera de Fichas', { item: 'heart' }],
  ['T4', 'T', 3, 2, 2, 1, 'Mesa del Crupier', { mini: 'centinela', reward: 'heart' }],
  ['T5', 'T', 1, 3, 2, 1, 'Bodega del Casino', { bell: 1, safe: 1, echo: 18 }],
  ['T6', 'T', 6, 1, 3, 1, 'Sala VIP', { echo: 17 }],
  ['T7', 'T', 1, 1, 4, 1, 'Ático de La Madre', { boss: 'oyama', reward: 'key' }],
  // El Fondo
  ['K1', 'K', 10, 13, 3, 1, 'Compuerta del Fondo', { bell: 1, safe: 1, story: 'k1', echo: 19 }],
  ['K2', 'K', 13, 13, 4, 2, 'El Fondo', { boss: 'campana' }]
];

// [a, b, puerta] — puerta: dash | djump | slam | hook | deep | key
G.LINK_DEFS = [
  ['V1', 'V2'], ['V2', 'V3'], ['V3', 'V4'], ['V4', 'V6'], ['V6', 'V7'], ['V1', 'V5', 'dash'], ['V2', 'V8', 'djump'], ['V3', 'S1', 'hook'], ['V5', 'T1', 'deep'],
  ['V5', 'C1'], ['C1', 'C2'], ['C2', 'C3'], ['C3', 'C4'], ['C4', 'C5'], ['C5', 'C7'], ['C5', 'C6', 'slam'], ['C2', 'C8', 'slam'], ['C7', 'J1', 'djump'],
  ['J1', 'J2'], ['J2', 'J3'], ['J2', 'J4'], ['J3', 'J5'], ['J5', 'J6', 'hook'], ['J5', 'J7'], ['J7', 'J8'],
  ['S1', 'S2'], ['S1', 'S3'], ['S3', 'S4'], ['S4', 'S5'], ['S2', 'S6'], ['S5', 'S6'], ['S3', 'S7'], ['S4', 'S8', 'deep'],
  ['C8', 'E1'], ['E1', 'E2'], ['E2', 'E3'], ['E3', 'E4'], ['E2', 'E4'], ['E4', 'E5'], ['E3', 'E6'], ['E2', 'E7'], ['E7', 'E8'], ['E8', 'K1', 'key'], ['K1', 'K2'],
  ['T1', 'T2'], ['T2', 'T3'], ['T2', 'T4'], ['T2', 'T5'], ['T3', 'T6'], ['T4', 'T7']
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
