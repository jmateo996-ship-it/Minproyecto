/* =========================================================================
   Puerta de acceso de la versión web de prueba (enlaces por tandas).
   Cada enlace termina en #CÓDIGO. La primera vez que un móvil lo abre, el
   código queda unido a ese móvil (guardado en la base de datos de la página
   como huella SHA‑256, nunca el código en claro). Si otro móvil abre el
   mismo enlace, se le muestra que ya está en uso. El propietario entra sin
   código. No es un sistema de seguridad: sirve para repartir pruebas.
   ========================================================================= */
(() => {
  const gate = document.getElementById('accessGate');
  const msg = document.getElementById('accessMsg');
  const sub = document.getElementById('accessSub');
  const say = (title, text, ok) => { msg.textContent = title; sub.textContent = text || ''; gate.dataset.state = ok ? 'ok' : 'stop'; };
  const open = mode => { gate.hidden = true; if (mode === 'campana' && window.__setCampaign) window.__setCampaign(true); };
  const ls = {
    get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } },
  };
  const es = (navigator.language || 'es').toLowerCase().startsWith('es') || !(navigator.language || '').toLowerCase().startsWith('en');
  const L = es ? {
    checking: 'Comprobando tu enlace…', noCode: 'Falta el código del enlace',
    noCodeSub: 'Abre el enlace completo que te enviaron (termina en #CÓDIGO).',
    invalid: 'Este enlace no es válido', invalidSub: 'Revisa que esté completo o pide uno nuevo.',
    taken: 'Este enlace ya se está usando en otro móvil', takenSub: 'Cada enlace sirve para un solo móvil. Pide uno nuevo.',
    signedOut: 'Inicia sesión en Claude para activar el enlace', signedOutSub: 'El enlace se une a tu móvil la primera vez que lo abres con la sesión iniciada.',
    error: 'No se ha podido comprobar el enlace', errorSub: 'Revisa tu conexión y vuelve a abrirlo.',
    expired: 'Tu prueba ha terminado', expiredSub: 'Gracias por probar Éxodo 2942. Si quieres seguir jugando, pide un enlace nuevo.',
    trial: n => 'Prueba gratuita: ' + (n === 1 ? 'te queda 1 día' : 'te quedan ' + n + ' días'),
    wrong: p => 'Este enlace es para ' + p, wrongSub: p => 'Ábrelo en un ' + p + ' o pide un enlace para tu móvil.',
  } : {
    checking: 'Checking your link…', noCode: 'The link code is missing',
    noCodeSub: 'Open the full link you were sent (it ends in #CODE).',
    invalid: 'This link is not valid', invalidSub: 'Check that it is complete or ask for a new one.',
    taken: 'This link is already in use on another phone', takenSub: 'Each link works on one phone only. Ask for a new one.',
    signedOut: 'Sign in to Claude to activate the link', signedOutSub: 'The link joins your phone the first time you open it while signed in.',
    error: 'The link could not be checked', errorSub: 'Check your connection and open it again.',
    expired: 'Your trial has ended', expiredSub: 'Thanks for testing Éxodo 2942. Ask for a new link if you want to keep playing.',
    trial: n => 'Free trial: ' + n + (n === 1 ? ' day' : ' days') + ' left',
    wrong: p => 'This link is for ' + p, wrongSub: p => 'Open it on an ' + p + ' or ask for a link for your phone.',
  };
  // Plataforma del móvil (los iPad modernos se presentan como Mac con pantalla táctil)
  const ua = navigator.userAgent || '';
  const platform = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'iphone'
    : /Android/i.test(ua) ? 'android' : 'otro';
  const PNAME = { iphone: 'iPhone', android: 'Android' };
  const SERVER = 'https://exodo-pruebas.exodo2942.workers.dev/check';
  say(L.checking, '', true);

  const sha = async s => {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
  };
  let device = ls.get('exodo.device');
  if (!device) { device = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); ls.set('exodo.device', device); }

  (async () => {
    const timer = setTimeout(() => say(L.error, L.errorSub), 15000);
    try {
      const user = window.claude?.use ? await window.claude.use('user') : null;
      if (user && (await user.isOwner())) { clearTimeout(timer); return open(); }
      const fromHash = decodeURIComponent((location.hash || '').slice(1)).trim().toUpperCase();
      const code = fromHash || ls.get('exodo.code') || '';
      if (!/^[A-Z0-9]{6,16}$/.test(code)) { clearTimeout(timer); return say(L.noCode, L.noCodeSub); }
      const db = window.claude?.use ? await window.claude.use('db') : null;
      if (!db) {
        // Sin sesión de Claude (por ejemplo, Safari del iPhone con el enlace público): se comprueba el
        // código con la lista de huellas que va dentro de la página y queda unido a este móvil.
        clearTimeout(timer);
        const known = (window.EXODO_CODES || {})[await sha(code)];
        if (known === undefined) return say(L.invalid, L.invalidSub);
        const [kp, km, kt, kc] = known.split(':');
        if (kp && PNAME[kp] && kp !== platform) return say(L.wrong(PNAME[kp]), L.wrongSub(PNAME[kp]));
        ls.set('exodo.code', code);
        if (kt) {
          // Servidor de Cloudflare: une el enlace al primer móvil y cuenta los días con su propia hora.
          // Si no responde (sin cobertura, caído…), se usa la comprobación local de abajo.
          const expireAt = end => setInterval(() => {
            if (Date.now() < end) return;
            if (window.__G) window.__G.paused = true;
            gate.hidden = false; say(L.expired, L.expiredSub);
          }, 30000);
          try {
            const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 8000);
            const res = await fetch(SERVER, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
              body: JSON.stringify({ h: await sha(code), device, platform }) });
            clearTimeout(to);
            const r = await res.json();
            if (r.status === 'invalid') return say(L.invalid, L.invalidSub);
            if (r.status === 'wrong') return say(L.wrong(PNAME[r.platform] || r.platform), L.wrongSub(PNAME[r.platform] || r.platform));
            if (r.status === 'taken') return say(L.taken, L.takenSub);
            if (r.status === 'expired') return say(L.expired, L.expiredSub);
            if (r.status === 'ok') {
              if (r.end) expireAt(r.end);
              if (r.left) { say(L.trial(r.left), '', true); return setTimeout(() => open(r.mode || km), 2200); }
              return open(r.mode || km);
            }
          } catch (e) { /* sin servidor: comprobación local */ }
          // Prueba de kt días desde la primera vez que se abre en este móvil. Además el enlace caduca
          // del todo en la fecha kc, aunque se borren los datos del navegador o se abra en otro móvil.
          const key = 'exodo.trial.' + code, now = Date.now();
          let first = +ls.get(key) || 0;
          if (!first) { first = now; ls.set(key, String(now)); }
          const cap = kc ? Date.parse(kc.slice(0, 4) + '-' + kc.slice(4, 6) + '-' + kc.slice(6, 8) + 'T23:59:59') : Infinity;
          const end = Math.min(first + kt * 864e5, cap);
          if (now >= end) return say(L.expired, L.expiredSub);
          expireAt(end);
          say(L.trial(Math.max(1, Math.ceil((end - now) / 864e5))), '', true);
          return setTimeout(() => open(km), 2200);
        }
        return open(km);
      }
      const ref = db.doc('codes/' + await sha(code));
      let snap = await ref.get();
      if (!snap.exists) { clearTimeout(timer); return say(L.invalid, L.invalidSub); }
      let d = snap.data() || {};
      // Enlaces de tanda iPhone o Android: solo valen en ese tipo de móvil (los genéricos, en cualquiera)
      if (d.platform && PNAME[d.platform] && d.platform !== platform) {
        clearTimeout(timer); return say(L.wrong(PNAME[d.platform]), L.wrongSub(PNAME[d.platform]));
      }
      // Quien solo puede leer (visitas de fuera de la cuenta) no puede reclamar en el servidor:
      // se comprueba que el código exista y esté libre, y queda unido solo en este móvil.
      const canWrite = user ? await user.can('data.write') : null;
      if (!d.device && canWrite === false) {
        clearTimeout(timer); ls.set('exodo.code', code); return open(d.mode);
      }
      if (!d.device) {
        // Reclamar el código: lease corto para que dos móviles no lo reclamen a la vez
        const lease = await ref.acquire({ holder: device, ttlMs: 5000 });
        if (lease.acquired) {
          snap = await ref.get(); d = snap.data() || {};
          if (!d.device) {
            try { await ref.update({ device, claimedAt: new Date().toISOString(), ua: (navigator.userAgent || '').slice(0, 160) }); d.device = device; }
            catch (e) { if (e && e.code === 'invalid_argument') { clearTimeout(timer); ls.set('exodo.code', code); return open(d.mode); } throw e; }
          }
        } else {
          await new Promise(r => setTimeout(r, 1500));
          snap = await ref.get(); d = snap.data() || {};
        }
      }
      clearTimeout(timer);
      if (d.device === device) { ls.set('exodo.code', code); return open(d.mode); }
      say(L.taken, L.takenSub);
    } catch (e) {
      clearTimeout(timer);
      say(L.error, L.errorSub);
    }
  })();
})();
