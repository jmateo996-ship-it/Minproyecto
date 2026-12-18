/* r3d.js — renderizador 3D (Three.js r149, WebGL) del mundo en primera persona.
   Usa EXACTAMENTE la misma proyección que el motor 2D de pov.js (focal F y horizonte HZ),
   así la física, los fantasmas de trayectoria y el HUD 2D encajan píxel a píxel.
   Coordenadas de juego: x a la derecha, y arriba, z hacia delante (metros).
   API inmediata por frame: begin() → person()/ball()/goal()/line()/ring()/cone() → end() → render(cam). */
var FC = (typeof FC !== 'undefined') ? FC : {};
(function (FC) {
  'use strict';
  var R = { ok: false };
  var T, renderer, scene, camera, world, arena, sky;
  var W = 1, H = 1, F = 1, HZ = 1;
  var GOAL_W = 3.66, GOAL_H = 2.44;
  var pools = {}, frame = 0, crowd = { mats: [], tex: [], t: 0, k: 0, excite: 0 }, leds = [];
  var GEO = {}, MAT = {}, texCache = {};
  var gender = 'm', seed = 1;

  // ---------------------------------------------------------------- utilidades
  function canvasTex(w, h, draw, linear) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new T.CanvasTexture(c);
    if (!linear) t.encoding = T.sRGBEncoding;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0); }
  function parseCol(s) {
    var m = /rgba?\(([^)]+)\)/.exec(s || '');
    if (m) { var p = m[1].split(',').map(Number); return { c: new T.Color(p[0] / 255, p[1] / 255, p[2] / 255).convertSRGBToLinear(), a: p.length > 3 ? p[3] : 1 }; }
    return { c: new T.Color(s || '#ffffff'), a: 1 };
  }
  function std(col, rough, extra) { var m = new T.MeshStandardMaterial(Object.assign({ color: col, roughness: rough == null ? 0.8 : rough, metalness: 0 }, extra || {})); return m; }
  function limb(r1, r2, len, seg) { var g = new T.CylinderGeometry(r1, r2, len, seg || 8); g.translate(0, -len / 2, 0); return g; }

  // ---------------------------------------------------------------- texturas
  function grassTex() {
    return canvasTex(512, 512, function (c, w, h) {
      // dos franjas de corte de 5 m (la textura cubre 10 x 10 m)
      c.fillStyle = '#3f8f3a'; c.fillRect(0, 0, w, h / 2);
      c.fillStyle = '#34792f'; c.fillRect(0, h / 2, w, h / 2);
      var r = FC.U.makeRng(11);
      for (var i = 0; i < 9000; i++) {
        var x = r() * w, y = r() * h, l = 2 + r() * 5, top = y < h / 2;
        var v = (r() - 0.5) * 26;
        c.strokeStyle = 'rgb(' + Math.round((top ? 63 : 52) + v * 0.5) + ',' + Math.round((top ? 143 : 121) + v) + ',' + Math.round((top ? 58 : 47) + v * 0.4) + ')';
        c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 2, y - l); c.stroke();
      }
      // desgaste suave
      for (var k = 0; k < 40; k++) { c.fillStyle = 'rgba(90,110,50,' + (0.03 + r() * 0.04) + ')'; c.beginPath(); c.arc(r() * w, r() * h, 10 + r() * 30, 0, 7); c.fill(); }
    });
  }
  function crowdTex(frameK) {
    return canvasTex(512, 256, function (c, w, h) {
      var r = FC.U.makeRng(5);
      c.fillStyle = '#0d1424'; c.fillRect(0, 0, w, h);
      var rows = 14, cols = 46, shirts = ['#e11d48', '#f8fafc', '#2563eb', '#facc15', '#16a34a', '#f97316', '#a855f7', '#e2e8f0', '#dc2626', '#0ea5e9'];
      for (var y = 0; y < rows; y++) {
        c.fillStyle = y % 2 ? '#141d33' : '#111a2e'; c.fillRect(0, y * h / rows, w, h / rows);
        for (var x = 0; x < cols; x++) {
          if (r() < 0.08) continue;
          var px = (x + 0.5 + (r() - 0.5) * 0.4) * w / cols, py = (y + 0.62) * h / rows;
          var bob = ((x * 7 + y * 3 + frameK * 5) % 3) === 0 ? -2.2 : 0;
          var sc = shirts[Math.floor(r() * shirts.length)];
          c.fillStyle = sc; c.fillRect(px - 3.2, py - 4 + bob, 6.4, 7);
          c.fillStyle = ['#f1c7a8', '#e0ac85', '#c68863', '#8d5a3b'][Math.floor(r() * 4)];
          c.beginPath(); c.arc(px, py - 7 + bob, 2.6, 0, 7); c.fill();
          if (r() < 0.12) { c.fillStyle = sc; c.fillRect(px - 5, py - 14 + bob, 10, 3); } // bufandas al aire
        }
      }
    });
  }
  function ledTex(alt) {
    var t = canvasTex(1024, 64, function (c, w, h) {
      var ads = alt ? ['LIGA IBÉRICA', 'ZENTRA STRIKE', 'NEXIA CHRONO', 'KALDOR VOLT'] : ['KALDOR VOLT', 'LUMEX WEAR', 'LIGA IBÉRICA', 'BRIVO SOUND'];
      var cols = [['#0f3d1e', '#4ade80'], ['#1e3a8a', '#facc15'], ['#111827', '#38bdf8'], ['#7f1d1d', '#fde68a']];
      for (var i = 0; i < 4; i++) {
        c.fillStyle = cols[i][0]; c.fillRect(i * w / 4, 0, w / 4, h);
        c.fillStyle = cols[i][1]; c.font = '900 34px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(ads[i], i * w / 4 + w / 8, h / 2 + 2);
      }
      c.fillStyle = 'rgba(0,0,0,.18)'; for (var y = 0; y < h; y += 3) c.fillRect(0, y, w, 1); // píxeles LED
    });
    t.wrapS = T.RepeatWrapping;
    return t;
  }
  function netTex() {
    var t = canvasTex(64, 64, function (c, w, h) {
      c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w / 2, 0); c.lineTo(w, h / 2); c.lineTo(w / 2, h); c.closePath(); c.stroke();
    });
    t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  }
  function ballTex() {
    return canvasTex(512, 256, function (c, w, h) {
      c.fillStyle = '#f8fafc'; c.fillRect(0, 0, w, h);
      var cols = ['#0f172a', '#e11d48', '#0f172a', '#facc15'];
      for (var i = 0; i < 8; i++) {
        var x = (i + 0.5) * w / 8, y = (i % 2 ? 0.3 : 0.7) * h;
        c.fillStyle = cols[i % 4];
        c.beginPath();
        for (var k = 0; k < 5; k++) { var a = k / 5 * Math.PI * 2 - Math.PI / 2; c.lineTo(x + Math.cos(a) * 26, y + Math.sin(a) * 30); }
        c.closePath(); c.fill();
        c.strokeStyle = '#cbd5e1'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x, y - 30); c.lineTo(x + w / 16, i % 2 ? h * 0.7 : h * 0.3); c.stroke();
      }
    });
  }
  function radialTex(inner, outer) {
    return canvasTex(128, 128, function (c, w) {
      var g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      g.addColorStop(0, inner); g.addColorStop(1, outer);
      c.fillStyle = g; c.fillRect(0, 0, w, w);
    }, true);
  }
  function numberTex(n, col) {
    var key = n + col;
    if (texCache[key]) return texCache[key];
    var t = canvasTex(128, 128, function (c, w, h) {
      c.clearRect(0, 0, w, h); c.fillStyle = col; c.font = '900 96px system-ui, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), w / 2, h / 2 + 6);
    });
    t.wrapS = T.RepeatWrapping; t.repeat.x = -1; // el mundo está espejado en x
    texCache[key] = t;
    return t;
  }

  // ---------------------------------------------------------------- estadio
  function buildArena() {
    arena = new T.Group(); world.add(arena);
    // césped amplio (la textura repite cada 10 m)
    var gt = grassTex(); gt.wrapS = gt.wrapT = T.RepeatWrapping; gt.repeat.set(16, 26);
    var ground = new T.Mesh(new T.PlaneGeometry(160, 260), std(0xffffff, 0.95, { map: gt }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -52);
    arena.add(ground);
    // pista exterior oscura
    var apron = new T.Mesh(new T.PlaneGeometry(200, 300), std('#1b3b22', 1));
    apron.rotation.x = -Math.PI / 2; apron.position.set(0, -0.02, -52); arena.add(apron);

    // marcas (local: portería lejana en z=0, propia en z=-105)
    var lm = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.86 });
    lm.polygonOffset = true; lm.polygonOffsetFactor = -1;
    function seg(x1, z1, x2, z2) {
      var dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
      var m = new T.Mesh(GEO.flat, lm); m.scale.set(0.12, 1, len); m.position.set((x1 + x2) / 2, 0.004, (z1 + z2) / 2); m.rotation.y = Math.atan2(dx, dz);
      arena.add(m);
    }
    seg(-34, 0, 34, 0); seg(-34, -105, 34, -105); seg(-34, -105, -34, 0); seg(34, -105, 34, 0); seg(-34, -52.5, 34, -52.5);
    [0, -105].forEach(function (gz, i) {
      var s = i === 0 ? -1 : 1;
      seg(-20.16, gz + s * 16.5, 20.16, gz + s * 16.5); seg(-20.16, gz + s * 16.5, -20.16, gz); seg(20.16, gz + s * 16.5, 20.16, gz);
      seg(-9.16, gz + s * 5.5, 9.16, gz + s * 5.5); seg(-9.16, gz + s * 5.5, -9.16, gz); seg(9.16, gz + s * 5.5, 9.16, gz);
      var spot = new T.Mesh(new T.CircleGeometry(0.15, 16), lm); spot.rotation.x = -Math.PI / 2; spot.position.set(0, 0.004, gz + s * 11); arena.add(spot);
      // media luna del área
      var arc = new T.Mesh(new T.RingGeometry(9.09, 9.21, 48, 1, Math.PI * (s > 0 ? 0.2 : 1.2), Math.PI * 0.6), lm);
      arc.rotation.x = -Math.PI / 2; arc.position.set(0, 0.004, gz + s * 11); arena.add(arc);
    });
    var cc = new T.Mesh(new T.RingGeometry(9.09, 9.21, 64), lm); cc.rotation.x = -Math.PI / 2; cc.position.set(0, 0.004, -52.5); arena.add(cc);

    // vallas LED
    var l1 = ledTex(false), l2 = ledTex(true);
    function board(x, z, len, rotY, tex) {
      var t = tex.clone(); t.needsUpdate = true; t.repeat.x = -len / 22; leds.push(t);
      var m = new T.Mesh(new T.BoxGeometry(len, 0.9, 0.12), [MAT.dark, MAT.dark, MAT.dark, MAT.dark, new T.MeshBasicMaterial({ map: t, toneMapped: false }), MAT.dark]);
      m.position.set(x, 0.45, z); m.rotation.y = rotY; arena.add(m);
    }
    board(0, 4, 84, Math.PI, l1);
    board(-37, -52, 120, Math.PI / 2, l2); board(37, -52, 120, -Math.PI / 2, l2);
    board(0, -109, 84, 0, l1);

    // gradas: talud con público + techo con luces
    crowd.tex = [crowdTex(0), crowdTex(1)];
    function stand(cx, cz, len, rotY) {
      var g = new T.Group(); g.position.set(cx, 0, cz); g.rotation.y = rotY; arena.add(g);
      var tx = crowd.tex.map(function (src) { var t = src.clone(); t.needsUpdate = true; t.wrapS = T.RepeatWrapping; t.repeat.set(len / 26, 1); return t; });
      var mat = std(0xffffff, 0.9, { map: tx[0], emissive: new T.Color('#ffffff'), emissiveMap: tx[0], emissiveIntensity: 0.35, side: T.DoubleSide });
      crowd.mats.push({ mat: mat, tex: tx });
      var rake = new T.Mesh(new T.PlaneGeometry(len, 30), mat);
      rake.position.set(0, 11, 13); rake.rotation.x = 0.95; g.add(rake); // inclinada ~35°
      var fascia = new T.Mesh(new T.BoxGeometry(len, 2.6, 1), std('#1e293b', 0.6)); fascia.position.set(0, 1.3, 0.2); g.add(fascia);
      var stripe = new T.Mesh(new T.BoxGeometry(len, 0.25, 0.05), new T.MeshBasicMaterial({ color: '#38bdf8', toneMapped: false })); stripe.position.set(0, 2.45, -0.32); g.add(stripe);
      var roof = new T.Mesh(new T.BoxGeometry(len + 4, 0.8, 20), std('#0b1020', 0.5)); roof.position.set(0, 27, 20); g.add(roof);
      var lights = new T.Mesh(new T.BoxGeometry(len, 0.15, 0.6), new T.MeshBasicMaterial({ color: '#fffbea', toneMapped: false })); lights.position.set(0, 26.5, 10.5); g.add(lights);
      var back = new T.Mesh(new T.BoxGeometry(len + 4, 30, 1), std('#070b14', 1)); back.position.set(0, 13, 32); g.add(back);
    }
    stand(0, 8, 96, 0);                  // detrás de la portería lejana (mira hacia -z)
    stand(-42, -52, 128, -Math.PI / 2);  // lateral izquierda (crece hacia fuera, -x)
    stand(42, -52, 128, Math.PI / 2);    // lateral derecha
    stand(0, -113, 96, Math.PI);         // detrás de la propia

    // torres de focos con halo
    var glow = new T.SpriteMaterial({ map: radialTex('rgba(255,250,230,1)', 'rgba(255,250,230,0)'), blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
    [[-52, 14], [52, 14], [-52, -118], [52, -118]].forEach(function (p) {
      var pole = new T.Mesh(new T.CylinderGeometry(0.5, 0.8, 42, 8), std('#1f2937', 0.6)); pole.position.set(p[0], 21, p[1]); arena.add(pole);
      var head = new T.Mesh(new T.BoxGeometry(9, 5, 0.6), new T.MeshBasicMaterial({ color: '#fffdf0', toneMapped: false }));
      head.position.set(p[0] * 0.97, 43, p[1] - Math.sign(p[1] + 52) * 1); head.lookAt(0, 0, -52); arena.add(head);
      var s = new T.Sprite(glow); s.scale.set(38, 38, 1); s.position.copy(head.position); arena.add(s);
    });
  }

  function buildSky() {
    var g = new T.SphereGeometry(600, 24, 12), cols = [], pos = g.attributes.position;
    var top = new T.Color('#01030a'), mid = new T.Color('#0b1733'), hor = new T.Color('#25385c');
    for (var i = 0; i < pos.count; i++) {
      var y = pos.getY(i) / 600, c = y > 0.25 ? mid.clone().lerp(top, Math.min(1, (y - 0.25) / 0.75)) : hor.clone().lerp(mid, Math.max(0, y / 0.25));
      cols.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    sky = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }));
    scene.add(sky);
  }

  // ---------------------------------------------------------------- jugador articulado
  function buildGeos() {
    GEO.flat = new T.BoxGeometry(1, 0.002, 1);
    GEO.torso = new T.CylinderGeometry(0.21, 0.165, 0.56, 12);
    GEO.shorts = new T.CylinderGeometry(0.175, 0.2, 0.26, 12);
    GEO.head = new T.SphereGeometry(0.115, 18, 14);
    GEO.hair = new T.SphereGeometry(0.123, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56); GEO.hair.rotateX(-0.42);
    GEO.pony = limb(0.04, 0.025, 0.26, 8);
    GEO.neck = new T.CylinderGeometry(0.05, 0.058, 0.1, 8);
    GEO.thigh = limb(0.086, 0.066, 0.44, 10);
    GEO.shin = limb(0.064, 0.046, 0.43, 10);
    GEO.upper = limb(0.058, 0.047, 0.3, 8);
    GEO.fore = limb(0.046, 0.037, 0.27, 8);
    GEO.hand = new T.SphereGeometry(0.046, 8, 6);
    GEO.glove = new T.BoxGeometry(0.12, 0.14, 0.06);
    GEO.boot = new T.BoxGeometry(0.1, 0.075, 0.27); GEO.boot.translate(0, -0.035, 0.055);
    GEO.eye = new T.SphereGeometry(0.014, 6, 4);
    GEO.num = new T.PlaneGeometry(0.24, 0.24);
    GEO.shadow = new T.PlaneGeometry(1, 1); GEO.shadow.rotateX(-Math.PI / 2);
    GEO.ball = new T.SphereGeometry(0.11, 28, 18);
    GEO.post = new T.CylinderGeometry(0.06, 0.06, GOAL_H, 12);
    GEO.bar = new T.CylinderGeometry(0.06, 0.06, GOAL_W * 2 + 0.12, 12);
    GEO.ring = new T.RingGeometry(0.9, 1, 48); GEO.ring.rotateX(-Math.PI / 2);
    GEO.cone = new T.ConeGeometry(0.16, 0.42, 14); GEO.cone.translate(0, 0.21, 0);
    MAT.boot = std('#0b0f19', 0.45);
    MAT.glove = std('#f8fafc', 0.6);
    MAT.eye = new T.MeshBasicMaterial({ color: '#111' });
    MAT.dark = std('#0b1020', 0.7);
    MAT.shadow = new T.MeshBasicMaterial({ map: radialTex('rgba(0,0,0,.6)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false });
    MAT.white = std('#f8fafc', 0.35, { emissive: new T.Color('#222'), emissiveIntensity: 0.3 });
    MAT.cone = std('#f97316', 0.5, { emissive: new T.Color('#7c2d12'), emissiveIntensity: 0.3 });
  }

  var SKINS = ['#f3cfb3', '#e8b48f', '#c98d68', '#9c6644', '#6b4127', '#4a2c1a'];
  var HAIRS = ['#1b120c', '#2b1a10', '#4a2f1a', '#7a4b23', '#c8a165', '#0b0b0b'];

  function makePlayer(key) {
    var h = hash(key + ':' + seed);
    var p = { root: new T.Group(), body: new T.Group(), kitKey: '' };
    p.root.add(p.body); p.body.rotation.order = 'YXZ';
    p.mShirt = std('#fff', 0.75); p.mShorts = std('#fff', 0.8); p.mSock = std('#fff', 0.85);
    p.mSkin = std(SKINS[h % SKINS.length], 0.6); p.mHair = std(HAIRS[(h >> 4) % HAIRS.length], 0.9);
    var add = function (parent, geo, mat, x, y, z) { var m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); parent.add(m); return m; };
    p.pelvis = new T.Group(); p.pelvis.position.y = 0.98; p.body.add(p.pelvis);
    add(p.pelvis, GEO.shorts, p.mShorts, 0, -0.03, 0);
    function leg(side) {
      var hip = new T.Group(); hip.position.set(side * 0.095, -0.1, 0); p.pelvis.add(hip);
      add(hip, GEO.thigh, p.mSkin);
      var knee = new T.Group(); knee.position.y = -0.44; hip.add(knee);
      add(knee, GEO.shin, p.mSock);
      add(knee, GEO.boot, MAT.boot, 0, -0.43, 0);
      return { hip: hip, knee: knee };
    }
    p.legL = leg(-1); p.legR = leg(1);
    p.spine = new T.Group(); p.spine.position.y = 0.06; p.pelvis.add(p.spine);
    var torso = add(p.spine, GEO.torso, p.mShirt, 0, 0.3, 0); torso.scale.set(1.12, 1, 0.72);
    add(p.spine, GEO.neck, p.mSkin, 0, 0.62, 0);
    p.head = new T.Group(); p.head.position.y = 0.74; p.spine.add(p.head);
    add(p.head, GEO.head, p.mSkin);
    p.hair = add(p.head, GEO.hair, p.mHair, 0, 0.01, -0.005);
    p.pony = add(p.head, GEO.pony, p.mHair, 0, 0.02, -0.12); p.pony.rotation.x = -0.5;
    add(p.head, GEO.eye, MAT.eye, -0.04, 0.015, 0.105); add(p.head, GEO.eye, MAT.eye, 0.04, 0.015, 0.105);
    p.num = add(p.spine, GEO.num, new T.MeshBasicMaterial({ transparent: true, depthWrite: false }), 0, 0.36, -0.125);
    p.num.rotation.y = Math.PI; p.num.visible = false;
    function arm(side) {
      var sh = new T.Group(); sh.position.set(side * 0.255, 0.53, 0); p.spine.add(sh);
      var up = add(sh, GEO.upper, p.mShirt);
      var el = new T.Group(); el.position.y = -0.3; sh.add(el);
      var fore = add(el, GEO.fore, p.mSkin);
      var hand = add(el, GEO.hand, p.mSkin, 0, -0.28, 0);
      var glove = add(el, GEO.glove, MAT.glove, 0, -0.29, 0); glove.visible = false;
      return { sh: sh, el: el, fore: fore, hand: hand, glove: glove, up: up };
    }
    p.armL = arm(-1); p.armR = arm(1);
    p.shadow = new T.Mesh(GEO.shadow, MAT.shadow); p.shadow.position.y = 0.006;
    world.add(p.root); world.add(p.shadow);
    p.female = gender === 'f';
    p.pony.visible = p.female || (h % 7 === 0);
    p.number = 2 + (h % 10);
    return p;
  }
  function setKit(p, kit, o) {
    var k = kit.c1 + kit.c2 + (o.gloves ? 'g' : '') + (o.back ? 'b' : '');
    if (p.kitKey === k) return;
    p.kitKey = k;
    p.mShirt.color.set(kit.c1); p.mShorts.color.set(kit.c2); p.mSock.color.set(kit.c1);
    var gloves = !!o.gloves;
    [p.armL, p.armR].forEach(function (a) { a.glove.visible = gloves; a.hand.visible = !gloves; a.fore.material = gloves ? p.mShirt : p.mSkin; });
    p.num.visible = !!o.back;
    if (o.back) { p.num.material.map = numberTex(p.number, kit.c2); p.num.material.needsUpdate = true; }
  }
  function pose(p, o) {
    var moving = o.run != null && o.run !== 0, ph = o.run || 0, a = moving ? (o.stride || 0.62) : 0;
    var s = Math.sin(ph), c = Math.cos(ph);
    var crouch = o.crouch || 0, slide = o.slide || 0;
    p.legL.hip.rotation.set(-s * a - crouch * 0.6, 0, 0.04);
    p.legR.hip.rotation.set(s * a - crouch * 0.6, 0, -0.04);
    p.legL.knee.rotation.x = 0.12 + Math.max(0, Math.sin(ph + 1.7)) * 1.15 * a / 0.62 + crouch * 1.0;
    p.legR.knee.rotation.x = 0.12 + Math.max(0, Math.sin(ph + 1.7 + Math.PI)) * 1.15 * a / 0.62 + crouch * 1.0;
    p.pelvis.position.y = 0.98 + Math.abs(c) * 0.045 * (a / 0.62) - crouch * 0.2;
    p.spine.rotation.x = 0.12 * (a / 0.62) + crouch * 0.35;
    p.spine.rotation.y = s * 0.12 * a;
    if (o.arms) {
      p.armL.sh.rotation.set(0, 0, -2.5); p.armR.sh.rotation.set(0, 0, 2.5);
      p.armL.el.rotation.x = 0; p.armR.el.rotation.x = 0;
    } else {
      p.armL.sh.rotation.set(s * a * 0.9, 0, -0.12 - crouch * 0.4); p.armR.sh.rotation.set(-s * a * 0.9, 0, 0.12 + crouch * 0.4);
      p.armL.el.rotation.x = -(moving ? 1.25 : 0.25); p.armR.el.rotation.x = -(moving ? 1.25 : 0.25);
    }
    if (slide) {
      p.body.rotation.x = -1.15 * slide;
      p.legR.hip.rotation.x = -1.35 * slide; p.legR.knee.rotation.x = 0.05;
      p.legL.hip.rotation.x = -0.5 * slide; p.legL.knee.rotation.x = 1.3 * slide;
      p.pelvis.position.y = 0.98 - 0.62 * slide;
      p.armL.sh.rotation.set(0.5, 0, -0.9); p.armR.sh.rotation.set(0.5, 0, 0.9);
    } else p.body.rotation.x = 0;
  }

  // ---------------------------------------------------------------- pools por frame
  function take(kind, key, make) {
    var pl = pools[kind] || (pools[kind] = { map: {}, n: 0 });
    if (key == null) key = 'a' + (pl.n++);
    var it = pl.map[key];
    if (!it) { it = pl.map[key] = make(key); }
    it._f = frame;
    return it;
  }

  // ---------------------------------------------------------------- API
  R.init = function (canvas) {
    T = window.THREE;
    if (!T) return false;
    try {
      renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    } catch (e) { return false; }
    if (!renderer.getContext()) return false;
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    scene = new T.Scene();
    scene.fog = new T.Fog('#0b1733', 75, 260);
    scene.background = new T.Color('#050a18');
    camera = new T.PerspectiveCamera(50, 1, 0.05, 900);
    camera.rotation.order = 'YXZ';
    world = new T.Group(); world.scale.x = -1; scene.add(world); // x de juego = derecha en pantalla
    scene.add(new T.HemisphereLight('#c7d2fe', '#1f4d25', 0.85));
    var key = new T.DirectionalLight('#fff3dc', 1.9); key.position.set(18, 40, -35); scene.add(key);
    var rim = new T.DirectionalLight('#9ec5ff', 0.8); rim.position.set(-25, 30, 90); scene.add(rim);
    scene.add(new T.AmbientLight('#ffffff', 0.12));
    buildGeos(); buildSky(); buildArena();
    R.ok = true;
    return true;
  };
  R.config = function (o) { gender = o.gender === 'f' ? 'f' : 'm'; seed = o.seed || 1; };
  R.resize = function (w, h, f, hz, dpr) {
    W = w; H = h; F = f; HZ = hz;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    var n = camera.near;
    camera.projectionMatrix.makePerspective(-(W / 2) / F * n, (W / 2) / F * n, HZ / F * n, -(H - HZ) / F * n, n, camera.far);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  };
  R.setArena = function (endZ) { arena.position.z = endZ; };
  R.excite = function (s) { crowd.excite = Math.max(crowd.excite, s); };
  R.begin = function () { frame++; Object.keys(pools).forEach(function (k) { pools[k].n = 0; }); };
  R.end = function () {
    Object.keys(pools).forEach(function (k) {
      var m = pools[k].map;
      Object.keys(m).forEach(function (key) { var it = m[key], vis = it._f === frame; if (it.root) it.root.visible = vis; if (it.shadow) it.shadow.visible = vis; if (it.mesh) it.mesh.visible = vis; });
    });
  };

  R.person = function (x, z, kit, o) {
    o = o || {};
    var p = take('person', o.id, makePlayer);
    setKit(p, kit, o);
    p.root.position.set(x, o.jump || 0, z);
    p.root.rotation.set(0, 0, -(o.dive || 0));
    var face = o.face != null ? o.face : Math.atan2(R._cam.x - x, R._cam.z - z);
    p.body.rotation.y = face;
    pose(p, o);
    var sc = 0.9 + (o.dive ? Math.abs(Math.sin(o.dive)) * 0.9 : 0) + (o.slide || 0) * 0.6;
    p.shadow.position.set(x, 0.006, z); p.shadow.scale.set(sc, 1, 0.75 + (o.slide || 0) * 0.9);
    p.shadow.material.opacity = 1 / (1 + (o.jump || 0) * 2);
  };
  R.ball = function (b) {
    var it = take('ball', 'ball', function () {
      var t = ballTex();
      var mesh = new T.Mesh(GEO.ball, std(0xffffff, 0.38, { map: t }));
      var sh = new T.Mesh(GEO.shadow, MAT.shadow.clone());
      world.add(mesh); world.add(sh);
      return { mesh: mesh, shadow: sh };
    });
    it.mesh.position.set(b.x, b.y, b.z);
    it.mesh.rotation.set(b.spin || 0, (b.spin || 0) * 0.27, 0);
    var hgt = Math.max(0, b.y - 0.11);
    it.shadow.position.set(b.x, 0.005, b.z); it.shadow.scale.setScalar(0.42 * (1 + hgt * 0.35));
    it.shadow.material.opacity = 0.9 / (1 + hgt * 1.2);
  };
  R.goal = function (z, shake, id, flip) {
    var it = take('goal', id || ('g' + Math.round(z * 10)), function () {
      var root = new T.Group();
      var l = new T.Mesh(GEO.post, MAT.white); l.position.set(-GOAL_W - 0.06, GOAL_H / 2, 0); root.add(l);
      var r = new T.Mesh(GEO.post, MAT.white); r.position.set(GOAL_W + 0.06, GOAL_H / 2, 0); root.add(r);
      var b = new T.Mesh(GEO.bar, MAT.white); b.rotation.z = Math.PI / 2; b.position.set(0, GOAL_H + 0.06, 0); root.add(b);
      var nt = netTex(); nt.repeat.set(30, 10);
      var nm = new T.MeshBasicMaterial({ map: nt, transparent: true, opacity: 0.55, depthWrite: false, side: T.DoubleSide });
      var back = new T.Mesh(new T.PlaneGeometry(GOAL_W * 2, 2.6), nm);
      back.position.set(0, GOAL_H / 2 - 0.05, 1.55); back.rotation.x = -0.38; root.add(back);
      var top = new T.Mesh(new T.PlaneGeometry(GOAL_W * 2, 1.05), nm); top.rotation.x = Math.PI / 2; top.position.set(0, GOAL_H, 0.52); root.add(top);
      [-1, 1].forEach(function (s) {
        var sideG = new T.BufferGeometry();
        sideG.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0, GOAL_H, 0, 0, GOAL_H, 1.05, 0, 0, 0, 0, GOAL_H, 1.05, 0, 0, 2.05], 3));
        sideG.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 0, 1, 0.4, 1, 0, 0, 0.4, 1, 0.8, 0], 2));
        var side = new T.Mesh(sideG, nm.clone()); side.material.map = nt.clone(); side.material.map.needsUpdate = true; side.material.map.repeat.set(9, 10);
        side.position.x = s * GOAL_W; root.add(side);
      });
      var sb = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, GOAL_W * 2, 6), MAT.white); sb.rotation.z = Math.PI / 2; sb.position.set(0, 0.03, 2.05); root.add(sb);
      world.add(root);
      return { root: root, back: back };
    });
    it.root.position.z = z; it.root.rotation.y = flip ? Math.PI : 0;
    var k = shake ? Math.sin(performance.now() / 28) * 0.18 * shake : 0;
    it.back.position.z = 1.55 + Math.max(0, k);
  };
  R.line = function (x1, z1, x2, z2, col, wd) {
    var it = take('line', null, function () { var m = new T.Mesh(GEO.flat, new T.MeshBasicMaterial({ transparent: true })); world.add(m); return { mesh: m }; });
    var c = parseCol(col || 'rgba(255,255,255,.85)'), dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
    it.mesh.material.color.copy(c.c); it.mesh.material.opacity = c.a;
    it.mesh.scale.set(wd || 0.12, 1, len); it.mesh.position.set((x1 + x2) / 2, 0.008, (z1 + z2) / 2); it.mesh.rotation.y = Math.atan2(dx, dz);
  };
  R.ring = function (x, z, col, rad, y) {
    var it = take('ring', null, function () { var m = new T.Mesh(GEO.ring, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })); world.add(m); return { mesh: m }; });
    var c = parseCol(col);
    it.mesh.material.color.copy(c.c); it.mesh.material.opacity = c.a;
    it.mesh.position.set(x, (y || 0) + 0.012, z); it.mesh.scale.setScalar(rad || 0.8);
  };
  R.cone = function (x, z) {
    var it = take('cone', null, function () { var m = new T.Mesh(GEO.cone, MAT.cone); world.add(m); return { mesh: m }; });
    it.mesh.position.set(x, 0, z);
  };

  R._cam = { x: 0, z: 0 };
  R.render = function (cam, dt) {
    R._cam = cam;
    camera.position.set(-(cam.x + (cam.sx || 0)), cam.y + (cam.sy || 0), cam.z);
    camera.rotation.set(0, Math.PI, (cam.roll || 0));
    sky.position.copy(camera.position);
    // público animado (más rápido cuando hay gol)
    crowd.excite = Math.max(0, crowd.excite - dt);
    crowd.t += dt * (crowd.excite > 0 ? 9 : 2.2);
    var k = Math.floor(crowd.t) % 2;
    if (k !== crowd.k) {
      crowd.k = k;
      crowd.mats.forEach(function (cm) {
        cm.mat.map = cm.tex[k]; cm.mat.emissiveMap = cm.tex[k]; cm.mat.emissiveIntensity = crowd.excite > 0 ? 0.6 : 0.35;
      });
    }
    leds.forEach(function (t) { t.offset.x += dt * 0.02; });
    renderer.render(scene, camera);
  };
  R.info = function () { return renderer ? renderer.info.render : null; };
  /** Nombre del renderizador WebGL (para detectar GPU por software en pruebas). */
  R.gpu = function () {
    if (!renderer) return '';
    var gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
  };

  FC.R3 = R;
})(FC);
