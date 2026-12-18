/* pov.js — motor en primera persona + minijuegos táctiles.
   Render: 3D WebGL (r3d.js) con la misma proyección; si no hay WebGL, Canvas 2D pseudo-3D.
   Encima, un lienzo 2D transparente para HUD, botas/guantes, joystick, botones y efectos.
   Modos: shot, freekick, penalty, pass, dribble, tackle, save.
   API: FC.POV.start(canvas, cfg, onDone)  ·  FC.POV.stop()
   cfg = { mode, attempts, skill(0..1), diff(0..1), kit:{c1,c2}, opp:{c1,c2}, gender, title } */
var FC = (typeof FC !== 'undefined') ? FC : {};
(function (FC) {
  'use strict';
  var U = FC.U;
  var G = 9.8, BALL_R = 0.11;
  var GOAL_W = 3.66, GOAL_H = 2.44;

  var cv, ctx, W, H, F, HZ, DPR, standsCanvas;
  var cam = { x: 0, y: 1.1, z: -1.6, roll: 0 };
  var raf = 0, lastT = 0, running = false, paused = false;
  var cfg, game, onDoneCb, result, feedback, pointer, touched = false, safeTop = 0, safeBottom = 0;
  var gk = { c1: '#a3e635', c2: '#111827' }, gkOpp = { c1: '#f97316', c2: '#0f172a' };
  var glc = null, R3 = null, use3D = false, vignette = null;
  var fx = { parts: [], trail: [], flash: 0, flashCol: '255,255,255', shake: 0, lastBall: null };
  var ctrl = { joy: null, jx: 0, jy: 0, held: {}, pressed: {}, keys: {}, btnPtr: {} };

  // ------------------------------------------------------------------ util 3D
  function P(x, y, z) {
    var dz = z - cam.z;
    if (dz < 0.05) return null;
    var s = F / dz;
    return { x: W / 2 + (x - cam.x) * s, y: HZ + (cam.y - y) * s, s: s };
  }
  function unprojectGround(sx, sy) {
    var dy = sy - HZ; if (dy < 2) dy = 2;
    var dz = F * cam.y / dy;
    return { x: cam.x + (sx - W / 2) * dz / F, z: cam.z + dz };
  }
  function gauss(r) { return (r() + r() + r() - 1.5) / 0.5; }
  function line3(x1, z1, x2, z2, col, wd) {
    if (use3D) return R3.line(x1, z1, x2, z2, col, wd);
    var n = cam.z + 0.4;
    if (z1 < n && z2 < n) return;
    if (z1 < n) { var t = (n - z1) / (z2 - z1); x1 += (x2 - x1) * t; z1 = n; }
    if (z2 < n) { var t2 = (n - z2) / (z1 - z2); x2 += (x1 - x2) * t2; z2 = n; }
    var a = P(x1, 0, z1), b = P(x2, 0, z2);
    ctx.strokeStyle = col || 'rgba(255,255,255,.75)';
    ctx.lineWidth = Math.max(1, (wd || 0.12) * Math.min(a.s, b.s));
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }

  // ------------------------------------------------------------------ escenario
  function measureSafe() {
    var pr = document.createElement('div');
    pr.style.cssText = 'box-sizing:content-box;position:fixed;left:0;top:0;width:1px;visibility:hidden;pointer-events:none;height:var(--safe-t,0px);padding-bottom:var(--safe-b,0px)';
    document.body.appendChild(pr);
    safeTop = pr.offsetHeight - (parseFloat(getComputedStyle(pr).paddingBottom) || 0);
    safeBottom = parseFloat(getComputedStyle(pr).paddingBottom) || 0;
    document.body.removeChild(pr);
  }
  function resize() {
    measureSafe();
    var rect = cv.getBoundingClientRect();
    DPR = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(rect.width * DPR); cv.height = Math.round(rect.height * DPR);
    W = rect.width; H = rect.height;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    F = Math.min(W * 1.35, H * 0.75);
    HZ = H * 0.42;
    if (use3D) R3.resize(W, H, F, HZ, DPR * perf.scale); else buildStands();
    buildVignette();
  }
  function buildStands() {
    standsCanvas = document.createElement('canvas');
    var sw = Math.round(W * DPR), sh = Math.round(HZ * DPR);
    standsCanvas.width = sw; standsCanvas.height = sh;
    var c = standsCanvas.getContext('2d'), r = U.makeRng(7);
    var g = c.createLinearGradient(0, 0, 0, sh);
    g.addColorStop(0, '#020617'); g.addColorStop(0.35, '#0b1220'); g.addColorStop(1, '#1e293b');
    c.fillStyle = g; c.fillRect(0, 0, sw, sh);
    // gradas con público (puntos)
    var top = sh * 0.3, cols = ['#e11d48', '#f8fafc', '#2563eb', '#facc15', '#64748b', '#94a3b8', '#334155'];
    for (var i = 0; i < 1400; i++) {
      var y = top + r() * (sh * 0.62), x = r() * sw;
      c.fillStyle = cols[(r() * cols.length) | 0];
      c.globalAlpha = 0.35 + 0.5 * (y - top) / (sh * 0.62);
      c.fillRect(x, y, 2 * DPR, 2.4 * DPR);
    }
    c.globalAlpha = 1;
    // valla publicitaria (marcas ficticias)
    c.fillStyle = '#0f172a'; c.fillRect(0, sh * 0.92, sw, sh * 0.08);
    var ads = ['ZENTRA', 'KALDOR', 'NEXIA', 'LIGA IBÉRICA'], cw = sw / 4;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (var k = 0; k < 4; k++) {
      c.fillStyle = k % 2 ? '#1e3a8a' : '#14532d'; c.fillRect(k * cw + 2 * DPR, sh * 0.925, cw - 4 * DPR, sh * 0.07);
      c.fillStyle = k % 2 ? '#facc15' : '#4ade80';
      c.font = 'bold ' + Math.round(Math.min(sh * 0.05, cw / (ads[k].length * 0.68))) + 'px system-ui';
      c.fillText(ads[k], k * cw + cw / 2, sh * 0.96);
    }
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    // focos
    [0.12, 0.88].forEach(function (fx) {
      var gx = c.createRadialGradient(fx * sw, sh * 0.12, 2, fx * sw, sh * 0.12, sh * 0.35);
      gx.addColorStop(0, 'rgba(255,255,240,.9)'); gx.addColorStop(1, 'rgba(255,255,240,0)');
      c.fillStyle = gx; c.fillRect(0, 0, sw, sh * 0.6);
    });
  }
  function setArena(endZ) { if (use3D) R3.setArena(endZ); }
  function cone(x, z) {
    if (use3D) return R3.cone(x, z);
    var p = P(x, 0, z); if (!p) return;
    ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(p.x, p.y - 0.4 * p.s); ctx.lineTo(p.x - 0.15 * p.s, p.y); ctx.lineTo(p.x + 0.15 * p.s, p.y); ctx.fill();
  }
  function drawPitch() {
    ctx.drawImage(standsCanvas, 0, 0, W, HZ);
    ctx.fillStyle = '#14532d'; ctx.fillRect(0, HZ, W, H - HZ);
    // franjas de césped
    var start = Math.floor(cam.z / 5) * 5;
    for (var z = start; z < cam.z + 140; z += 5) {
      if (((z / 5) & 1) === 0) continue;
      var a = P(0, 0, Math.max(z, cam.z + 0.3)), b = P(0, 0, z + 5);
      if (!a || !b) continue;
      ctx.fillStyle = '#166534'; ctx.fillRect(0, b.y, W, a.y - b.y);
    }
    var fog = ctx.createLinearGradient(0, HZ, 0, HZ + 30);
    fog.addColorStop(0, 'rgba(15,23,42,.55)'); fog.addColorStop(1, 'rgba(15,23,42,0)');
    ctx.fillStyle = fog; ctx.fillRect(0, HZ, W, 30);
  }
  function drawBoxLines(gz) {
    if (use3D) return; // el estadio 3D ya trae todas las marcas
    line3(-40, gz, 40, gz);
    line3(-20.16, gz - 16.5, 20.16, gz - 16.5); line3(-20.16, gz - 16.5, -20.16, gz); line3(20.16, gz - 16.5, 20.16, gz);
    line3(-9.16, gz - 5.5, 9.16, gz - 5.5); line3(-9.16, gz - 5.5, -9.16, gz); line3(9.16, gz - 5.5, 9.16, gz);
    var ps = P(0, 0, gz - 11); if (ps) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ps.x, ps.y, 0.15 * ps.s, 0.05 * ps.s, 0, 0, 7); ctx.fill(); }
  }
  function drawGoal(gz, shake, flip) {
    if (use3D) return R3.goal(gz, shake ? 1 : 0, flip ? 'near' : 'far', flip);
    if (flip) return;
    var depth = 1.8, sx = shake ? Math.sin(performance.now() / 30) * 0.04 : 0;
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1;
    // red
    for (var i = -GOAL_W; i <= GOAL_W + 0.01; i += 0.45) {
      var a = P(i + sx, GOAL_H, gz), b = P(i + sx, 0, gz + depth);
      if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
    for (var h = 0; h <= GOAL_H; h += 0.4) {
      var c = P(-GOAL_W, h, gz + depth * (1 - h / GOAL_H)), d = P(GOAL_W, h, gz + depth * (1 - h / GOAL_H));
      if (c && d) { ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke(); }
    }
    // postes
    var l0 = P(-GOAL_W, 0, gz), l1 = P(-GOAL_W, GOAL_H, gz), r0 = P(GOAL_W, 0, gz), r1 = P(GOAL_W, GOAL_H, gz);
    if (!l0) return;
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = Math.max(2, 0.12 * l0.s); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(l0.x, l0.y); ctx.lineTo(l1.x, l1.y); ctx.lineTo(r1.x, r1.y); ctx.lineTo(r0.x, r0.y); ctx.stroke();
    ctx.lineCap = 'butt';
  }
  function person(x, z, kit, o) {
    o = o || {};
    if (use3D) return R3.person(x, z, kit, o);
    var f = P(x, o.jump || 0, z); if (!f) return;
    var s = f.s * (o.scale || 1), g = P(x, 0, z);
    if (f.x < -200 || f.x > W + 200) return;
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath(); ctx.ellipse(g.x, g.y, 0.42 * s, 0.1 * s, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(o.dive || 0);
    var ph = o.run ? Math.sin(o.run) * 0.18 * s : 0;
    ctx.fillStyle = kit.c2;
    ctx.fillRect(-0.17 * s + ph * 0.3, -0.85 * s, 0.14 * s, 0.85 * s);
    ctx.fillRect(0.03 * s - ph * 0.3, -0.85 * s, 0.14 * s, 0.85 * s);
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(-0.2 * s + ph * 0.3, -0.08 * s, 0.18 * s, 0.08 * s);
    ctx.fillRect(0.02 * s - ph * 0.3, -0.08 * s, 0.18 * s, 0.08 * s);
    ctx.fillStyle = kit.c2; ctx.fillRect(-0.22 * s, -1.02 * s, 0.44 * s, 0.22 * s);
    ctx.fillStyle = kit.c1; ctx.fillRect(-0.25 * s, -1.52 * s, 0.5 * s, 0.54 * s);
    var arm = o.arms ? -0.45 * s : 0;
    ctx.fillRect(-0.36 * s, -1.5 * s + arm, 0.11 * s, 0.5 * s); ctx.fillRect(0.25 * s, -1.5 * s + arm, 0.11 * s, 0.5 * s);
    ctx.fillStyle = '#e0ac85'; ctx.beginPath(); ctx.arc(0, -1.66 * s, 0.13 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#1f130b'; ctx.beginPath(); ctx.arc(0, -1.7 * s, 0.13 * s, Math.PI, 0); ctx.fill();
    if (o.gloves) { ctx.fillStyle = '#f8fafc'; ctx.fillRect(-0.38 * s, -1.05 * s + arm, 0.14 * s, 0.12 * s); ctx.fillRect(0.24 * s, -1.05 * s + arm, 0.14 * s, 0.12 * s); }
    ctx.restore();
  }
  function drawBall(b) {
    if (use3D) return R3.ball(b);
    var sh = P(b.x, 0, b.z), f = P(b.x, b.y, b.z);
    if (!f) return;
    var r = Math.max(2, BALL_R * f.s);
    if (sh) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(sh.x, sh.y, r * 1.1, r * 0.35, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#0f172a';
    var a = b.spin || 0;
    for (var i = 0; i < 3; i++) {
      var ang = a + i * 2.1;
      ctx.beginPath(); ctx.arc(f.x + Math.cos(ang) * r * 0.5, f.y + Math.sin(ang) * r * 0.5, r * 0.28, 0, 7); ctx.fill();
    }
  }
  function ring(x, z, col, rad) {
    if (use3D) return R3.ring(x, z, col, rad);
    var p = P(x, 0, z); if (!p) return;
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, (rad || 0.8) * p.s, (rad || 0.8) * p.s * 0.3, 0, 0, 7); ctx.stroke();
  }

  // ------------------------------------------------------------------ overlay (botas / guantes)
  function drawBoots(kick, runPhase) {
    var kit = cfg.kit, bw = Math.min(W * 0.2, 90), by = H - 6;
    function boot(x, lift, flip) {
      var sc = 1 + lift / 260;   // el pie que se levanta se acerca a la cámara
      ctx.save(); ctx.translate(x, by - lift); ctx.scale((flip ? -1 : 1) * sc, sc);
      // media con franjas
      var sg = ctx.createLinearGradient(-bw * 0.3, 0, bw * 0.3, 0);
      sg.addColorStop(0, shade(kit.c1, -0.35)); sg.addColorStop(0.45, kit.c1); sg.addColorStop(1, shade(kit.c1, -0.45));
      ctx.fillStyle = sg; ctx.beginPath(); ctx.roundRect(-bw * 0.27, -bw * 0.18, bw * 0.5, bw * 1.1, bw * 0.08); ctx.fill();
      ctx.fillStyle = kit.c2; ctx.fillRect(-bw * 0.27, bw * 0.22, bw * 0.5, bw * 0.06); ctx.fillRect(-bw * 0.27, bw * 0.33, bw * 0.5, bw * 0.06);
      // bota: cuerpo con degradado y brillo
      var g = ctx.createLinearGradient(-bw * 0.4, -bw, bw * 0.4, 0);
      g.addColorStop(0, '#334155'); g.addColorStop(0.5, '#0b0f19'); g.addColorStop(1, '#020617');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-bw * 0.34, -bw * 0.12); ctx.quadraticCurveTo(-bw * 0.42, -bw * 0.8, -bw * 0.06, -bw * 0.98);
      ctx.quadraticCurveTo(bw * 0.3, -bw * 1.02, bw * 0.38, -bw * 0.7); ctx.quadraticCurveTo(bw * 0.42, -bw * 0.35, bw * 0.34, -bw * 0.12); ctx.closePath(); ctx.fill();
      // suela y tacos (se ven al levantar el pie)
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = Math.max(1.5, bw * 0.03);
      ctx.beginPath(); ctx.moveTo(-bw * 0.34, -bw * 0.13); ctx.quadraticCurveTo(-bw * 0.43, -bw * 0.78, -bw * 0.06, -bw * 0.97); ctx.stroke();
      if (lift > 10) { ctx.fillStyle = '#cbd5e1'; [-0.25, 0, 0.25].forEach(function (k) { ctx.beginPath(); ctx.arc(k * bw, -bw * 0.06, bw * 0.035, 0, 7); ctx.fill(); }); }
      // franja del club y cordones
      ctx.strokeStyle = kit.c1; ctx.lineWidth = bw * 0.07; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-bw * 0.3, -bw * 0.3); ctx.quadraticCurveTo(0, -bw * 0.62, bw * 0.3, -bw * 0.42); ctx.stroke();
      ctx.strokeStyle = 'rgba(248,250,252,.85)'; ctx.lineWidth = bw * 0.025;
      for (var i = 0; i < 4; i++) { var yy = -bw * (0.24 + i * 0.1); ctx.beginPath(); ctx.moveTo(-bw * 0.09, yy); ctx.lineTo(bw * 0.11, yy - bw * 0.02); ctx.stroke(); }
      ctx.lineCap = 'butt';
      // reflejo de los focos
      ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.ellipse(-bw * 0.12, -bw * 0.78, bw * 0.12, bw * 0.05, -0.5, 0, 7); ctx.fill();
      ctx.restore();
    }
    var rp = runPhase ? Math.sin(runPhase) * 18 : 0;
    boot(W * 0.36, 0 + Math.max(0, rp), true);
    boot(W * 0.64, kick * 70 + Math.max(0, -rp), false);
  }
  function shade(hex, k) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return hex;
    var n = parseInt(m[1], 16), f = function (v) { return Math.round(U.clamp(k < 0 ? v * (1 + k) : v + (255 - v) * k, 0, 255)); };
    return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')';
  }
  function drawGloves(tx, ty, prog) {
    var bw = Math.min(W * 0.22, 100);
    function glove(x, y, flip) {
      ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -1 : 1, 1); ctx.rotate(-0.3);
      ctx.fillStyle = gk.c1; ctx.fillRect(-bw * 0.22, 0, bw * 0.44, bw * 0.9);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.roundRect(-bw * 0.32, -bw * 0.55, bw * 0.64, bw * 0.62, bw * 0.16); ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      for (var i = 0; i < 4; i++) { ctx.beginPath(); ctx.roundRect(-bw * 0.3 + i * bw * 0.155, -bw * 0.85, bw * 0.13, bw * 0.4, bw * 0.06); ctx.fill(); }
      ctx.fillStyle = gk.c2; ctx.fillRect(-bw * 0.3, -bw * 0.05, bw * 0.6, bw * 0.08);
      ctx.restore();
    }
    var cx = U.lerp(W / 2, tx, prog), cy = U.lerp(H * 0.86, ty, prog);
    glove(cx - bw * 0.55, cy, true); glove(cx + bw * 0.55, cy, false);
  }

  // ------------------------------------------------------------------ HUD
  function hud() {
    ctx.fillStyle = 'rgba(2,6,23,.6)'; ctx.fillRect(0, 0, W, 54 + safeTop);
    ctx.save(); ctx.translate(0, safeTop);
    ctx.fillStyle = '#f8fafc'; ctx.font = '700 15px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(cfg.title || '', 12, 22, Math.max(80, W - 36 - cfg.attempts * 20));
    ctx.font = '12px system-ui'; ctx.fillStyle = '#94a3b8';
    ctx.fillText(cfg.hint || '', 12, 42, W - (game.meter != null ? 140 : 24));
    // intentos
    var n = cfg.attempts, r = 7, gap = 6, x0 = W - 12 - n * (2 * r + gap) + gap;
    for (var i = 0; i < n; i++) {
      var st = result.list[i];
      ctx.fillStyle = st === true ? '#22c55e' : st === false ? '#ef4444' : (i === result.list.length ? '#f8fafc' : '#334155');
      ctx.beginPath(); ctx.arc(x0 + i * (2 * r + gap) + r, 20, r, 0, 7); ctx.fill();
    }
    if (game.meter != null) {
      ctx.fillStyle = '#334155'; ctx.fillRect(W - 112, 36, 100, 6);
      ctx.fillStyle = '#facc15'; ctx.fillRect(W - 112, 36, 100 * game.meter, 6);
    }
    ctx.restore();
    if (feedback && feedback.t > 0) {
      var a = Math.min(1, feedback.t * 2);
      ctx.globalAlpha = a; ctx.textAlign = 'center';
      ctx.font = '900 ' + Math.round(Math.min(W, 420) * 0.12) + 'px system-ui';
      ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(2,6,23,.85)';
      ctx.strokeText(feedback.text, W / 2, H * 0.3); ctx.fillStyle = feedback.ok ? '#4ade80' : '#f87171';
      ctx.fillText(feedback.text, W / 2, H * 0.3);
      if (feedback.sub) {
        ctx.font = '600 15px system-ui'; ctx.lineWidth = 4; ctx.strokeText(feedback.sub, W / 2, H * 0.3 + 30);
        ctx.fillStyle = '#e2e8f0'; ctx.fillText(feedback.sub, W / 2, H * 0.3 + 30);
      }
      ctx.globalAlpha = 1; ctx.textAlign = 'left';
    } else if (game.prompt) {
      ctx.textAlign = 'center';
      var fsz = 16; ctx.font = '700 16px system-ui';
      var tw = ctx.measureText(game.prompt).width;
      if (tw > W - 40) { fsz = Math.max(11, Math.floor(16 * (W - 40) / tw)); ctx.font = '700 ' + fsz + 'px system-ui'; tw = ctx.measureText(game.prompt).width; }
      var py = game.controls ? H * 0.52 : H * 0.6;
      ctx.fillStyle = 'rgba(2,6,23,.6)'; ctx.beginPath(); ctx.roundRect(W / 2 - tw / 2 - 12, py - fsz - 4, tw + 24, fsz + 14, 10); ctx.fill();
      ctx.fillStyle = '#facc15'; ctx.fillText(game.prompt, W / 2, py);
      ctx.textAlign = 'left';
    }
    if (!touched && game.tutorial && !(feedback && feedback.t > 0)) drawTutorial(game.tutorial);
    if (pointer && pointer.pts.length > 1) {
      ctx.strokeStyle = 'rgba(250,204,21,.8)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(pointer.pts[0].x, pointer.pts[0].y);
      for (var j = 1; j < pointer.pts.length; j++) ctx.lineTo(pointer.pts[j].x, pointer.pts[j].y);
      ctx.stroke(); ctx.lineCap = 'butt';
    }
  }

  function drawTutorial(tu) {
    var k = (performance.now() % 1700) / 1700, e = Math.min(1, k / 0.6), ease = 1 - Math.pow(1 - e, 3);
    var x1 = tu[0] * W, y1 = tu[1] * H, x2 = tu[2] * W, y2 = tu[3] * H, bend = tu[4];
    var mx = (x1 + x2) / 2 + bend, my = (y1 + y2) / 2;
    function at(t) { var u = 1 - t; return { x: u * u * x1 + 2 * u * t * mx + t * t * x2, y: u * u * y1 + 2 * u * t * my + t * t * y2 }; }
    ctx.globalAlpha = k < 0.8 ? 0.9 : (1 - k) * 4.5;
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.setLineDash([2, 9]);
    ctx.beginPath(); ctx.moveTo(x1, y1);
    for (var i = 1; i <= 12; i++) { var q = at(ease * i / 12); ctx.lineTo(q.x, q.y); }
    ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt';
    var p = at(ease);
    ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(250,204,21,.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, 19 + 4 * Math.sin(k * 12), 0, 7); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ efectos (overlay 2D)
  function buildVignette() {
    vignette = document.createElement('canvas');
    vignette.width = 256; vignette.height = 256;
    var c = vignette.getContext('2d'), gr = c.createRadialGradient(128, 118, 70, 128, 128, 182);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,4,16,.55)');
    c.fillStyle = gr; c.fillRect(0, 0, 256, 256);
  }
  /** Partículas en coordenadas de mundo: 'grass' (al chutar), 'confetti' (gol), 'spark' (parada / robo). */
  function burst(x, y, z, kind, n) {
    var cols = kind === 'confetti' ? [cfg.kit.c1, cfg.kit.c2, '#facc15', '#f8fafc'] : kind === 'spark' ? ['#fde68a', '#f8fafc', '#facc15'] : ['#4ade80', '#166534', '#86efac', '#a16207'];
    n = n || (kind === 'confetti' ? 70 : 16);
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, sp = kind === 'confetti' ? 2 + Math.random() * 5 : 1 + Math.random() * 3;
      fx.parts.push({ x: x, y: y, z: z, vx: Math.cos(a) * sp, vy: (kind === 'confetti' ? 4 : 1.5) + Math.random() * 3, vz: Math.sin(a) * sp * 0.6,
        life: kind === 'confetti' ? 1.6 + Math.random() : 0.5 + Math.random() * 0.4, col: cols[i % cols.length], sz: kind === 'confetti' ? 0.09 : 0.05, kind: kind });
    }
    if (fx.parts.length > 260) fx.parts.splice(0, fx.parts.length - 260);
  }
  function flash(col, k) { fx.flash = k || 0.35; fx.flashCol = col || '255,255,255'; }
  function shake(k) { fx.shake = Math.max(fx.shake, k); }
  function fxUpdate(dt) {
    fx.flash = Math.max(0, fx.flash - dt); fx.shake = Math.max(0, fx.shake - dt * 2.2);
    for (var i = fx.parts.length - 1; i >= 0; i--) {
      var p = fx.parts[i];
      p.life -= dt; if (p.life <= 0) { fx.parts.splice(i, 1); continue; }
      p.vy -= (p.kind === 'confetti' ? 3 : 9) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.kind === 'confetti') { p.vx *= 1 - dt * 1.5; p.vz *= 1 - dt * 1.5; }
      if (p.y < 0) { p.y = 0; p.vy = 0; p.vx *= 0.5; p.vz *= 0.5; }
    }
    // estela del balón: sólo cuando va rápido
    var b = game && game.ball;
    if (b) {
      var lb = fx.lastBall, v = lb ? Math.hypot(b.x - lb.x, b.y - lb.y, b.z - lb.z) / Math.max(dt, 1e-3) : 0;
      if (v > 11) fx.trail.push({ x: b.x, y: b.y, z: b.z, life: 0.22 });
      fx.lastBall = { x: b.x, y: b.y, z: b.z };
    }
    for (var j = fx.trail.length - 1; j >= 0; j--) { fx.trail[j].life -= dt; if (fx.trail[j].life <= 0) fx.trail.splice(j, 1); }
  }
  function fxDraw() {
    if (fx.trail.length > 1) {
      ctx.lineCap = 'round';
      for (var j = 1; j < fx.trail.length; j++) {
        var a = P(fx.trail[j - 1].x, fx.trail[j - 1].y, fx.trail[j - 1].z), b = P(fx.trail[j].x, fx.trail[j].y, fx.trail[j].z);
        if (!a || !b) continue;
        ctx.strokeStyle = 'rgba(255,255,255,' + (fx.trail[j].life * 2).toFixed(2) + ')';
        ctx.lineWidth = Math.max(1, BALL_R * 1.4 * b.s);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }
    for (var i = 0; i < fx.parts.length; i++) {
      var p = fx.parts[i], q = P(p.x, p.y, p.z); if (!q) continue;
      ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = p.col;
      var s = U.clamp(p.sz * q.s, 1.5, p.kind === 'confetti' ? 9 : 4.5);
      if (p.kind === 'confetti') { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(p.life * 9 + i); ctx.fillRect(-s, -s * 0.4, s * 2, s * 0.8); ctx.restore(); }
      else { ctx.beginPath(); ctx.arc(q.x, q.y, s, 0, 7); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    if (vignette) ctx.drawImage(vignette, 0, 0, W, H);
    if (fx.flash > 0) { ctx.fillStyle = 'rgba(' + fx.flashCol + ',' + (fx.flash * 0.9).toFixed(2) + ')'; ctx.fillRect(0, 0, W, H); }
  }

  // ------------------------------------------------------------------ controles: joystick + botones + teclado
  var JOY_R = 56;
  function btnLayout() {
    var c = game && game.controls; if (!c || !c.buttons) return [];
    var by = H - safeBottom - 92;
    return c.buttons.map(function (b, i) {
      var r = i === 0 ? 46 : 38;
      return { id: b.id, label: b.label, key: b.key, r: r, x: i === 0 ? W - 70 : W - 168, y: i === 0 ? by : by + 34, hint: b.hint };
    });
  }
  function joyHome() { return { x: 92, y: H - safeBottom - 112 }; }
  function btnPressed(id) { var p = !!ctrl.pressed[id]; ctrl.pressed[id] = false; return p; }
  function btnHeld(id) { return !!ctrl.held[id]; }
  function resetCtrl() { ctrl.joy = null; ctrl.jx = 0; ctrl.jy = 0; ctrl.held = {}; ctrl.pressed = {}; ctrl.btnPtr = {}; }
  function ctrlDown(p, id) {
    var c = game.controls;
    if (!c) return false;
    var bs = btnLayout();
    for (var i = 0; i < bs.length; i++) {
      if (Math.hypot(p.x - bs[i].x, p.y - bs[i].y) < bs[i].r + 14) {
        ctrl.btnPtr[id] = bs[i].id; ctrl.held[bs[i].id] = true; ctrl.pressed[bs[i].id] = true;
        U.vibrate(12); return true;
      }
    }
    if (c.joy && !ctrl.joy && p.x < W * 0.62 && p.y > H * 0.4) {
      // joystick flotante: nace donde apoyas el pulgar
      ctrl.joy = { id: id, bx: p.x, by: p.y, x: p.x, y: p.y };
      return true;
    }
    return false;
  }
  function ctrlMove(p, id) {
    var j = ctrl.joy;
    if (!j || j.id !== id) return ctrl.btnPtr[id] != null;
    var dx = p.x - j.bx, dy = p.y - j.by, d = Math.hypot(dx, dy);
    if (d > JOY_R) { // la base sigue al dedo si se pasa del borde
      j.bx += dx * (1 - JOY_R / d); j.by += dy * (1 - JOY_R / d); dx = p.x - j.bx; dy = p.y - j.by; d = JOY_R;
    }
    j.x = p.x; j.y = p.y;
    var k = d < 6 ? 0 : 1; // zona muerta
    ctrl.jx = k * dx / JOY_R; ctrl.jy = k * -dy / JOY_R;
    return true;
  }
  function ctrlUp(id) {
    if (ctrl.joy && ctrl.joy.id === id) { ctrl.joy = null; ctrl.jx = 0; ctrl.jy = 0; return true; }
    if (ctrl.btnPtr[id] != null) { ctrl.held[ctrl.btnPtr[id]] = false; delete ctrl.btnPtr[id]; return true; }
    return false;
  }
  var KEYMAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
  function onKey(e) {
    if (!running || !game || !game.controls) return;
    var down = e.type === 'keydown', k = KEYMAP[e.code];
    if (k) { ctrl.keys[k] = down; ctrl.keyMode = true; e.preventDefault(); touched = touched || down; return; }
    btnLayout().forEach(function (b) {
      if (b.key === e.code || (b.key === 'ShiftLeft' && e.code === 'ShiftRight')) { e.preventDefault(); if (down && !ctrl.held[b.id]) ctrl.pressed[b.id] = true; ctrl.held[b.id] = down; touched = true; }
    });
  }
  function readKeys() {
    if (ctrl.joy || !ctrl.keyMode) return;
    var k = ctrl.keys;
    ctrl.jx = (k.r ? 1 : 0) - (k.l ? 1 : 0); ctrl.jy = (k.u ? 1 : 0) - (k.d ? 1 : 0);
    if (!k.r && !k.l && !k.u && !k.d) ctrl.keyMode = false;
  }
  function drawControls() {
    var c = game.controls; if (!c) return;
    var t = performance.now();
    if (c.joy) {
      var j = ctrl.joy, home = joyHome(), bx = j ? j.bx : home.x, by = j ? j.by : home.y;
      var kx = j ? j.x : home.x + (ctrl.jx * JOY_R), ky = j ? j.y : home.y - (ctrl.jy * JOY_R);
      ctx.globalAlpha = j ? 0.95 : 0.55;
      ctx.fillStyle = 'rgba(15,23,42,.45)'; ctx.strokeStyle = 'rgba(248,250,252,.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(bx, by, JOY_R, 0, 7); ctx.fill(); ctx.stroke();
      // marcas de dirección
      ctx.fillStyle = 'rgba(248,250,252,.5)';
      [0, 1.571, 3.142, 4.712].forEach(function (a) { var cx = bx + Math.cos(a) * (JOY_R - 11), cy = by + Math.sin(a) * (JOY_R - 11); ctx.beginPath(); ctx.arc(cx, cy, 2.5, 0, 7); ctx.fill(); });
      var gr = ctx.createRadialGradient(kx - 6, ky - 6, 2, kx, ky, 27);
      gr.addColorStop(0, '#f8fafc'); gr.addColorStop(1, '#94a3b8');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(kx, ky, 25, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
      if (!touched) { // tutorial: el pulgar fantasma mueve el joystick
        var ph = (t % 2000) / 2000, a2 = Math.sin(ph * 6.283) * 0.9;
        var gx = home.x + Math.sin(a2) * JOY_R * 0.8, gy = home.y - Math.cos(a2) * JOY_R * 0.5;
        ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(gx, gy, 12, 0, 7); ctx.fill();
        ctx.font = '700 12px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#f8fafc';
        ctx.fillText('MUÉVETE', home.x, home.y - JOY_R - 12); ctx.textAlign = 'left';
      }
    }
    btnLayout().forEach(function (b) {
      var held = ctrl.held[b.id], cd = c.cooldown ? c.cooldown(b.id) : 0, glow = c.glow ? c.glow(b.id) : false;
      ctx.save(); ctx.translate(b.x, b.y);
      if (glow) { ctx.strokeStyle = 'rgba(250,204,21,' + (0.5 + 0.5 * Math.sin(t / 70)).toFixed(2) + ')'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, b.r + 7, 0, 7); ctx.stroke(); }
      var gr2 = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.4, 2, 0, 0, b.r);
      var base = b.id === c.buttons[0].id ? ['#fde047', '#ca8a04'] : ['#93c5fd', '#2563eb'];
      gr2.addColorStop(0, held ? base[1] : base[0]); gr2.addColorStop(1, held ? '#422006' : base[1]);
      ctx.globalAlpha = cd > 0 ? 0.45 : 0.92;
      ctx.fillStyle = gr2; ctx.beginPath(); ctx.arc(0, 0, b.r * (held ? 0.93 : 1), 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.stroke();
      if (cd > 0) { ctx.fillStyle = 'rgba(2,6,23,.55)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, b.r, -1.571, -1.571 + cd * 6.283); ctx.fill(); }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0f172a'; ctx.font = '900 ' + (b.r > 40 ? 14 : 12) + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(b.label, 0, 1); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      ctx.restore();
    });
  }

  // ------------------------------------------------------------------ gestos
  function analyse(pts) {
    var a = pts[0], b = pts[pts.length - 1];
    var dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    var dt = Math.max(16, b.t - a.t);
    var dev = 0;
    for (var i = 1; i < pts.length - 1; i++) {
      var d = ((pts[i].x - a.x) * dy - (pts[i].y - a.y) * dx) / len;
      if (Math.abs(d) > Math.abs(dev)) dev = d;
    }
    // dev > 0: el trazo se curva hacia la izquierda de la cuerda (en pantalla)
    return { dx: dx, dy: dy, len: len, speed: len / dt, curve: U.clamp(dev / len, -0.5, 0.5), sx: a.x, sy: a.y, ex: b.x, ey: b.y };
  }
  function pos(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; }
  function onDown(e) {
    e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch (er) { /* noop */ }
    var p = pos(e);
    touched = true;
    if (ctrlDown(p, e.pointerId)) return;
    if (game.controls && !game.controls.swipe) return;
    pointer = { id: e.pointerId, pts: [p] };
  }
  function onMove(e) {
    var p = pos(e);
    if (ctrlMove(p, e.pointerId)) { e.preventDefault(); return; }
    if (!pointer || pointer.id !== e.pointerId) return;
    e.preventDefault();
    var last = pointer.pts[pointer.pts.length - 1];
    if (Math.hypot(p.x - last.x, p.y - last.y) > 3) pointer.pts.push(p);
    if (pointer.pts.length > 2 && game.onDrag) game.onDrag(analyse(pointer.pts));
  }
  function onUp(e) {
    if (ctrlUp(e.pointerId)) { e.preventDefault(); return; }
    if (!pointer || pointer.id !== e.pointerId) return;
    e.preventDefault();
    var pts = pointer.pts; pts.push(pos(e)); pointer = null;
    var sw = analyse(pts);
    if (game.onDrag) game.onDrag(null);
    if (sw.len < 14 && pts[pts.length - 1].t - pts[0].t < 300) { if (game.onTap) game.onTap(sw); }
    else if (game.onSwipe) game.onSwipe(sw);
  }

  // ------------------------------------------------------------------ control de intentos
  function attemptDone(ok, text, sub) {
    result.list.push(ok); if (ok) result.ok++;
    feedback = { text: text, sub: sub, ok: ok, t: 1.3 };
    if (ok) { U.sfx.goal(); U.vibrate([30, 40, 60]); flash('255,255,255', 0.25); if (use3D) R3.excite(2.5); }
    else { U.sfx.fail(); U.vibrate(80); shake(0.6); }
  }
  function nextOrFinish() {
    if (result.list.length >= cfg.attempts) {
      finish();
    } else { game.reset(result.list.length); if (game.arena != null) setArena(game.arena); fx.trail.length = 0; fx.lastBall = null; }
  }
  function finish() {
    if (!running) return;
    running = false; cancelAnimationFrame(raf);
    var r = { successes: result.ok, attempts: cfg.attempts, list: result.list.slice() };
    setTimeout(function () { onDoneCb && onDoneCb(r); }, 50);
  }

  // ================================================================== MODOS
  var modes = {};

  // ---------- TIRO / FALTA / PENALTI ----------
  modes.shot = function () {
    var g = { phase: 'aim', t: 0, ghost: null };
    var r = U.rng, mode = cfg.mode;
    g.reset = function (i) {
      g.phase = 'aim'; g.t = 0; g.ghost = null; g.kick = 0; g.prompt = 'Desliza para chutar';
      g.goalZ = mode === 'penalty' ? 11 : mode === 'freekick' ? 18 + r() * 4 : 15 + r() * 6;
      g.arena = g.goalZ;
      var bx = mode === 'penalty' ? 0 : (r() - 0.5) * (mode === 'freekick' ? 10 : 12);
      g.ball = { x: bx, y: BALL_R, z: 0, vx: 0, vy: 0, vz: 0, ax: 0, spin: 0 }; g.ball0x = bx;
      cam.x = bx; cam.y = 0.95; cam.z = -1.6; cam.roll = 0;
      g.keeper = { x: 0, z: g.goalZ - 0.4, tx: 0, dive: 0, diveDir: 0, react: 0, jump: 0, stay: false };
      g.wall = [];
      if (mode === 'freekick') {
        var wz = 9.15, dirX = (0 - bx) / g.goalZ, cx = bx + dirX * wz + (bx > 0 ? 0.6 : -0.6) * (bx === 0 ? 0 : 1);
        var n = 2 + (cfg.diff > 0.3 ? 1 : 0) + (cfg.diff > 0.6 ? 1 : 0);
        for (var k = 0; k < n; k++) g.wall.push({ x: cx + (k - (n - 1) / 2) * 0.55, z: wz, jump: 0 });
      }
      g.defs = [];
      if (mode === 'shot' && cfg.diff > 0.3) g.defs.push({ x: bx + (r() - 0.5) * 3, z: 5 + r() * 3, run: 0 });
    };
    g.target = function (sw) {
      var dz = g.goalZ - g.ball.z;
      var ratio = sw.dx / Math.max(30, -sw.dy);
      var tx = g.ball.x + ratio * dz * 0.55;
      var lift = (-sw.dy) / (H * 0.5);
      var ty = U.clamp(lift * 2.7 - 0.25, BALL_R, 6);
      return { x: tx, y: ty };
    };
    g.plan = function (tg, sw) {
      var b = g.ball, vz = 15 + U.clamp(sw.speed, 0.35, 2.6) * 7, t = (g.goalZ - b.z) / vz;
      var ax = -sw.curve * 34;                     // efecto: hacia el interior de la curva
      return { vz: vz, t: t, ax: ax, vx: (tg.x - b.x - 0.5 * ax * t * t) / t, vy: (tg.y - b.y) / t + 0.5 * G * t };
    };
    g.onDrag = function (sw) {
      if (!sw || g.phase !== 'aim' || sw.dy > -10) { g.ghost = null; return; }
      var tg = g.target(sw); g.ghost = { tg: tg, pl: g.plan(tg, sw) };
    };
    g.onSwipe = function (sw) {
      if (g.phase !== 'aim' || sw.dy > -15) return;
      var tg = g.target(sw), b = g.ball;
      var err = (1 - cfg.skill) * 0.7;
      tg.x += gauss(r) * err; tg.y = Math.max(BALL_R, tg.y + gauss(r) * err * 0.6);
      var pl = g.plan(tg, sw), t = pl.t;
      b.vz = pl.vz; b.ax = pl.ax; b.vx = pl.vx; b.vy = pl.vy;
      g.phase = 'fly'; g.t = 0; g.kick = 1; g.prompt = null; g.ghost = null;
      U.sfx.kick(); U.vibrate(20); burst(b.x, 0.05, b.z + 0.1, 'grass');
      // Portero: calcula punto de cruce y decide
      var k = g.keeper, cross = b.x + b.vx * t + 0.5 * b.ax * t * t;
      k.react = (mode === 'penalty' ? 0 : 0.36 - cfg.diff * 0.2);
      if (mode === 'penalty') {
        var guessRight = r() < 0.3 + cfg.diff * 0.35;
        var side = Math.abs(cross) < 0.8 ? 0 : Math.sign(cross);
        var others = [-1, 0, 1].filter(function (v) { return v !== side; });
        var choice = guessRight ? side : others[r() < 0.5 ? 0 : 1];
        k.tx = choice * 1.9; k.stay = choice === 0;
      } else k.tx = cross + gauss(r) * (0.65 + (1 - cfg.diff) * 1.0);
      g.cross = cross; g.tFly = t;
    };
    g.timeScale = function () {
      var b = g.ball; return g.phase === 'fly' && g.keeper.z - b.z < 3 && g.keeper.z - b.z > -0.5 ? 0.35 : 1;
    };
    g.tutorial = [0.5, 0.86, 0.66, 0.5, 30];
    g.update = function (dt) {
      var b = g.ball, k = g.keeper;
      g.kick = Math.max(0, g.kick - dt * 4);
      g.defs.forEach(function (d) { d.run += dt * 8; d.x += (b.x - d.x) * dt * 0.6; d.z -= dt * 1.2; });
      if (g.phase === 'aim') { k.x = Math.sin(performance.now() / 600) * 0.4; return; }
      g.t += dt;
      if (g.phase === 'fly' || g.phase === 'end') {
        var cz = Math.min(b.z - 3.5, g.goalZ - 9);
        if (cz > cam.z) cam.z += (cz - cam.z) * Math.min(1, dt * 3);
        cam.x += (b.x * 0.5 + g.ball0x * 0.5 - cam.x) * Math.min(1, dt * 2);
      }
      if (g.phase === 'fly') {
        b.vx += b.ax * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy -= G * dt; b.spin += dt * 20;
        if (b.y < BALL_R) { b.y = BALL_R; b.vy = -b.vy * 0.45; b.vz *= 0.92; }
        // barrera salta y bloquea
        g.wall.forEach(function (w) {
          if (b.z < w.z) w.jump = Math.min(0.1 + cfg.diff * 0.35, w.jump + dt * 2.5);
          if (Math.abs(b.z - w.z) < 0.3 && Math.abs(b.x - w.x) < 0.3 && b.y < 1.85 + w.jump) { g.phase = 'end'; b.vz = -4; b.vy = 3; attemptDone(false, 'BARRERA', 'Usa el efecto para rodearla'); }
        });
        g.defs.forEach(function (d) {
          if (g.phase === 'fly' && Math.abs(b.z - d.z) < 0.3 && Math.abs(b.x - d.x) < 0.35 && b.y < 1.8) { g.phase = 'end'; b.vz = -3; b.vy = 2; attemptDone(false, 'BLOQUEADO'); }
        });
        // portero
        if (g.t > k.react) {
          var spd = (mode === 'penalty' ? 9 : 1.6 + cfg.diff * 1.8);
          k.x += U.clamp(k.tx - k.x, -spd * dt, spd * dt);
          var tl = (k.z - b.z) / b.vz;
          if ((tl < 0.38 || mode === 'penalty') && !k.stay) k.dive = Math.min(1, k.dive + dt * 4);
          k.diveDir = Math.sign(k.tx - k.x || g.cross - k.x || 1);
        }
        if (g.phase === 'fly' && b.z >= k.z) {
          var reach = 0.35 + cfg.diff * 0.3 + k.dive * (0.45 + cfg.diff * 0.3);
          var kh = k.dive > 0.5 ? 1.7 : 2.3;
          var dx = Math.abs(b.x - k.x);
          var inGoal = Math.abs(b.x) < GOAL_W - BALL_R && b.y < GOAL_H - BALL_R;
          if (inGoal && dx < reach && b.y < kh) {
            g.phase = 'end'; b.vz = -6; b.vx = (b.x - k.x) * 3; b.vy = 2;
            attemptDone(false, 'PARADA', 'El portero adivinó'); burst(b.x, b.y, b.z, 'spark');
          } else if (b.z >= g.goalZ) {
            g.phase = 'end';
            if (inGoal) { b.vz = 1; b.vx *= 0.1; b.vy *= 0.2; g.netHit = 0.4; attemptDone(true, '¡GOOOL!'); burst(b.x, b.y, b.z, 'confetti'); shake(0.5); }
            else {
              var post = Math.abs(Math.abs(b.x) - GOAL_W) < 0.25 && b.y < GOAL_H + 0.2 || (Math.abs(b.y - GOAL_H) < 0.2 && Math.abs(b.x) < GOAL_W);
              attemptDone(false, post ? '¡AL PALO!' : 'FUERA', b.y > GOAL_H ? 'Demasiado alto: desliza menos' : 'Ajusta la dirección');
            }
          }
        }
        if (g.phase === 'fly' && (b.z > g.goalZ + 6 || g.t > 4)) { g.phase = 'end'; attemptDone(false, 'FUERA'); }
      } else if (g.phase === 'end') {
        b.vx *= 0.96; b.x += b.vx * dt; b.z += b.vz * dt; b.y = Math.max(BALL_R, b.y + b.vy * dt); b.vy -= G * dt;
        if (b.z > g.goalZ + 1.5) { b.z = g.goalZ + 1.5; b.vz = 0; }
        if (g.netHit) g.netHit -= dt;
        if (feedback.t <= 0) nextOrFinish();
      }
    };
    g.draw = function () {
      drawBoxLines(g.goalZ);
      var ents = [];
      ents.push({ z: g.goalZ + 0.01, d: function () { drawGoal(g.goalZ, g.netHit > 0); } });
      var k = g.keeper;
      ents.push({ z: k.z, d: function () { person(k.x, k.z, gkOpp, { id: 'k', dive: k.dive * 1.2 * k.diveDir, jump: k.dive * 0.4, arms: true, gloves: true, crouch: g.phase === 'aim' ? 0.25 : 0 }); } });
      g.wall.forEach(function (w, i) { ents.push({ z: w.z, d: function () { person(w.x, w.z, cfg.opp, { id: 'w' + i, jump: w.jump, arms: w.jump > 0.1 }); } }); });
      g.defs.forEach(function (d, i) { ents.push({ z: d.z, d: function () { person(d.x, d.z, cfg.opp, { id: 'd' + i, run: d.run }); } }); });
      ents.push({ z: g.ball.z, d: function () { drawBall(g.ball); } });
      ents.sort(function (a, b) { return b.z - a.z; }).forEach(function (e) { e.d(); });
      if (g.ghost) {
        // trayectoria prevista (sin el error de ejecución): muestra el efecto en vivo
        var pl = g.ghost.pl, b0 = g.ball;
        ctx.fillStyle = 'rgba(250,204,21,.85)';
        for (var i = 1; i <= 16; i++) {
          var tt = pl.t * i / 16, q = P(b0.x + pl.vx * tt + 0.5 * pl.ax * tt * tt, Math.max(BALL_R, b0.y + pl.vy * tt - 0.5 * G * tt * tt), b0.z + pl.vz * tt);
          if (q) { ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1.5, 0.06 * q.s), 0, 7); ctx.fill(); }
        }
        var p = P(g.ghost.tg.x, g.ghost.tg.y, g.goalZ);
        if (p) { ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(6, 0.25 * p.s), 0, 7); ctx.stroke(); }
      }
      drawBoots(g.kick, 0);
    };
    return g;
  };
  modes.freekick = modes.shot; modes.penalty = modes.shot;

  // ---------- PASE AL HUECO ----------
  modes.pass = function () {
    var g = {}, r = U.rng;
    g.reset = function () {
      cam.x = 0; cam.y = 1.15; cam.z = -1.7; cam.roll = 0; g.arena = 58;
      g.phase = 'aim'; g.t = 0; g.kick = 0; g.ghost = null; g.prompt = 'Desliza al espacio por delante del compañero';
      var side = r() < 0.5 ? -1 : 1;
      g.mate = { x: side * (3.2 + r() * 2.5), z: 13 + r() * 5, vx: -side * (1.0 + r() * 1.2), vz: 5 + cfg.diff * 1.5, run: 0 };
      g.tutorial = [0.5, 0.86, 0.5 + side * 0.14, 0.56, 0];
      g.ball = { x: 0, y: BALL_R, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 };
      g.defs = [];
      var n = 1 + Math.round(cfg.diff * 2);
      for (var i = 0; i < n; i++) g.defs.push({ x: (r() - 0.5) * 12, z: 7 + r() * 10, run: 0, home: 0 });
      g.defs.push({ x: g.mate.x + side * 1.2, z: g.mate.z - 1.5, run: 0, marker: true });
      g.defs.forEach(function (d) { d.home = d.x; });
    };
    g.target = function (sw) {
      var ang = Math.atan2(sw.dx, -sw.dy), dist = U.clamp(sw.len / (H * 0.55), 0.15, 1.1) * 32;
      return { x: Math.sin(ang) * dist, z: Math.cos(ang) * dist };
    };
    g.onDrag = function (sw) { g.ghost = (sw && g.phase === 'aim' && sw.dy < -10) ? g.target(sw) : null; };
    g.onSwipe = function (sw) {
      if (g.phase !== 'aim' || sw.dy > -10) return;
      var tg = g.target(sw), b = g.ball, err = (1 - cfg.skill) * 2.2;
      tg.x += gauss(r) * err; tg.z += gauss(r) * err;
      var dist = Math.hypot(tg.x, tg.z), lob = sw.speed > 1.9;
      var v = lob ? 13 : 15 + U.clamp(sw.speed, 0.3, 1.9) * 5;
      var t = dist / v;
      b.vx = tg.x / t; b.vz = tg.z / t; b.vy = lob ? G * t / 2 : 0; b.lob = lob; b.tg = tg; b.tLeft = t;
      g.phase = 'fly'; g.t = 0; g.kick = 1; g.prompt = null; g.ghost = null;
      U.sfx.kick(); burst(0, 0.05, 0.1, 'grass');
    };
    g.update = function (dt) {
      var b = g.ball, m = g.mate;
      g.kick = Math.max(0, g.kick - dt * 4);
      g.t += dt;
      if (g.phase !== 'end') {
        if (g.phase === 'fly' && b.tg) {
          // el compañero ajusta su desmarque hacia el balón (como haría un jugador real)
          var adj = 2.2 - cfg.diff * 0.8, tdx = b.tg.x - m.x, tdz = b.tg.z - m.z, tl = Math.hypot(tdx, tdz);
          if (tl < 7) { m.x += U.clamp(tdx, -adj * dt, adj * dt); m.z += U.clamp(tdz, -adj * dt, adj * dt) * 0.5; }
        }
        m.x += m.vx * dt; m.z += m.vz * dt; m.run += dt * 10;
        g.defs.forEach(function (d) {
          d.run += dt * 8;
          if (d.marker) { d.x += (m.x - d.x) * dt * (0.8 + cfg.diff); d.z += (m.z - 1.2 - d.z) * dt * 1.5; }
          else if (g.phase === 'fly') { var px = b.x + b.vx * 0.4, pz = b.z + b.vz * 0.4; var sp = 1.6 + cfg.diff * 2; var dx = px - d.x, dz = pz - d.z, l = Math.hypot(dx, dz) || 1; d.x += dx / l * sp * dt; d.z += dz / l * sp * dt * 0.5; }
          else d.x = d.home + Math.sin(performance.now() / 700 + d.home) * 0.6;
        });
      }
      if (g.phase === 'aim' && m.z > 32) { g.phase = 'end'; attemptDone(false, 'TARDE', 'Pasa antes de que se adelante'); }
      if (g.phase === 'fly') {
        b.x += b.vx * dt; b.z += b.vz * dt; b.spin += dt * 15;
        if (b.lob) { b.y += b.vy * dt; b.vy -= G * dt; if (b.y < BALL_R) { b.y = BALL_R; b.vy = -b.vy * 0.3; b.lob = Math.abs(b.vy) > 1; } }
        else { b.vx *= (1 - dt * 0.25); b.vz *= (1 - dt * 0.25); }
        for (var i = 0; i < g.defs.length; i++) {
          var d = g.defs[i], reach = 0.42 + cfg.diff * 0.3;
          var dd = Math.hypot(b.x - d.x, b.z - d.z);
          if (d.marker && dd > Math.hypot(b.x - m.x, b.z - m.z) - 0.3) continue; // el marcador va por detrás del receptor
          if (b.y < 1.6 && dd < reach) { g.phase = 'end'; attemptDone(false, 'INTERCEPTADO'); burst(b.x, b.y, b.z, 'spark', 10); return; }
        }
        if (Math.hypot(b.x - m.x, b.z - m.z) < 1.9 - cfg.diff * 0.4 && b.y < 1.8) { g.phase = 'end'; attemptDone(true, '¡PASE PERFECTO!'); return; }
        var sp = Math.hypot(b.vx, b.vz);
        if (g.t > 4 || b.z > m.z + 8 || sp < 2 || Math.abs(b.x) > 30) { g.phase = 'end'; attemptDone(false, 'PASE PERDIDO', 'Adelanta más o menos el balón'); }
      } else if (g.phase === 'end' && feedback.t <= 0) nextOrFinish();
    };
    g.draw = function () {
      if (!use3D) line3(-34, 52.5, 34, 52.5);
      var ents = [], mt = g.mate;
      ents.push({ z: mt.z, d: function () { person(mt.x, mt.z, cfg.kit, { id: 'm', run: mt.run, back: true, face: Math.atan2(mt.vx, mt.vz), arms: g.phase === 'aim' && Math.sin(performance.now() / 200) > 0 }); } });
      g.defs.forEach(function (d, i) { ents.push({ z: d.z, d: function () { person(d.x, d.z, cfg.opp, { id: 'd' + i, run: d.run }); } }); });
      ents.push({ z: g.ball.z, d: function () { drawBall(g.ball); } });
      ents.sort(function (a, b) { return b.z - a.z; }).forEach(function (e) { e.d(); });
      if (g.phase === 'aim') { var p = P(g.mate.x, 2.3, g.mate.z); if (p) { ctx.fillStyle = '#facc15'; ctx.font = '700 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText('▼', p.x, p.y); ctx.textAlign = 'left'; } }
      if (g.phase === 'aim' && cfg.diff < 0.35) {
        var m = g.mate, lx = m.x + m.vx * 1.1, lz = m.z + m.vz * 1.1, lp = P(lx, 0.05, lz);
        ctx.setLineDash([5, 5]); ring(lx, lz, 'rgba(74,222,128,.9)', 1.3); ctx.setLineDash([]);
        if (lp) { ctx.fillStyle = '#4ade80'; ctx.font = '700 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('hueco', lp.x, lp.y + 16); ctx.textAlign = 'left'; }
      }
      if (g.ghost) ring(g.ghost.x, g.ghost.z, '#facc15', 1.0);
      drawBoots(g.kick, 0);
    };
    return g;
  };

  // ---------- REGATE (joystick + SPRINT + REGATE) ----------
  // Circuito continuo con un rival por intento. Cada rival telegrafía su entrada (se agacha + aro rojo):
  // si pulsas REGATE justo entonces, se tira al sitio donde estaba el balón y le dejas atrás.
  modes.dribble = function () {
    var g = {}, r = U.rng, GAP = 16, START = 16, CD = 0.9;
    g.arena = 100;
    g.controls = {
      joy: true,
      buttons: [{ id: 'skill', label: 'REGATE', key: 'Space' }, { id: 'sprint', label: 'SPRINT', key: 'ShiftLeft' }],
      cooldown: function (id) { return id === 'skill' ? g.cd / CD : 0; },
      glow: function (id) { return id === 'skill' && cfg.diff < 0.5 && g.threat(); }
    };
    g.reset = function (i) {
      if (i > 0) return; // circuito continuo: un solo montaje
      g.x = 0; g.z = -1.2; g.v = 0; g.lat = 0; g.run = 0; g.stam = 1; g.meter = 1; g.cd = 0; g.move = null; g.stun = 0; g.slow = 0; g.protect = 0; g.finished = false;
      cam.x = 0; cam.y = 1.3; cam.z = g.z; cam.roll = 0;
      g.ball = { x: 0, y: BALL_R, z: 0.8, spin: 0, vx: 0, vz: 0, loose: 0 };
      g.prompt = 'Joystick para moverte · REGATE cuando el rival se lance';
      g.defs = [];
      var types = ['press', 'jockey', 'block'];
      for (var k = 0; k < cfg.attempts; k++) {
        var hx = (r() - 0.5) * 6;
        g.defs.push({ type: k === 0 ? 'press' : types[r.int(0, 2)], x: hx, home: hx, z: START + k * GAP, st: 'idle', t: 0, run: 0, crouch: 0, slide: 0,
          svx: 0, svz: 0, fooled: false, done: false, react: 0, windT: 0 });
      }
      g.end = START + (cfg.attempts - 1) * GAP + 8;
    };
    g.active = function () { for (var i = 0; i < g.defs.length; i++) if (!g.defs[i].done) return g.defs[i]; return null; };
    g.threat = function () { var d = g.active(); return !!d && (d.st === 'wind' || (d.st === 'slide' && d.t < 0.12)) && d.z - g.ball.z < 4.8; };
    g.timeScale = function () { return g.slow > 0 ? 0.4 : 1; };
    function doMove(jx) {
      var d = g.active();
      var dir = Math.abs(jx) > 0.25 ? Math.sign(jx) : (d ? (d.x > g.ball.x ? -1 : 1) : 1); // por defecto, hacia el lado libre
      g.move = { t: 0, dir: dir }; g.cd = CD; g.protect = 0.35; U.sfx.tap(); U.vibrate(15);
      if (!d) return;
      var dist = d.z - g.ball.z;
      // ventana buena: la parte final del amago de entrada o el arranque del tackle (no el principio, ni un amago falso)
      var win = (d.st === 'wind' && d.t > d.windT * 0.3 && !d.fake) || (d.st === 'slide' && d.t < 0.04 + cfg.skill * 0.1 + (1 - cfg.diff) * 0.1);
      if (win && dist < 4.8 && !d.fooled) {
        d.fooled = true; d.foolX = g.ball.x; g.slow = 0.45;
        feedback = { text: '¡AMAGO!', ok: true, t: 0.55 };
        burst(g.ball.x, 0.1, g.ball.z, 'grass', 10);
        if (use3D) R3.excite(0.8);
      } else if (d.st === 'approach' && dist < 7) {
        d.react = 0.1 + (1 - cfg.diff) * 0.25; // amago a destiempo: el rival duda un instante, pero no se tira
      }
    }
    function steal(d, slide) {
      d.done = true; d.stole = true;
      var b = g.ball;
      b.loose = 0.9; b.vx = (r() - 0.5) * 6; b.vz = slide ? 3 : -2; g.stun = 0.9; g.move = null; g.v *= 0.3;
      if (!slide) { d.st = 'away'; d.t = 0; } else { d.svx *= 0.25; d.svz *= 0.25; }
      attemptDone(false, 'ROBO', d.type === 'jockey' ? 'Cambia de ritmo antes de llegar' : 'Pulsa REGATE cuando se agache');
      feedback.t = 0.9; burst(b.x, 0.1, b.z, 'grass', 14);
    }
    g.update = function (dt) {
      if (g.finished) { if (feedback.t <= 0) finish(); return; }
      var b = g.ball;
      g.cd = Math.max(0, g.cd - dt); g.slow = Math.max(0, g.slow - dt); g.protect = Math.max(0, g.protect - dt); g.stun = Math.max(0, g.stun - dt);
      if (g.z > 5) g.prompt = null;
      var jx = U.clamp(ctrl.jx, -1, 1), jy = U.clamp(ctrl.jy, -1, 1);
      var sprint = btnHeld('sprint') && g.stam > 0.05 && g.stun <= 0;
      g.stam = U.clamp(g.stam + (sprint ? -0.36 : 0.13) * dt, 0, 1); g.meter = g.stam;
      var base = 4.6 + cfg.skill * 1.2;
      var target = g.stun > 0 ? 0.8 : base * (1 + jy * 0.35) + (sprint ? 3.2 : 0);
      g.v += (target - g.v) * Math.min(1, dt * 3.5);
      var lat = jx * (3.2 + cfg.skill * 1.4) * (sprint ? 0.75 : 1) * (g.stun > 0 ? 0.3 : 1);
      if (btnPressed('skill') && g.cd <= 0 && g.stun <= 0 && b.loose <= 0) doMove(jx);
      if (g.move) { g.move.t += dt; lat += g.move.dir * 8 * Math.max(0, 1 - g.move.t / 0.26); if (g.move.t > 0.3) g.move = null; }
      g.lat = lat;
      g.x = U.clamp(g.x + lat * dt, -7, 7); g.z += g.v * dt; g.run += g.v * dt * 1.7;
      cam.x += (g.x - cam.x) * Math.min(1, dt * 10); cam.z = g.z;
      cam.y = 1.3 + Math.abs(Math.sin(g.run * 0.5)) * 0.035;
      cam.roll += (lat / 9 * 0.07 - cam.roll) * Math.min(1, dt * 6);
      // balón: conducción pegada; en sprint te lo adelantas (más vulnerable)
      if (b.loose > 0) {
        b.loose -= dt; b.x += b.vx * dt; b.z += b.vz * dt; b.vx *= 1 - dt * 2; b.vz *= 1 - dt * 2; b.spin += dt * 6;
        if (b.loose <= 0) { b.x = g.x; b.z = g.z + 2.0; }
      } else {
        var lead = (sprint ? 2.7 : 2.0) + Math.abs(Math.sin(g.run * 0.5)) * (sprint ? 0.45 : 0.18);
        b.x += (g.x + jx * 0.22 - b.x) * Math.min(1, dt * 9); b.z = g.z + lead; b.spin += dt * g.v * 3;
      }
      b.y = BALL_R;
      g.defs.forEach(function (d) {
        var dist = d.z - b.z, dx = b.x - d.x;
        d.t += dt; d.react = Math.max(0, d.react - dt);
        if (d.st === 'idle') {
          d.run += dt * 3; d.x = d.home + Math.sin(d.t * 2 + d.z) * 0.4;
          if (dist < 13 && !d.done && g.active() === d) { d.st = 'approach'; d.t = 0; }
        } else if (d.st === 'approach') {
          d.run += dt * 7;
          var track = (2.6 + cfg.diff * 4.2) * (d.react > 0 ? 0.15 : 1);
          d.x += U.clamp(dx, -track * dt, track * dt);
          if (d.type === 'press') d.z -= (2.4 + cfg.diff * 2) * dt;
          else if (d.type === 'jockey') d.z += g.v * 0.5 * dt;
          else d.z -= 0.8 * dt;
          var trig = d.type === 'press' ? 3.3 + cfg.diff * 0.8 : d.type === 'jockey' ? 2.3 + cfg.diff * 0.6 : 2.8 + cfg.diff * 0.7;
          if (dist < trig && d.react <= 0 && b.loose <= 0) {
            d.st = 'wind'; d.t = 0; d.windT = (0.5 - cfg.diff * 0.3) * (d.faked ? 0.8 : 1);
            if (dist < 1.8) d.windT = 0.12; // ya encima: entrada casi inmediata
            d.fake = !d.faked && r() < Math.max(0, cfg.diff - 0.2) * 1.1; // en categorías altas, a veces amaga la entrada
          }
          if (dist < 0.7 && Math.abs(dx) < 0.6 && g.protect <= 0 && b.loose <= 0) steal(d, false);
        } else if (d.st === 'wind') {
          d.run += dt * 3; d.crouch = Math.min(1, d.t / d.windT);
          var tr2 = (1.2 + cfg.diff * 2.5);
          d.x += U.clamp(dx, -tr2 * dt, tr2 * dt);
          if (dist < 0.8 && Math.abs(dx) < 0.7 && g.protect <= 0 && b.loose <= 0 && !d.fooled) { steal(d, false); return; }
          if (d.fake && dist < 1.4) { d.fake = false; d.faked = true; d.windT = d.t; } // le has encimado: entra de verdad
          if (d.fake && d.t >= d.windT * 1.7) { d.fake = false; d.faked = true; d.st = 'approach'; d.t = 0; d.crouch = 0; d.react = 0.05; }
          else if (!d.fake && d.t >= d.windT) {
            // se lanza hacia donde cree que estará el balón (anticipa más en dificultad alta)
            var tt = 0.32, lx = d.fooled ? d.foolX : b.x + g.lat * tt * (0.5 + cfg.diff * 0.5), lz = b.z + g.v * tt;
            d.st = 'slide'; d.t = 0;
            var ddx = lx - d.x, ddz = lz - d.z, l = Math.hypot(ddx, ddz) || 1, sp = Math.min(11, l / tt);
            d.svx = ddx / l * sp; d.svz = ddz / l * sp;
          }
        } else if (d.st === 'slide') {
          d.slide = Math.min(1, d.t / 0.12); d.crouch = 0;
          d.x += d.svx * dt; d.z += d.svz * dt;
          var reach = (0.55 + cfg.diff * 0.75) * (d.fooled ? 0.3 : 1) * (g.protect > 0 ? 0.75 : 1);
          if (!d.done && b.loose <= 0 && Math.hypot(b.x - d.x, b.z - d.z) < reach) steal(d, true);
          if (d.t > 0.4) { d.st = 'down'; d.t = 0; }
        } else if (d.st === 'down') {
          d.slide = 1; d.svx *= 1 - dt * 6; d.svz *= 1 - dt * 6; d.x += d.svx * dt; d.z += d.svz * dt;
        } else if (d.st === 'away') {
          d.run += dt * 8; d.x += (d.x > 0 ? 1 : -1) * dt * 3; d.z += dt * 2;
        }
        if (!d.done && dist < -0.5) {
          d.done = true;
          attemptDone(true, d.fooled ? '¡REGATE PERFECTO!' : '¡REGATE!'); feedback.t = 0.8;
          if (d.fooled) burst(b.x, 0.3, b.z + 1, 'spark', 14);
        }
      });
      if (g.z > g.end) { g.finished = true; feedback = { text: 'FIN DEL CIRCUITO', sub: result.ok + '/' + cfg.attempts + ' regates', ok: result.ok >= cfg.attempts * 0.6, t: 1.2 }; }
    };
    g.draw = function () {
      for (var z = Math.ceil(cam.z / 8) * 8; z < cam.z + 70; z += 8) { cone(-7.8, z); cone(7.8, z); }
      line3(-8, g.end, 8, g.end, '#facc15', 0.3);
      var ents = [];
      g.defs.forEach(function (d, i) {
        if (d.z < cam.z + (d.st === 'slide' || d.st === 'down' ? 1.8 : 0.7) || d.z > cam.z + 80) return;
        ents.push({ z: d.z, d: function () {
          if (d.st === 'wind') ring(d.x, d.z, 'rgba(239,68,68,' + (0.5 + d.crouch * 0.5).toFixed(2) + ')', 0.7 + d.crouch * 0.4);
          var face = d.st === 'slide' || d.st === 'down' ? Math.atan2(d.svx, d.svz || -1) : null;
          person(d.x, d.z, cfg.opp, { id: 'd' + i, run: d.st === 'down' ? 0 : d.run, crouch: d.crouch * 0.8, slide: d.slide, face: face, dive: use3D ? 0 : d.slide * 1.2 });
        } });
      });
      ents.push({ z: g.ball.z, d: function () { drawBall(g.ball); } });
      ents.sort(function (a, b) { return b.z - a.z; }).forEach(function (e) { e.d(); });
      var d = g.active();
      if (d && d.st === 'wind') { var p = P(d.x, 2.15, d.z); if (p) { ctx.fillStyle = '#ef4444'; ctx.font = '900 ' + Math.round(Math.max(18, 0.5 * p.s)) + 'px system-ui'; ctx.textAlign = 'center'; ctx.fillText('!', p.x, p.y); ctx.textAlign = 'left'; } }
      var touch = Math.pow(Math.max(0, Math.sin(g.run * 0.5)), 8) * 0.25;
      drawBoots(touch, g.stun > 0 ? 0 : g.run);
    };
    return g;
  };

  // ---------- ENTRADA DEFENSIVA (joystick + ENTRADA) ----------
  modes.tackle = function () {
    var g = {}, r = U.rng;
    g.arena = 80; // tu portería, 25 m a tu espalda
    g.controls = {
      joy: true,
      buttons: [{ id: 'tackle', label: 'ENTRADA', key: 'Space' }],
      cooldown: function () { return g.phase === 'duel' ? 0 : 1; },
      glow: function () { return cfg.diff < 0.5 && g.open(); }
    };
    g.reset = function () {
      g.px = 0; g.pz = 0; cam.x = 0; cam.y = 1.5; cam.z = 0; cam.roll = 0;
      g.phase = 'duel'; g.t = 0; g.lunge = 0; g.lt = 0; g.run = 0;
      g.prompt = 'Joystick: cierra el paso · ENTRADA cuando se le separe el balón';
      var x0 = (r() - 0.5) * 6;
      g.att = { x: x0, z: 17, v: 4.2 + cfg.diff * 2.4, vx: 0, run: 0, st: 'run', t: 0, dir: 0, feint: r() < cfg.diff * 0.8, lean: 0 };
      g.ball = { x: x0, y: BALL_R, z: 16.2, spin: 0, vx: 0, vz: 0 };
    };
    g.open = function () { var a = g.att; return g.phase === 'duel' && (a.st === 'cut' || g.heavy > 0.55) && a.z - g.pz < 4.2; };
    g.update = function (dt) {
      var a = g.att, b = g.ball;
      g.t += dt;
      if (g.t > 1.2) g.prompt = null;
      if (g.phase === 'duel') {
        // tú: jockey lateral y adelante/atrás
        var jx = U.clamp(ctrl.jx, -1, 1), jy = U.clamp(ctrl.jy, -1, 1);
        var lat = jx * (4.2 + cfg.skill * 1.2), fwd = jy * 3.0;
        g.px = U.clamp(g.px + lat * dt, -8, 8); g.pz = U.clamp(g.pz + fwd * dt, -3, 10);
        g.run += (Math.abs(lat) + Math.abs(fwd)) * dt * 1.6;
        cam.roll += (lat / 9 * 0.06 - cam.roll) * Math.min(1, dt * 6);
        if (btnPressed('tackle')) {
          g.phase = 'lunge'; g.lt = 0;
          // se lanza hacia donde va el balón (anticipación natural de un defensa)
          var bv = g.bvel || { x: 0, z: 0 }, tx = b.x + bv.x * 0.1, tz = b.z + bv.z * 0.1;
          var ddx = tx - g.px, ddz = tz - g.pz, l = Math.hypot(ddx, ddz) || 1, reachL = Math.min(2.4, l);
          var ang = Math.atan2(ddx, ddz) + gauss(r) * (1 - cfg.skill) * 0.32; // error de ejecución
          g.ldir = { x: Math.sin(ang), z: Math.cos(ang) };
          g.lv = { x: g.ldir.x * reachL / 0.3, z: g.ldir.z * reachL / 0.3 };
          g.tooFar = l > 3.6; U.sfx.kick(); U.vibrate(25);
        }
      }
      // atacante
      var dist = a.z - g.pz, gap = a.x - g.px;
      a.t += dt; a.run += dt * 9;
      if (a.st === 'run') {
        var side = Math.abs(gap) < 0.3 ? (a.x > 0 ? -1 : 1) : Math.sign(gap);
        var aim = U.clamp(g.px + side * 2.6, -8, 8);
        a.vx = U.clamp(aim - a.x, -1.3, 1.3);
        a.z -= a.v * dt; a.x += a.vx * dt;
        if (dist < 3.5 + cfg.diff * 0.7 && dist > 0.8 && Math.abs(gap) < 2.3 && !a.cutDone && g.phase === 'duel') {
          a.st = 'tell'; a.t = 0; a.dir = side; a.tellT = 0.4 - cfg.diff * 0.18;
        }
      } else if (a.st === 'tell') {
        a.z -= a.v * 0.55 * dt; a.lean = Math.min(1, a.t / a.tellT) * a.dir;
        if (a.t >= a.tellT) {
          if (a.feint && !a.feinted) { a.feinted = true; a.dir = -a.dir; a.st = 'tell'; a.t = a.tellT * 0.5; }
          else { a.st = 'cut'; a.t = 0; a.cutDone = true; }
        }
      } else if (a.st === 'cut') {
        a.x += a.dir * (5.5 + cfg.diff * 2.5) * dt; a.z -= a.v * 0.6 * dt; a.lean = a.dir * (1 - a.t / 0.45);
        if (a.t > 0.45) { a.st = 'run'; a.lean = 0; }
      }
      if (g.phase === 'duel' || g.phase === 'lunge') {
        // conducción: toques cortos; en el recorte el balón queda suelto (ventana para la entrada)
        g.heavy = Math.abs(Math.sin(a.run * 0.45));
        var px0 = b.x, pz0 = b.z;
        var lead = a.st === 'cut' ? 1.35 : 0.55 + g.heavy * 0.35;
        b.x += (a.x + (a.st === 'cut' ? a.dir * 0.5 : 0) - b.x) * Math.min(1, dt * 10); b.z = a.z - lead; b.spin += dt * 10;
        if (dt > 0) g.bvel = { x: (b.x - px0) / dt, z: (b.z - pz0) / dt };
      }
      if (g.phase === 'lunge') {
        g.lt += dt; g.lunge = Math.min(1, g.lt / 0.12);
        g.px += g.lv.x * dt; g.pz += g.lv.z * dt;
        var foot = { x: g.px + g.ldir.x * 0.6, z: g.pz + g.ldir.z * 0.6 };
        var reach = 0.3 + cfg.skill * 0.3 - cfg.diff * 0.3 + (a.st === 'cut' ? 0.22 : 0) + (g.heavy > 0.55 ? 0.1 : 0);
        if (Math.hypot(b.x - foot.x, b.z - foot.z) < reach && !g.tooFar) {
          g.phase = 'end'; g.success = true; b.vx = (r() - 0.5) * 8; b.vz = -7;
          attemptDone(true, '¡BALÓN ROBADO!'); burst(b.x, 0.15, b.z, 'grass', 18); shake(0.4);
        } else if (g.lt > 0.3) {
          g.phase = 'end'; g.success = false; b.vx = 0; b.vz = -a.v;
          attemptDone(false, 'TE SUPERA', g.tooFar ? 'Demasiado pronto' : a.st === 'tell' ? 'Te ha amagado: espera al recorte' : 'Entra cuando el balón se separe');
        }
      }
      if (g.phase === 'duel') {
        // cuerpo a cuerpo: si le cierras el paso de frente, pierde el balón
        if (Math.abs(b.x - g.px) < 0.4 && Math.abs(b.z - g.pz) < 0.45) { g.phase = 'end'; g.success = true; b.vx = (r() - 0.5) * 5; b.vz = -5; attemptDone(true, '¡BLOQUEADO!'); }
        else if (b.z < g.pz - 0.3) { g.phase = 'end'; g.success = false; b.vz = -a.v; attemptDone(false, 'TE SUPERA', 'Tienes que entrar'); }
      }
      cam.x += (g.px - cam.x) * Math.min(1, dt * 12); cam.z = g.pz;
      cam.y = g.phase === 'lunge' || (g.phase === 'end' && g.lunge > 0) ? U.lerp(cam.y, 0.9, Math.min(1, dt * 10)) : 1.5;
      if (g.phase === 'end') {
        b.x += b.vx * dt; b.z += b.vz * dt; b.spin += dt * 8;
        a.z += (g.success ? -1 : -a.v) * dt; a.run += dt * 8;
        cam.roll *= 0.9;
        if (feedback.t <= 0) nextOrFinish();
      }
    };
    g.draw = function () {
      var a = g.att;
      if (a.st === 'tell' && cfg.diff < 0.6) ring(a.x + a.lean * 0.5, a.z, 'rgba(250,204,21,.8)', 0.6);
      var face = Math.atan2(a.st === 'cut' ? a.dir * 5 : a.vx, -a.v) + a.lean * 0.5;
      var ents = [{ z: a.z, d: function () { person(a.x, a.z, cfg.opp, { id: 'a', run: a.run, face: face, crouch: Math.abs(a.lean) * 0.4 }); } }, { z: g.ball.z, d: function () { drawBall(g.ball); } }];
      ents.sort(function (x, y) { return y.z - x.z; }).forEach(function (e) { e.d(); });
      drawBoots(g.lunge, g.phase === 'duel' ? g.run : 0);
    };
    return g;
  };

  // ---------- PARADAS (PORTERO) ----------
  modes.save = function () {
    var g = {}, r = U.rng;
    g.reset = function () {
      cam.x = 0; cam.y = 1.3; cam.z = -1.0; cam.roll = 0; g.arena = 105;
      g.pen = cfg.penaltyKeeper;
      g.phase = 'wind'; g.t = 0; g.dive = null; g.diveP = 0; g.ghost = null; g.prompt = 'Desliza hacia donde vaya el disparo';
      var sz = g.pen ? 11 : 12 + r() * 8;
      g.shooter = { x: g.pen ? 0 : (r() - 0.5) * 12, z: sz + 1.5, run: 0 };
      g.ball = { x: g.shooter.x, y: BALL_R, z: sz, vx: 0, vy: 0, vz: 0, spin: 0 };
      g.windT = 0.9 + r() * 0.7;
      g.tg = { x: (r() < 0.5 ? -1 : 1) * (0.6 + r() * 2.8), y: 0.2 + r() * 2.0 };
      g.speed = (g.pen ? 21 : 15) + cfg.diff * 12 + r() * 3;
    };
    g.scr = function (t) { return { x: W / 2 + t.x / 3.66 * W * 0.42, y: H * 0.8 - t.y / 2.4 * H * 0.5 }; };
    g.diveTarget = function (sw) { return { x: U.clamp(sw.dx / W * 9, -3.6, 3.6), y: U.clamp(0.4 + (-sw.dy) / H * 5, 0.1, 2.4) }; };
    g.onDrag = function (sw) { g.ghost = (sw && !g.dive && g.phase !== 'end') ? g.diveTarget(sw) : null; };
    g.onSwipe = function (sw) {
      if (g.dive || g.phase === 'end') return;
      g.dive = g.diveTarget(sw); g.diveAt = g.t; U.sfx.tap();
    };
    g.tutorial = [0.5, 0.78, 0.86, 0.5, 0];
    g.onTap = function () { if (!g.dive && g.phase !== 'end') { g.dive = { x: 0, y: 1.0 }; g.diveAt = g.t; } };
    g.update = function (dt) {
      var b = g.ball, s = g.shooter;
      g.t += dt;
      if (g.dive) { g.diveP = Math.min(1, g.diveP + dt / 0.32); cam.x = g.dive.x * g.diveP * 0.6; cam.roll = -g.dive.x * 0.06 * g.diveP; cam.y = 1.3 + (g.dive.y - 1.0) * 0.3 * g.diveP; }
      if (g.phase === 'wind') {
        s.z -= dt * 2; s.run += dt * 9;
        if (g.t >= g.windT) {
          // si te tiras antes del disparo, el delantero cambia de lado
          if (g.dive && g.windT - g.diveAt > 0.15) { g.tg.x = -Math.sign(g.dive.x || 1) * (1.2 + r() * 2); }
          var t = (b.z - 0) / g.speed;
          b.vz = -g.speed; b.vx = (g.tg.x - b.x) / t; b.vy = (g.tg.y - b.y) / t + 0.5 * G * t;
          g.phase = 'fly'; g.prompt = null; U.sfx.kick(); burst(b.x, 0.05, b.z, 'grass');
        }
      } else if (g.phase === 'fly') {
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy -= G * dt; b.spin += dt * 25;
        if (b.y < BALL_R) { b.y = BALL_R; b.vy = -b.vy * 0.5; }
        if (b.z <= 0) {
          g.phase = 'end';
          var hand = g.dive ? { x: g.dive.x * g.diveP, y: U.lerp(1.0, g.dive.y, g.diveP) } : { x: 0, y: 1.0 };
          var reach = (g.dive ? 0.85 : 0.6) + cfg.skill * 0.6 - cfg.diff * 0.45;
          var d = Math.hypot((b.x - hand.x), (b.y - hand.y) * 0.8);
          var inGoal = Math.abs(b.x) < GOAL_W && b.y < GOAL_H;
          if (!inGoal) { attemptDone(true, 'FUERA', 'Disparo desviado'); b.vz = -3; }
          else if (d < reach) { attemptDone(true, '¡PARADÓN!'); b.vz = 6; b.vy = 3; b.vx = (b.x - hand.x) * 4; burst(b.x, b.y, 0.3, 'spark', 24); shake(0.8); }
          else { attemptDone(false, 'GOL', g.dive ? 'No llegaste' : '¡Tírate!'); b.vz = -2; g.netHit = 0.5; }
        }
      } else if (g.phase === 'end') {
        b.x += b.vx * dt; b.z += b.vz * dt; b.y = Math.max(BALL_R, b.y + b.vy * dt); b.vy -= G * dt;
        if (feedback.t <= 0) nextOrFinish();
      }
    };
    g.draw = function () {
      drawBoxLines(0);
      var s = g.shooter;
      if (g.netHit > 0) g.netHit -= 1 / 60;
      drawGoal(0, g.netHit > 0, true);
      var ents = [{ z: s.z, d: function () { person(s.x, s.z, cfg.opp, { id: 's', run: s.run }); } }, { z: g.ball.z, d: function () { drawBall(g.ball); } }];
      ents.sort(function (x, y) { return y.z - x.z; }).forEach(function (e) { e.d(); });
      if (!use3D) { // marco de la portería visto desde dentro
        ctx.strokeStyle = 'rgba(248,250,252,.9)'; ctx.lineWidth = 10;
        var cb = P(0, GOAL_H, 0.4); if (cb) { ctx.beginPath(); ctx.moveTo(0, cb.y); ctx.lineTo(W, cb.y); ctx.stroke(); }
      }
      if (g.ghost) {
        var p = g.scr(g.ghost);
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.moveTo(W / 2, H * 0.8); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(p.x, p.y, 22, 0, 7); ctx.stroke();
      }
      var gt = g.dive ? g.scr(g.dive) : null;
      drawGloves(gt ? gt.x : W / 2, gt ? gt.y : H * 0.86, g.dive ? g.diveP : 0);
    };
    return g;
  };

  // ================================================================== bucle
  function frame(t) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (paused) { lastT = t; return; }
    var raw = (t - lastT) / 1000 || 0.016, dt = Math.min(0.066, raw); lastT = t;
    adaptQuality(raw);
    step(dt);
  }
  // Calidad adaptativa: si el móvil no llega a ~40 fps baja la resolución 3D (y la sube si sobra margen).
  var perf = { ema: 1 / 60, scale: 1, t: 0 };
  function adaptQuality(raw) {
    if (!use3D || raw > 0.25) return; // pestaña en segundo plano o pausa: no cuenta
    perf.ema += (raw - perf.ema) * 0.05; perf.t += raw;
    if (perf.t < 1.5) return;
    var next = perf.scale;
    if (perf.ema > 1 / 40 && perf.scale > 0.5) next = Math.max(0.5, perf.scale - 0.15);
    else if (perf.ema < 1 / 57 && perf.scale < 1) next = Math.min(1, perf.scale + 0.1);
    if (next !== perf.scale) { perf.scale = next; perf.t = 0; R3.resize(W, H, F, HZ, DPR * perf.scale); }
  }
  function step(dt) {
    if (feedback && feedback.t > 0) feedback.t -= dt;
    readKeys();
    // subpasos: la física va a la misma velocidad aunque bajen los fps
    var n = Math.ceil(dt / 0.034);
    for (var i = 0; i < n; i++) game.update(dt / n * (game.timeScale ? game.timeScale() : 1));
    fxUpdate(dt);
    cam.sx = fx.shake ? (Math.random() - 0.5) * fx.shake * 0.02 : 0;
    cam.sy = fx.shake ? (Math.random() - 0.5) * fx.shake * 0.02 : 0;
    if (use3D) {
      R3._cam = cam; R3.begin();
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      if (cam.roll) { ctx.translate(W / 2, HZ); ctx.rotate(cam.roll); ctx.translate(-W / 2, -HZ); }
      game.draw();
      ctx.restore();
      R3.end(); R3.render(cam, dt);
    } else {
      ctx.save();
      if (cam.roll) { ctx.translate(W / 2, HZ); ctx.rotate(cam.roll); ctx.translate(-W / 2, -HZ); }
      drawPitch();
      game.draw();
      ctx.restore();
    }
    fxDraw();
    hud();
    drawControls();
    ctrl.pressed = {};
  }
  function onVis() { paused = document.hidden; }

  var POV = {};
  POV.start = function (canvas, c, onDone) {
    POV.stop();
    cv = canvas; ctx = cv.getContext('2d'); cfg = c; onDoneCb = onDone;
    cfg.hint = cfg.hint || '';
    result = { ok: 0, list: [] }; feedback = null; pointer = null; touched = false;
    fx.parts.length = 0; fx.trail.length = 0; fx.flash = 0; fx.shake = 0; fx.lastBall = null;
    resetCtrl();
    // 3D: un <canvas> WebGL debajo del lienzo 2D (una sola vez; si falla, se queda en 2D)
    glc = document.getElementById('povg');
    if (glc && FC.R3 && !cfg.no3d) {
      R3 = FC.R3;
      if (!R3.ok) { try { R3.init(glc); } catch (er) { R3.ok = false; } }
      use3D = !!R3.ok;
    } else use3D = false;
    if (glc) glc.style.display = use3D ? 'block' : 'none';
    cv.classList.toggle('over3d', use3D);
    if (use3D) R3.config({ gender: cfg.gender, seed: (cfg.seed || 7) });
    resize();
    game = modes[cfg.mode]();
    game.reset(0);
    if (game.arena != null) setArena(game.arena);
    cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
    window.addEventListener('resize', resize);
    window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
    document.addEventListener('visibilitychange', onVis);
    running = true; paused = false; lastT = performance.now();
    raf = requestAnimationFrame(frame);
  };
  POV.stop = function () {
    running = false; cancelAnimationFrame(raf);
    if (cv) {
      cv.removeEventListener('pointerdown', onDown); cv.removeEventListener('pointermove', onMove);
      cv.removeEventListener('pointerup', onUp); cv.removeEventListener('pointercancel', onUp);
    }
    window.removeEventListener('resize', resize);
    window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey);
    document.removeEventListener('visibilitychange', onVis);
  };
  /** Abandona: los intentos restantes cuentan como fallos. */
  POV.abort = function () {
    if (!running) return;
    while (result.list.length < cfg.attempts) result.list.push(false);
    finish();
  };
  POV._debug = function () {
    return {
      game: game, cam: cam, result: result, cfg: cfg, feedback: feedback, safeTop: safeTop, safeBottom: safeBottom, use3D: use3D, ctrl: ctrl, quality: perf.scale,
      buttons: btnLayout(), joyHome: joyHome(),
      frameOnce: function () { step(1 / 60); },
      setJoy: function (x, y) { ctrl.jx = x; ctrl.jy = y; },
      press: function (id) { ctrl.pressed[id] = true; },
      hold: function (id, v) { ctrl.held[id] = !!v; }
    };
  };
  FC.POV = POV;
})(FC);
