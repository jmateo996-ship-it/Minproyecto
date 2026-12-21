// ECO DE SAL — datos del mundo: 50 salas, 7 biomas
(function () {
'use strict';
const G = globalThis.G;

G.BIOMES = {
  V: { name: 'Velasal', sub: 'Barrio de las Campanas', tier: 1,
    sky: ['#2b1b3a', '#7a3b52', '#e7895b'], far: '#4a2a44', mid: '#6b3a40', fog: 'rgba(255,170,110,0.10)',
    tile: '#b9784c', tileDark: '#6e3f2c', top: '#f3d39b', edge: '#3a1d1c', accent: '#ffd36b', spike: '#e8c36a', plat: '#8a5a3a', part: 'ember',
    pool: ['crawler', 'crawler', 'flyer', 'hopper'] },
  C: { name: 'Las Costillas Hundidas', sub: 'Hogar de los Sordos', tier: 2,
    sky: ['#03070c', '#0b1d26', '#13333a'], far: '#0e2a31', mid: '#173d42', fog: 'rgba(95,242,214,0.07)',
    tile: '#b8ae96', tileDark: '#5d5747', top: '#efe8d2', edge: '#1c1a16', accent: '#5ff2d6', spike: '#e9e2c8', plat: '#7c7462', part: 'mote',
    pool: ['crawler', 'hopper', 'spitter', 'shield', 'flyer'] },
  J: { name: 'Jardines de Liquen', sub: 'Sobre el caparazón', tier: 3,
    sky: ['#0d2840', '#1d6a72', '#9fe8c6'], far: '#1c5560', mid: '#24705e', fog: 'rgba(160,255,200,0.08)',
    tile: '#4c6b52', tileDark: '#26382c', top: '#8fe38a', edge: '#102016', accent: '#ff7ab8', spike: '#c45a9a', plat: '#5d4a3a', part: 'spore',
    pool: ['flyer', 'hopper', 'spitter', 'charger', 'crawler'] },
  S: { name: 'El Salar de la Tormenta', sub: 'Fuera del coloso', tier: 4,
    sky: ['#7f9ab4', '#bccbd8', '#f2e9dc'], far: '#a9b8c8', mid: '#8fa2b6', fog: 'rgba(255,255,255,0.12)',
    tile: '#dfe7ee', tileDark: '#8ea3b5', top: '#ffffff', edge: '#4a5a6c', accent: '#4fc4ff', spike: '#bfe9ff', plat: '#9a8a74', part: 'salt',
    pool: ['charger', 'bomber', 'shield', 'crawler', 'hopper'] },
  E: { name: 'Las Entrañas Cantoras', sub: 'Dentro de Kayra', tier: 5,
    sky: ['#12030a', '#3a0b22', '#6a1a3a'], far: '#3a0d24', mid: '#55142f', fog: 'rgba(255,90,180,0.08)',
    tile: '#7a2541', tileDark: '#3a0d1e', top: '#e2607e', edge: '#1a040c', accent: '#ff6ad5', spike: '#ffb0c8', plat: '#5a1830', part: 'bubble',
    pool: ['flyer', 'ghost', 'spitter', 'hopper', 'crawler', 'shield'] },
  T: { name: 'La Torre del Silencio', sub: 'Sede del Consejo', tier: 6,
    sky: ['#06061a', '#1c1640', '#4a3478'], far: '#221a48', mid: '#2e2458', fog: 'rgba(200,180,255,0.07)',
    tile: '#4a4070', tileDark: '#221c3c', top: '#d4c4ff', edge: '#0c0a1a', accent: '#ffd36b', spike: '#e9dcff', plat: '#6a5a40', part: 'star',
    pool: ['shield', 'turret', 'ghost', 'charger', 'flyer', 'bomber'] },
  K: { name: 'El Corazón de Kayra', sub: 'Donde late todo', tier: 7,
    sky: ['#0a0103', '#3a0508', '#8a1e10'], far: '#3a0a0a', mid: '#5a1410', fog: 'rgba(255,150,80,0.10)',
    tile: '#5a1a16', tileDark: '#2a0806', top: '#ff9a4a', edge: '#120202', accent: '#ffcf6b', spike: '#ffd08a', plat: '#6a2a18', part: 'ember',
    pool: ['ghost', 'shield', 'flyer', 'charger', 'spitter', 'turret'] }
};

// [id, bioma, x, y, w, h, nombre, opciones]
// opciones: bell (campana de descanso), shop, npc, story, item ('heart'|'bowl'|'reach'), echo (índice de eco perdido), boss/mini (tipo), reward, safe, silent
G.ROOM_DEFS = [
  ['V1', 'V', 6, 5, 2, 1, 'Campanario de Tula', { bell: 1, start: 1, safe: 1, npc: 'tula', story: 'v1' }],
  ['V2', 'V', 8, 5, 2, 1, 'Calle de los Badajos', { echo: 0 }],
  ['V3', 'V', 10, 4, 3, 2, 'Plaza de la Gran Campana', { bell: 1, shop: 1, safe: 1, npc: 'kesh', story: 'v3', bigbell: 1 }],
  ['V4', 'V', 13, 5, 2, 1, 'Mercado Silencioso', { item: 'reach' }],
  ['V5', 'V', 10, 3, 2, 1, 'Azoteas', {}],
  ['V6', 'V', 8, 6, 2, 1, 'Taller del Fundidor', { mini: 'badajo', reward: 'dash' }],
  ['V7', 'V', 6, 6, 2, 2, 'Pozo de Ecos', { silent: 1, echo: 1 }],
  ['V8', 'V', 11, 6, 2, 1, 'Cisterna Olvidada', { item: 'heart' }],
  ['V9', 'V', 12, 3, 1, 1, 'Mirador', { echo: 2, safe: 1 }],

  ['C1', 'C', 6, 8, 2, 1, 'Descenso de Hueso', {}],
  ['C2', 'C', 3, 8, 3, 1, 'Galería de Costillas', { item: 'reach' }],
  ['C3', 'C', 0, 8, 3, 2, 'Aldea de los Sordos', { bell: 1, shop: 1, safe: 1, npc: 'mabu', story: 'c3', echo: 3 }],
  ['C4', 'C', 3, 9, 2, 1, 'Nido del Grillo', { mini: 'grillo', reward: 'bowl' }],
  ['C5', 'C', 5, 9, 3, 2, 'Médula Fría', { silent: 1, echo: 4 }],
  ['C6', 'C', 0, 10, 3, 1, 'Tumbas Cantoras', { echo: 5 }],
  ['C7', 'C', 3, 11, 4, 1, 'Redil del Pastor', { boss: 'pastor', reward: 'djump' }],
  ['C8', 'C', 1, 11, 2, 1, 'Grieta Lateral', { item: 'heart' }],

  ['J1', 'J', 13, 3, 2, 1, 'Terrazas de Liquen', { item: 'reach' }],
  ['J2', 'J', 15, 2, 2, 2, 'Invernadero Roto', { bell: 1, safe: 1, npc: 'kesh', story: 'j2' }],
  ['J3', 'J', 13, 1, 2, 2, 'Escalera del Viento', { silent: 1, echo: 6 }],
  ['J4', 'J', 17, 2, 2, 1, 'Coro de Hojas', { mini: 'hermanas', reward: 'heart' }],
  ['J5', 'J', 17, 3, 3, 1, 'Bosque Colgante', { echo: 7 }],
  ['J6', 'J', 13, 0, 3, 1, 'Cúpula Musgosa', { item: 'heart' }],
  ['J7', 'J', 19, 1, 3, 2, 'Trono de Liquen', { boss: 'reina', reward: 'slam' }],
  ['J8', 'J', 20, 3, 2, 1, 'Semillero', { echo: 8 }],

  ['S1', 'S', 13, 6, 3, 1, 'Grieta del Caparazón', { echo: 9 }],
  ['S2', 'S', 16, 6, 2, 2, 'Ladera de la Pata', { wind: 1 }],
  ['S3', 'S', 18, 7, 4, 1, 'Mar de Sal', { wind: 1, echo: 10 }],
  ['S4', 'S', 16, 8, 2, 1, 'Campamento Varado', { bell: 1, shop: 1, safe: 1, npc: 'doa', story: 's4' }],
  ['S5', 'S', 18, 8, 2, 1, 'Nido del Relicario', { mini: 'cangrejo', reward: 'bowl' }],
  ['S6', 'S', 20, 8, 3, 2, 'Dunas Petrificadas', { echo: 11, wind: 1 }],
  ['S7', 'S', 17, 10, 4, 1, 'Tobillo de Kayra', { boss: 'pata', reward: 'hook' }],
  ['S8', 'S', 14, 8, 2, 2, 'Esqueleto Antiguo', { item: 'heart' }],

  ['E1', 'E', 14, 10, 3, 1, 'Garganta', {}],
  ['E2', 'E', 11, 10, 3, 2, 'Cámaras Cantoras', { silent: 1 }],
  ['E3', 'E', 8, 10, 3, 1, 'Arterias de Vidrio', { echo: 12 }],
  ['E4', 'E', 8, 11, 3, 2, 'Estómago de Sal', { bell: 1, shop: 1, safe: 1, npc: 'kesh', story: 'e4', echo: 13 }],
  ['E5', 'E', 11, 12, 3, 1, 'Guarida de la Anguila', { mini: 'anguila', reward: 'heart' }],
  ['E6', 'E', 14, 11, 3, 2, 'Pulmón Hundido', { echo: 14, silent: 1 }],
  ['E7', 'E', 10, 13, 5, 1, 'Nave del Coro', { boss: 'coro', reward: 'deep' }],
  ['E8', 'E', 8, 13, 2, 2, 'Útero de Kayra', { echo: 15, story: 'e8', safe: 1, egg: 1 }],

  ['T1', 'T', 10, 2, 2, 1, 'Vestíbulo del Silencio', {}],
  ['T2', 'T', 8, 1, 2, 2, 'Biblioteca Muda', { echo: 16, silent: 1 }],
  ['T3', 'T', 10, 0, 2, 2, 'Escalera de Campanas', { item: 'heart' }],
  ['T4', 'T', 6, 1, 2, 1, 'Sala del Centinela', { mini: 'centinela', reward: 'heart' }],
  ['T5', 'T', 6, 2, 2, 1, 'Fundición Sagrada', { bell: 1, safe: 1, echo: 18 }],
  ['T6', 'T', 7, 0, 3, 1, 'Cámara del Consejo', { echo: 17 }],
  ['T7', 'T', 3, 0, 4, 1, 'Cumbre de Oyamá', { boss: 'oyama', reward: 'key' }],

  ['K1', 'K', 8, 15, 3, 1, 'Antecámara del Latido', { bell: 1, safe: 1, story: 'k1', echo: 19 }],
  ['K2', 'K', 11, 15, 4, 2, 'Corazón de Kayra', { boss: 'campana' }]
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
  dash: { name: 'PASO DE VIENTO', desc: 'Pulsa DASH para deslizarte. Rompe los cristales de sal ámbar.' },
  djump: { name: 'SALTO RESONANTE', desc: 'Vuelve a saltar en el aire para impulsarte sobre tu propio eco.', touch: 'En el aire, baja un poco el joystick y vuelve a subirlo.' },
  slam: { name: 'GOLPE DE CAMPANA', desc: 'En el aire: ABAJO + DASH. Rompe suelos agrietados.' },
  hook: { name: 'HILO DE ECO', desc: 'Pulsa GANCHO cerca de una anilla para lanzarte hacia ella.' },
  deep: { name: 'ECO PROFUNDO', desc: 'Tu ECO ahora disuelve los muros de Sal Viva violeta.' },
  key: { name: 'LLAVE DEL LATIDO', desc: 'Abre el sello del Útero hacia el Corazón de Kayra.' },
  heart: { name: 'CORAZÓN DE ÁMBAR', desc: '+1 de vida máxima.' },
  bowl: { name: 'CUENCO DE RESONANCIA', desc: 'Tu resonancia se carga más rápido.' },
  reach: { name: 'ESLABÓN DE ALCANCE', desc: 'Tu bastón-campana se alarga: el golpe llega más lejos.' }
};
})();
