// Personajes dibujados a mano en canvas: el soñador de cada sueño camina guiado por la luz del archivista.

export const CHARACTERS = {
  lucia: {
    kid: true, skin: '#f2c9a5', hair: '#6b3e1f', top: '#ffcc33', topDark: '#e0a90f', legs: '#3d5a9c', shoes: '#d6333a',
    style: 'pigtails', dress: true, accent: '#e2384d',
  },
  tomas: {
    skin: '#e0ac80', hair: '#2b1d14', top: '#23233a', topDark: '#15152a', legs: '#1b1b2c', shoes: '#0d0d14',
    style: 'quiff', shirt: '#f4f1ea', bow: '#b3263c', stubble: true,
  },
  elena: {
    old: true, skin: '#f0cfb3', hair: '#dcdcdc', top: '#b77b5c', topDark: '#8f5a40', legs: '#5a4a6b', shoes: '#5b3a24',
    style: 'bun', dress: true, glasses: true, apron: '#f3ead8',
  },
  mateo: {
    teen: true, skin: '#8d5a3b', hair: '#161616', top: '#3f9d6b', topDark: '#2e7a52', legs: '#3a5a8c', shoes: '#f2f2f2',
    style: 'curly', headphones: '#e0413a', backpack: '#e07b39',
  },
  nora: {
    skin: '#d9a27e', hair: '#b5562b', top: '#1f3a5f', topDark: '#152a46', legs: '#2a2a35', shoes: '#3a2a1f',
    style: 'beanie', beanie: '#c0392b', scarf: '#f2c230', coat: true,
  },
};

function limb(ctx, x, y, len, ang, w, color, len2, ang2, color2) {
  // Extremidad en dos tramos (muslo/pierna o brazo/antebrazo)
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  const x1 = x + Math.sin(ang) * len, y1 = y + Math.cos(ang) * len;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x1, y1); ctx.stroke();
  const x2 = x1 + Math.sin(ang2) * len2, y2 = y1 + Math.cos(ang2) * len2;
  ctx.strokeStyle = color2 || color;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  return [x2, y2];
}

// Dibuja al personaje con los pies en (x, y) y altura h.
// opts: walk (0 quieto, 1 caminando), face (1 derecha, -1 izquierda), lantern (lleva el farol)
export function drawCharacter(ctx, who, x, y, h, t, opts = {}) {
  const C = CHARACTERS[who] || CHARACTERS.lucia;
  const walk = opts.walk || 0;
  const face = opts.face || 1;
  const speed = C.old ? 6 : 9;
  const ph = t * speed;
  const swing = Math.sin(ph) * 0.55 * walk;
  const bob = Math.abs(Math.sin(ph)) * h * 0.025 * walk + Math.sin(t * 2) * h * 0.006;
  const headR = h * (C.kid ? 0.15 : C.teen ? 0.125 : 0.115);
  const legLen = h * (C.kid ? 0.2 : 0.235);
  const hipY = -legLen * 2 + 0;
  const torso = h * (C.kid ? 0.27 : 0.31);
  const shoulderY = hipY - torso;
  const lean = C.old ? 0.12 : 0;
  const lw = h * (C.kid ? 0.075 : 0.07);

  ctx.save();
  ctx.translate(x, y);
  // Sombra
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 0, h * 0.17, h * 0.035, 0, 0, Math.PI * 2); ctx.fill();
  ctx.scale(face, 1);
  ctx.translate(0, -bob);

  // Mochila (detrás)
  if (C.backpack) {
    ctx.fillStyle = C.backpack;
    roundRect(ctx, -h * 0.16, shoulderY + h * 0.02, h * 0.11, torso * 0.75, h * 0.03); ctx.fill();
  }
  // Pierna y brazo de atrás
  const kneeBend = (s) => Math.max(0, -s) * 0.9;
  limb(ctx, -h * 0.02, hipY, legLen, -swing, lw, shade(C.legs), legLen, -swing - kneeBend(-swing), shade(C.legs));
  foot(ctx, -h * 0.02 + Math.sin(-swing) * legLen * 2 * 0.95, -0.002 * h, h, shade(C.shoes), C);
  const armLen = torso * 0.52;
  limb(ctx, -h * 0.01, shoulderY + h * 0.03, armLen, swing * 0.9 + lean, lw * 0.85, shade(C.top), armLen, swing * 0.6 + lean, shade(C.skin));

  // Cuerpo
  ctx.save();
  ctx.translate(0, hipY); ctx.rotate(lean); ctx.translate(0, -hipY);
  if (C.dress) {
    ctx.fillStyle = C.top;
    ctx.beginPath();
    ctx.moveTo(-h * 0.075, shoulderY + h * 0.01);
    ctx.lineTo(h * 0.075, shoulderY + h * 0.01);
    ctx.lineTo(h * 0.12, hipY + h * 0.07);
    ctx.lineTo(-h * 0.12, hipY + h * 0.07);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = C.topDark;
    ctx.fillRect(-h * 0.12, hipY + h * 0.05, h * 0.24, h * 0.02);
    if (C.apron) { ctx.fillStyle = C.apron; roundRect(ctx, -h * 0.02, shoulderY + torso * 0.45, h * 0.11, torso * 0.62, h * 0.015); ctx.fill(); }
    if (who === 'lucia') {
      // Botones del chubasquero
      ctx.fillStyle = C.topDark;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(h * 0.02, shoulderY + torso * (0.25 + i * 0.22), h * 0.01, 0, 7); ctx.fill(); }
    }
  } else {
    ctx.fillStyle = C.top;
    const bottom = C.coat ? hipY + h * 0.09 : hipY + h * 0.02;
    roundRect(ctx, -h * 0.085, shoulderY, h * 0.17, bottom - shoulderY, h * 0.04); ctx.fill();
    if (C.shirt) {
      ctx.fillStyle = C.shirt;
      ctx.beginPath(); ctx.moveTo(-h * 0.03, shoulderY); ctx.lineTo(h * 0.03, shoulderY); ctx.lineTo(0, shoulderY + torso * 0.45); ctx.closePath(); ctx.fill();
      ctx.fillStyle = C.bow;
      ctx.beginPath(); ctx.moveTo(-h * 0.03, shoulderY + h * 0.005); ctx.lineTo(0, shoulderY + h * 0.02); ctx.lineTo(-h * 0.03, shoulderY + h * 0.035); ctx.fill();
      ctx.beginPath(); ctx.moveTo(h * 0.03, shoulderY + h * 0.005); ctx.lineTo(0, shoulderY + h * 0.02); ctx.lineTo(h * 0.03, shoulderY + h * 0.035); ctx.fill();
    }
    if (who === 'mateo') {
      // Bolsillo de la sudadera y cordones
      ctx.fillStyle = C.topDark;
      roundRect(ctx, -h * 0.06, shoulderY + torso * 0.6, h * 0.12, torso * 0.25, h * 0.02); ctx.fill();
      ctx.strokeStyle = '#eee'; ctx.lineWidth = h * 0.006;
      ctx.beginPath(); ctx.moveTo(-h * 0.015, shoulderY + h * 0.01); ctx.lineTo(-h * 0.015, shoulderY + h * 0.07); ctx.moveTo(h * 0.015, shoulderY + h * 0.01); ctx.lineTo(h * 0.015, shoulderY + h * 0.07); ctx.stroke();
    }
    if (C.coat) {
      ctx.strokeStyle = C.topDark; ctx.lineWidth = h * 0.008;
      ctx.beginPath(); ctx.moveTo(0, shoulderY + h * 0.03); ctx.lineTo(0, hipY + h * 0.09); ctx.stroke();
      ctx.fillStyle = '#d7c27a';
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(h * 0.02, shoulderY + torso * (0.3 + i * 0.25), h * 0.008, 0, 7); ctx.fill(); }
    }
  }
  if (C.scarf) {
    ctx.fillStyle = C.scarf;
    roundRect(ctx, -h * 0.07, shoulderY - h * 0.01, h * 0.14, h * 0.04, h * 0.02); ctx.fill();
    ctx.fillRect(-h * 0.06, shoulderY + h * 0.02, h * 0.035, h * 0.09);
  }
  if (C.headphones) {
    ctx.strokeStyle = C.headphones; ctx.lineWidth = h * 0.014;
    ctx.beginPath(); ctx.arc(0, shoulderY - h * 0.005, h * 0.055, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
  }
  ctx.restore();

  // Pierna de delante
  limb(ctx, h * 0.02, hipY, legLen, swing, lw, C.legs, legLen, swing - kneeBend(swing), C.legs);
  foot(ctx, h * 0.02 + Math.sin(swing) * legLen * 2 * 0.95, -0.002 * h, h, C.shoes, C);

  // Cabeza
  const hx = Math.sin(lean) * torso + (C.old ? h * 0.03 : 0);
  const hy = shoulderY - headR * 0.92;
  ctx.fillStyle = C.skin;
  ctx.fillRect(hx - h * 0.02, shoulderY - h * 0.04, h * 0.04, h * 0.05);
  drawHairBack(ctx, C, hx, hy, headR, h);
  ctx.fillStyle = C.skin;
  ctx.beginPath(); ctx.ellipse(hx, hy, headR * 0.92, headR, 0, 0, Math.PI * 2); ctx.fill();
  // Cara (mirando hacia delante)
  const blink = (Math.sin(t * 0.9 + x) > 0.985) ? 0.2 : 1;
  ctx.fillStyle = '#2a1d1a';
  ctx.beginPath(); ctx.ellipse(hx + headR * 0.38, hy - headR * 0.05, headR * 0.09, headR * 0.12 * blink, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(hx - headR * 0.05, hy - headR * 0.05, headR * 0.09, headR * 0.12 * blink, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(230,110,110,0.35)';
  ctx.beginPath(); ctx.arc(hx + headR * 0.5, hy + headR * 0.3, headR * 0.16, 0, 7); ctx.fill();
  ctx.strokeStyle = '#7a3b30'; ctx.lineWidth = Math.max(1, headR * 0.08);
  ctx.beginPath(); ctx.arc(hx + headR * 0.2, hy + headR * 0.32, headR * 0.18, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  // Nariz
  ctx.strokeStyle = shade(C.skin, 0.75); ctx.lineWidth = Math.max(1, headR * 0.07);
  ctx.beginPath(); ctx.moveTo(hx + headR * 0.72, hy); ctx.lineTo(hx + headR * 0.86, hy + headR * 0.16); ctx.lineTo(hx + headR * 0.7, hy + headR * 0.2); ctx.stroke();
  if (C.stubble) {
    ctx.fillStyle = 'rgba(40,25,20,0.25)';
    ctx.beginPath(); ctx.ellipse(hx + headR * 0.2, hy + headR * 0.55, headR * 0.62, headR * 0.38, 0, 0, Math.PI); ctx.fill();
  }
  if (C.old) {
    ctx.strokeStyle = shade(C.skin, 0.8); ctx.lineWidth = Math.max(1, headR * 0.05);
    ctx.beginPath(); ctx.arc(hx + headR * 0.55, hy + headR * 0.05, headR * 0.25, 0.3, 1.3); ctx.stroke();
  }
  if (C.glasses) {
    ctx.strokeStyle = '#5b3a24'; ctx.lineWidth = Math.max(1, headR * 0.08);
    ctx.beginPath(); ctx.arc(hx + headR * 0.38, hy - headR * 0.05, headR * 0.2, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(hx - headR * 0.05, hy - headR * 0.05, headR * 0.2, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx + headR * 0.15, hy - headR * 0.07); ctx.lineTo(hx + headR * 0.18, hy - headR * 0.07); ctx.stroke();
  }
  drawHairFront(ctx, C, hx, hy, headR, h, t);

  // Brazo de delante con el farol
  const armSwing = opts.lantern ? 0.55 : -swing * 0.9;
  const [ax, ay] = limb(ctx, h * 0.01 + Math.sin(lean) * torso, shoulderY + h * 0.03, armLen, armSwing + lean, lw * 0.85, C.top, armLen, (opts.lantern ? 0.05 : -swing * 0.6) + lean, C.skin);
  if (opts.lantern) drawLantern(ctx, ax, ay, h, t);
  ctx.restore();
}

function foot(ctx, x, y, h, color, C) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x + h * 0.02, y - h * 0.015, h * (C.kid ? 0.045 : 0.05), h * 0.022, 0, 0, Math.PI * 2); ctx.fill();
}

function drawLantern(ctx, x, y, h, t) {
  const fl = 0.85 + Math.sin(t * 11) * 0.08 + Math.sin(t * 7.3) * 0.05;
  const g = ctx.createRadialGradient(x, y + h * 0.06, 1, x, y + h * 0.06, h * 0.32 * fl);
  g.addColorStop(0, 'rgba(255,225,150,0.75)'); g.addColorStop(1, 'rgba(255,210,122,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y + h * 0.06, h * 0.32 * fl, 0, 7); ctx.fill();
  ctx.strokeStyle = '#4a3a2a'; ctx.lineWidth = Math.max(1, h * 0.008);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + h * 0.02); ctx.stroke();
  ctx.fillStyle = '#3a2d22';
  roundRect(ctx, x - h * 0.028, y + h * 0.02, h * 0.056, h * 0.075, h * 0.01); ctx.fill();
  ctx.fillStyle = `rgba(255,${Math.round(214 * fl)},120,1)`;
  roundRect(ctx, x - h * 0.019, y + h * 0.03, h * 0.038, h * 0.055, h * 0.008); ctx.fill();
}

function drawHairBack(ctx, C, x, y, r, h) {
  ctx.fillStyle = C.hair;
  if (C.style === 'pigtails') {
    ctx.beginPath(); ctx.ellipse(x - r * 1.0, y + r * 0.3, r * 0.32, r * 0.55, 0.3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + r * 0.95, y + r * 0.35, r * 0.28, r * 0.5, -0.3, 0, 7); ctx.fill();
  }
  if (C.style === 'bun') { ctx.beginPath(); ctx.arc(x - r * 0.75, y - r * 0.55, r * 0.42, 0, 7); ctx.fill(); }
  if (C.style === 'beanie') {
    ctx.beginPath(); ctx.ellipse(x - r * 0.55, y + r * 0.45, r * 0.45, r * 0.6, 0.2, 0, 7); ctx.fill();
  }
}

function drawHairFront(ctx, C, x, y, r, h) {
  ctx.fillStyle = C.hair;
  if (C.style === 'pigtails') {
    ctx.beginPath(); ctx.ellipse(x - r * 0.1, y - r * 0.55, r * 1.0, r * 0.62, 0, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x - r * 0.55, y - r * 0.1, r * 0.45, r * 0.6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(x - r * 0.85, y - r * 0.1, r * 0.16, 0, 7); ctx.fill();
  } else if (C.style === 'quiff') {
    ctx.beginPath(); ctx.ellipse(x - r * 0.05, y - r * 0.6, r * 0.98, r * 0.55, -0.15, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + r * 0.45, y - r * 0.85, r * 0.45, r * 0.3, 0.4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x - r * 0.6, y - r * 0.15, r * 0.35, r * 0.55, 0, 0, 7); ctx.fill();
  } else if (C.style === 'bun') {
    ctx.beginPath(); ctx.ellipse(x - r * 0.1, y - r * 0.5, r * 0.98, r * 0.6, 0, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x - r * 0.62, y - r * 0.1, r * 0.35, r * 0.55, 0, 0, 7); ctx.fill();
  } else if (C.style === 'curly') {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.9 + i * 0.14);
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.85, y - r * 0.05 + Math.sin(a) * r * 0.85, r * 0.33, 0, 7); ctx.fill();
    }
    if (C.headphones) {
      ctx.strokeStyle = C.headphones; ctx.lineWidth = r * 0.16;
      ctx.beginPath(); ctx.arc(x - r * 0.1, y, r * 1.08, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    }
  } else if (C.style === 'beanie') {
    ctx.fillStyle = C.beanie;
    ctx.beginPath(); ctx.ellipse(x - r * 0.05, y - r * 0.45, r * 1.02, r * 0.75, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = shade(C.beanie, 0.8);
    roundRect(ctx, x - r * 1.05, y - r * 0.55, r * 2.05, r * 0.32, r * 0.12); ctx.fill();
    ctx.fillStyle = '#f4f1ea'; ctx.beginPath(); ctx.arc(x - r * 0.05, y - r * 1.22, r * 0.22, 0, 7); ctx.fill();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function shade(hex, k = 0.78) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * k), g = Math.round(((n >> 8) & 255) * k), b = Math.round((n & 255) * k);
  return `rgb(${r},${g},${b})`;
}

// Retrato circular para menús.
export function drawPortrait(canvas, who, bg) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const size = canvas.clientWidth || 56;
  canvas.width = size * dpr; canvas.height = size * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.save();
  ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2, 0, 7); ctx.clip();
  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, bg || '#3a2a7a'); g.addColorStop(1, '#120d2b');
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  const C = CHARACTERS[who] || CHARACTERS.lucia;
  // Encaja la cabeza en el centro del retrato
  const headK = C.kid ? 0.15 : C.teen ? 0.125 : 0.115;
  const h = size * 0.27 / headK;
  const headY = h * ((C.kid ? 0.2 : 0.235) * 2 + (C.kid ? 0.27 : 0.31) + headK * 0.92);
  drawCharacter(ctx, who, size * 0.42, size * 0.47 + headY, h, 0.3, { face: 1 });
  ctx.restore();
}
