/* pov.js — motor en primera persona (Canvas 2D, proyección pseudo-3D) + minijuegos táctiles.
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
    buildStands();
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
    line3(-40, gz, 40, gz);
    line3(-20.16, gz - 16.5, 20.16, gz - 16.5); line3(-20.16, gz - 16.5, -20.16, gz); line3(20.16, gz - 16.5, 20.16, gz);
    line3(-9.16, gz - 5.5, 9.16, gz - 5.5); line3(-9.16, gz - 5.5, -9.16, gz); line3(9.16, gz - 5.5, 9.16, gz);
    var ps = P(0, 0, gz - 11); if (ps) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ps.x, ps.y, 0.15 * ps.s, 0.05 * ps.s, 0, 0, 7); ctx.fill(); }
  }
  function drawGoal(gz, shake) {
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
    var p = P(x, 0, z); if (!p) return;
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, (rad || 0.8) * p.s, (rad || 0.8) * p.s * 0.3, 0, 0, 7); ctx.stroke();
  }

  // ------------------------------------------------------------------ overlay (botas / guantes)
  function drawBoots(kick, runPhase) {
    var kit = cfg.kit, bw = Math.min(W * 0.2, 90), by = H - 8;
    function boot(x, lift, flip) {
      ctx.save(); ctx.translate(x, by - lift); ctx.scale(flip ? -1 : 1, 1);
      ctx.fillStyle = kit.c2; ctx.fillRect(-bw * 0.28, -bw * 0.1, bw * 0.5, bw * 0.9);  // media
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.moveTo(-bw * 0.35, -bw * 0.15); ctx.quadraticCurveTo(-bw * 0.4, -bw * 0.85, 0, -bw * 0.95);
      ctx.quadraticCurveTo(bw * 0.4, -bw * 0.85, bw * 0.35, -bw * 0.15); ctx.closePath(); ctx.fill();
      ctx.fillStyle = kit.c1; ctx.fillRect(-bw * 0.3, -bw * 0.45, bw * 0.6, bw * 0.08);
      ctx.restore();
    }
    var rp = runPhase ? Math.sin(runPhase) * 18 : 0;
    boot(W * 0.36, 0 + Math.max(0, rp), true);
    boot(W * 0.64, kick * 70 + Math.max(0, -rp), false);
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
    ctx.fillText(cfg.title || '', 12, 22);
    ctx.font = '12px system-ui'; ctx.fillStyle = '#94a3b8';
    ctx.fillText(cfg.hint || '', 12, 42);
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
      ctx.textAlign = 'center'; ctx.font = '700 16px system-ui';
      ctx.fillStyle = 'rgba(2,6,23,.55)'; ctx.fillRect(W / 2 - 150, H * 0.6 - 20, 300, 30);
      ctx.fillStyle = '#facc15'; ctx.fillText(game.prompt, W / 2, H * 0.6);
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
    pointer = { pts: [pos(e)] }; touched = true;
  }
  function onMove(e) {
    if (!pointer) return;
    e.preventDefault();
    var p = pos(e), last = pointer.pts[pointer.pts.length - 1];
    if (Math.hypot(p.x - last.x, p.y - last.y) > 3) pointer.pts.push(p);
    if (pointer.pts.length > 2 && game.onDrag) game.onDrag(analyse(pointer.pts));
  }
  function onUp(e) {
    if (!pointer) return;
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
    if (ok) { U.sfx.goal(); U.vibrate([30, 40, 60]); } else { U.sfx.fail(); U.vibrate(80); }
  }
  function nextOrFinish() {
    if (result.list.length >= cfg.attempts) {
      finish();
    } else game.reset(result.list.length);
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
      U.sfx.kick(); U.vibrate(20);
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
            attemptDone(false, 'PARADA', 'El portero adivinó');
          } else if (b.z >= g.goalZ) {
            g.phase = 'end';
            if (inGoal) { b.vz = 1; b.vx *= 0.1; b.vy *= 0.2; g.netHit = 0.4; attemptDone(true, '¡GOOOL!'); }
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
      ents.push({ z: k.z, d: function () { person(k.x, k.z, gkOpp, { dive: k.dive * 1.2 * k.diveDir, jump: k.dive * 0.4, arms: true, gloves: true }); } });
      g.wall.forEach(function (w) { ents.push({ z: w.z, d: function () { person(w.x, w.z, cfg.opp, { jump: w.jump, arms: w.jump > 0.1 }); } }); });
      g.defs.forEach(function (d) { ents.push({ z: d.z, d: function () { person(d.x, d.z, cfg.opp, { run: d.run }); } }); });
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
      cam.x = 0; cam.y = 1.15; cam.z = -1.7; cam.roll = 0;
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
      U.sfx.kick();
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
          if (b.y < 1.6 && dd < reach) { g.phase = 'end'; attemptDone(false, 'INTERCEPTADO'); return; }
        }
        if (Math.hypot(b.x - m.x, b.z - m.z) < 1.9 - cfg.diff * 0.4 && b.y < 1.8) { g.phase = 'end'; attemptDone(true, '¡PASE PERFECTO!'); return; }
        var sp = Math.hypot(b.vx, b.vz);
        if (g.t > 4 || b.z > m.z + 8 || sp < 2 || Math.abs(b.x) > 30) { g.phase = 'end'; attemptDone(false, 'PASE PERDIDO', 'Adelanta más o menos el balón'); }
      } else if (g.phase === 'end' && feedback.t <= 0) nextOrFinish();
    };
    g.draw = function () {
      line3(-34, 52.5, 34, 52.5);
      var ents = [];
      ents.push({ z: g.mate.z, d: function () { person(g.mate.x, g.mate.z, cfg.kit, { run: g.mate.run, arms: g.phase === 'aim' && Math.sin(performance.now() / 200) > 0 }); } });
      g.defs.forEach(function (d) { ents.push({ z: d.z, d: function () { person(d.x, d.z, cfg.opp, { run: d.run }); } }); });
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

  // ---------- REGATE EN CIRCUITO ----------
  modes.dribble = function () {
    var g = {}, r = U.rng, LANES = [-2.2, 0, 2.2];
    g.reset = function (i) {
      if (i > 0) return; // circuito continuo: un solo montaje
      cam.x = 0; cam.y = 1.15; cam.z = -1.7; cam.roll = 0;
      g.lane = 1; g.x = 0; g.speed = 6; g.sprint = 0; g.meter = 1; g.run = 0; g.prompt = 'Desliza ← → para esquivar · toca para sprintar';
      g.ball = { x: 0, y: BALL_R, z: 0, spin: 0 }; g.hitT = 0;
      g.defs = [];
      for (var k = 0; k < cfg.attempts; k++) {
        var lane = r.int(0, 2);
        g.defs.push({ z: 14 + k * 13, lane: lane, x: LANES[lane], feint: r() < 0.3 + cfg.diff * 0.6, feint2: r() < 0.1 + cfg.diff * 0.85, done: false, run: 0, slide: 0 });
      }
      g.end = 14 + cfg.attempts * 13 + 4;
    };
    g.onSwipe = function (sw) {
      if (Math.abs(sw.dx) > Math.abs(sw.dy) * 0.6) { g.lane = U.clamp(g.lane + (sw.dx > 0 ? 1 : -1), 0, 2); U.sfx.tap(); }
      else if (sw.dy < 0) g.onTap();
    };
    g.tutorial = [0.3, 0.78, 0.72, 0.78, 0];
    g.onTap = function () { if (g.meter > 0.3) { g.sprint = 1.0; g.meter -= 0.3; U.sfx.tap(); } };
    g.update = function (dt) {
      if (g.finished) { if (feedback.t <= 0) finish(); return; }
      g.prompt = cam.z < 6 ? g.prompt : null;
      g.sprint = Math.max(0, g.sprint - dt); g.meter = Math.min(1, g.meter + dt * 0.12);
      var v = (g.sprint > 0 ? 9.5 : 6 + cfg.skill * 1.5) * (g.hitT > 0 ? 0.4 : 1);
      g.hitT = Math.max(0, g.hitT - dt);
      cam.z += v * dt; g.run += v * dt * 1.6;
      g.x += (LANES[g.lane] - g.x) * Math.min(1, dt * 9);
      cam.x = g.x * 0.85;
      g.ball.x = g.x; g.ball.z = cam.z + 1.9; g.ball.spin += dt * v * 3;
      g.ball.y = BALL_R + Math.abs(Math.sin(g.run * 0.5)) * 0.06;
      g.defs.forEach(function (d) {
        d.run += dt * 6;
        var dist = d.z - g.ball.z;
        // amago: cambia de carril hacia ti (si no sprintas, reacciona antes)
        var reactDist = g.sprint > 0 ? 2.5 : 5.5 + cfg.diff * 2;
        if (d.feint && !d.feinted && dist < reactDist && dist > 1.5) { d.feinted = true; d.lane = g.lane; }
        if (d.feint2 && !d.feinted2 && dist < 2.4 + cfg.diff * 1.2 && dist > 1.0 && g.sprint <= 0) { d.feinted2 = true; d.lane = g.lane; }
        d.x += (LANES[d.lane] - d.x) * Math.min(1, dt * (3 + cfg.diff * 4));
        d.z -= dt * 1.5;
        if (!d.done && dist < 0.4) {
          d.done = true;
          var hit = Math.abs(d.x - g.ball.x) < 1.1;
          if (hit) { d.slide = 1; g.hitT = 0.8; attemptDone(false, 'ROBO'); }
          else attemptDone(true, '¡REGATE!');
          feedback.t = 0.7;
        }
      });
      if (cam.z > g.end) { g.finished = true; feedback = { text: 'FIN DEL CIRCUITO', sub: result.ok + '/' + cfg.attempts + ' regates', ok: result.ok >= cfg.attempts * 0.6, t: 1.2 }; }
    };
    g.draw = function () {
      // conos de carril
      for (var z = Math.ceil(cam.z / 6) * 6; z < cam.z + 60; z += 6) { [-3.3, 3.3].forEach(function (x) { var p = P(x, 0, z); if (p) { ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(p.x, p.y - 0.4 * p.s); ctx.lineTo(p.x - 0.15 * p.s, p.y); ctx.lineTo(p.x + 0.15 * p.s, p.y); ctx.fill(); } }); }
      line3(-4, g.end, 4, g.end, '#facc15', 0.25);
      var ents = [];
      g.defs.forEach(function (d) { ents.push({ z: d.z, d: function () { person(d.x, d.z, cfg.opp, { run: d.run, dive: d.slide ? 1.2 : 0, jump: 0 }); } }); });
      ents.push({ z: g.ball.z, d: function () { drawBall(g.ball); } });
      ents.sort(function (a, b) { return b.z - a.z; }).forEach(function (e) { e.d(); });
      drawBoots(0, g.run);
    };
    return g;
  };

  // ---------- ENTRADA DEFENSIVA ----------
  modes.tackle = function () {
    var g = {}, r = U.rng;
    g.reset = function () {
      cam.x = 0; cam.y = 1.15; cam.z = 0; cam.roll = 0;
      g.phase = 'wait'; g.t = 0; g.lunge = 0; g.prompt = 'Desliza hacia el balón cuando esté cerca';
      g.att = { x: (r() - 0.5) * 4, z: 16, vz: 4.5 + cfg.diff * 2.5, run: 0, x0: 0, cut: r() < 0.5 ? -1 : 1, cutDone: false, w: 1.5 + r() * 2 };
      g.att.x0 = g.att.x;
      g.ball = { x: g.att.x, y: BALL_R, z: g.att.z - 0.8, spin: 0, vx: 0, vz: 0 };
    };
    g.onSwipe = function (sw) {
      if (g.phase !== 'wait') return;
      g.phase = 'lunge'; g.lt = 0;
      var b = g.ball, dist = b.z - cam.z;
      g.lx = U.clamp(cam.x + (sw.ex - W / 2) * Math.max(1.5, dist) / F, cam.x - 3.5, cam.x + 3.5);
      var window = 1.0 + cfg.skill * 0.7 - cfg.diff * 0.45, far = 4.6 - cfg.diff * 0.8;
      g.success = dist > 0.5 && dist < far && Math.abs(b.x - g.lx) < window;
      g.why = dist >= far ? 'Demasiado pronto' : dist <= 0.6 ? 'Demasiado tarde' : 'Te ha amagado';
      U.sfx.kick();
    };
    g.tutorial = [0.5, 0.88, 0.5, 0.6, 0];
    g.onTap = function () { if (g.phase === 'wait') { cam.x += U.clamp(g.ball.x - cam.x, -0.8, 0.8); } };
    g.update = function (dt) {
      var a = g.att, b = g.ball;
      g.t += dt;
      if (g.phase === 'wait' || g.phase === 'lunge') {
        a.z -= a.vz * dt; a.run += dt * 10;
        a.x = a.x0 + Math.sin(g.t * a.w) * (0.6 + cfg.diff * 0.8);
        if (!a.cutDone && a.z < 4.5 + cfg.diff) { a.cutDone = true; a.x0 += a.cut * (1.4 + cfg.diff); }
        b.x += (a.x - b.x) * Math.min(1, dt * 8); b.z = a.z - 0.8; b.spin += dt * 10;
        cam.x += (b.x * 0.4 - cam.x) * dt * 0.8;
      }
      if (g.phase === 'lunge') {
        g.lt += dt; g.lunge = Math.min(1, g.lt * 4);
        cam.x = U.lerp(cam.x, g.lx, Math.min(1, dt * 10)); cam.z = g.lunge * 1.4; cam.y = 1.15 - g.lunge * 0.55; cam.roll = (g.lx - cam.x) * 0.05;
        if (g.lt > 0.28) {
          g.phase = 'end';
          if (g.success) { b.vx = (r() - 0.5) * 8; b.vz = -6; attemptDone(true, '¡BALÓN ROBADO!'); }
          else { b.vx = 0; b.vz = -a.vz * 1.6; attemptDone(false, 'TE SUPERA', g.why); }
        }
      }
      if (g.phase === 'wait' && b.z < cam.z + 0.3) { g.phase = 'end'; b.vz = -6; attemptDone(false, 'TE SUPERA', 'Tienes que entrar'); }
      if (g.phase === 'end') {
        b.x += b.vx * dt; b.z += b.vz * dt; a.z += (g.success ? -1 : -a.vz) * dt; a.run += dt * 8;
        cam.y += (1.15 - cam.y) * dt * 3; cam.roll *= 0.9;
        if (feedback.t <= 0) nextOrFinish();
      }
    };
    g.draw = function () {
      line3(-20.16, 16.5, 20.16, 16.5); line3(-9.16, 5.5, 9.16, 5.5);
      var a = g.att;
      var ents = [{ z: a.z, d: function () { person(a.x, a.z, cfg.opp, { run: a.run }); } }, { z: g.ball.z, d: function () { drawBall(g.ball); } }];
      ents.sort(function (x, y) { return y.z - x.z; }).forEach(function (e) { e.d(); });
      drawBoots(g.lunge, g.phase === 'wait' ? g.t * 6 : 0);
    };
    return g;
  };

  // ---------- PARADAS (PORTERO) ----------
  modes.save = function () {
    var g = {}, r = U.rng;
    g.reset = function () {
      cam.x = 0; cam.y = 1.3; cam.z = -1.0; cam.roll = 0;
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
          g.phase = 'fly'; g.prompt = null; U.sfx.kick();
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
          else if (d < reach) { attemptDone(true, '¡PARADÓN!'); b.vz = 6; b.vy = 3; b.vx = (b.x - hand.x) * 4; }
          else { attemptDone(false, 'GOL', g.dive ? 'No llegaste' : '¡Tírate!'); b.vz = -2; }
        }
      } else if (g.phase === 'end') {
        b.x += b.vx * dt; b.z += b.vz * dt; b.y = Math.max(BALL_R, b.y + b.vy * dt); b.vy -= G * dt;
        if (feedback.t <= 0) nextOrFinish();
      }
    };
    g.draw = function () {
      drawBoxLines(0);
      var s = g.shooter;
      var ents = [{ z: s.z, d: function () { person(s.x, s.z, cfg.opp, { run: s.run }); } }, { z: g.ball.z, d: function () { drawBall(g.ball); } }];
      ents.sort(function (x, y) { return y.z - x.z; }).forEach(function (e) { e.d(); });
      // marco de la portería visto desde dentro
      ctx.strokeStyle = 'rgba(248,250,252,.9)'; ctx.lineWidth = 10;
      var cb = P(0, GOAL_H, 0.4); if (cb) { ctx.beginPath(); ctx.moveTo(0, cb.y); ctx.lineTo(W, cb.y); ctx.stroke(); }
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
    var dt = Math.min(0.033, (t - lastT) / 1000 || 0.016); lastT = t;
    step(dt);
  }
  function step(dt) {
    if (feedback && feedback.t > 0) feedback.t -= dt;
    game.update(dt * (game.timeScale ? game.timeScale() : 1));
    ctx.save();
    if (cam.roll) { ctx.translate(W / 2, H / 2); ctx.rotate(cam.roll); ctx.translate(-W / 2, -H / 2); }
    drawPitch();
    game.draw();
    ctx.restore();
    hud();
  }
  function onVis() { paused = document.hidden; }

  var POV = {};
  POV.start = function (canvas, c, onDone) {
    POV.stop();
    cv = canvas; ctx = cv.getContext('2d'); cfg = c; onDoneCb = onDone;
    cfg.hint = cfg.hint || '';
    result = { ok: 0, list: [] }; feedback = null; pointer = null; touched = false;
    resize();
    game = modes[cfg.mode]();
    game.reset(0);
    cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
    window.addEventListener('resize', resize);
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
    document.removeEventListener('visibilitychange', onVis);
  };
  /** Abandona: los intentos restantes cuentan como fallos. */
  POV.abort = function () {
    if (!running) return;
    while (result.list.length < cfg.attempts) result.list.push(false);
    finish();
  };
  POV._debug = function () { return { game: game, cam: cam, result: result, cfg: cfg, feedback: feedback, safeTop: safeTop, safeBottom: safeBottom, frameOnce: function () { step(1 / 60); } }; };
  FC.POV = POV;
})(FC);
