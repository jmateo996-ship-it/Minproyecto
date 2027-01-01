/* Eco de Sal — enlaces de prueba privados (Cloudflare Worker + KV).
   Cada enlace es para una plataforma (android | iphone), caduca en una fecha fija y queda ligado al
   primer navegador que lo ACTIVA pulsando el botón (las vistas previas de WhatsApp o Telegram no lo gastan).
   /panel/<código>/ es la página privada de entregas del autor (panel.js).
   En KV solo se guarda la huella SHA-256 del código: "t:<huella>" -> { platform, exp, device?, claimed?, ua? } */
import GAME from './game.html';
import { panel } from './panel.js';

const H = { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex, nofollow', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY' };
const NAME = { android: 'Android', iphone: 'iPhone' };
const fmt = ms => new Date(ms).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

const page = (title, body, status = 200, extra = {}) => new Response(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>${title} · Eco de Sal</title><style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 120%,#7a3a5a 0%,#2b1b4a 45%,#120a14 100%);
color:#f6efe0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center;padding:24px;box-sizing:border-box}
.c{max-width:420px}.logo{font-family:Georgia,serif;font-weight:bold;font-size:44px;color:#ffcf5a;text-shadow:0 0 24px rgba(255,190,70,.6);letter-spacing:1px}
h1{font-family:Georgia,serif;font-weight:normal;font-size:24px;margin:18px 0 8px}p{color:#d9cbe8;line-height:1.5;margin:8px 0}
.n{font-size:14px;color:#b9a8cf}button{margin-top:20px;font:800 19px system-ui,sans-serif;color:#1a0e08;background:#ffcf5a;border:0;border-radius:40px;
padding:16px 34px;box-shadow:0 0 30px rgba(255,190,70,.55)}b{color:#ffcf5a}</style></head>
<body><div class="c"><div class="logo">ECO DE SAL</div>${body}</div></body></html>`, { status, headers: { ...H, ...extra } });
const msg = (title, text, status) => page(title, `<h1>${title}</h1><p>${text}</p>`, status);

const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const cookie = (req, k) => { for (const p of (req.headers.get('cookie') || '').split(';')) { const i = p.indexOf('='); if (i > 0 && p.slice(0, i).trim() === k) return p.slice(i + 1).trim(); } return null; };
function platformOf(ua, touch) {
  if (/Android/i.test(ua) || (/X11; Linux/i.test(ua) && !/CrOS/i.test(ua) && touch)) return 'android'; // tabletas Android en «versión de escritorio»
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && touch)) return 'iphone'; // iPadOS se presenta como Mac
  return 'otro';
}

// Aviso para jugar en horizontal (solo en la versión web)
const ROTATE = `<style>#rot{display:none;position:fixed;inset:0;z-index:99;background:#120a14;color:#f6efe0;font:600 20px system-ui,sans-serif;
align-items:center;justify-content:center;text-align:center;padding:30px}@media (orientation:portrait) and (pointer:coarse){#rot{display:flex}}</style>
<div id="rot"><div><div style="font-size:54px">📱↻</div>Gira el móvil para jugar<br><span style="font-size:15px;opacity:.7">Eco de Sal se juega en horizontal</span></div></div>`;

// Política de privacidad pública (enlace que pide Google Play). Texto fuente: docs/privacidad.md
const PRIVACIDAD = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Política de privacidad — Eco de Sal</title>
<style>body{margin:0;background:#120a14;color:#f6efe0;font:17px/1.6 system-ui,sans-serif}main{max-width:640px;margin:0 auto;padding:32px 20px}h1{color:#ffd36b;font-size:26px;line-height:1.25}h2{color:#ffd36b;font-size:19px;margin-top:28px}</style></head><body><main>
<h1>Política de privacidad — Eco de Sal</h1><p>Última actualización: 22 de diciembre de 2026</p>
<p>Esta política se aplica al juego para Android «Eco de Sal» (<code>com.ecodesal.juego</code>).</p>
<p><b>El desarrollador de Eco de Sal no recopila, no guarda en servidores y no comparte ningún dato personal.</b></p>
<h2>Qué hace la app</h2><ul><li>No necesita registrarse y se puede jugar sin conexión. Solo usa internet para la compra opcional a través de Google Play.</li>
<li>La partida guardada y los ajustes se almacenan solo en tu dispositivo. Pueden incluirse en la copia de seguridad de Android de tu cuenta de Google, si la tienes activada.</li>
<li>No contiene anuncios, analíticas ni herramientas de seguimiento. Para la compra incluye la biblioteca de facturación de Google Play.</li></ul>
<h2>Compra del juego completo</h2><p>La compra es opcional y la gestiona Google Play con tu cuenta de Google. El desarrollador no recibe los datos de tu tarjeta. La app solo consulta a Google Play si la compra está hecha y guarda esa respuesta en tu dispositivo. El tratamiento que hace Google se rige por la <a style="color:#ffd36b" href="https://policies.google.com/privacy">política de privacidad de Google</a>.</p>
<h2>Eliminar tus datos</h2><p>Si desinstalas la app o borras sus datos desde los ajustes de Android, se elimina la partida guardada en el dispositivo.</p>
<h2>Menores</h2><p>La app no recoge datos de nadie, tampoco de menores.</p>
<h2>Contacto</h2><p>Para cualquier duda sobre privacidad, escribe al correo de contacto del desarrollador que aparece en la ficha de Eco de Sal en Google Play.</p>
</main></body></html>`;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const pm = url.pathname.match(/^\/panel\/([A-Za-z0-9_-]{32,64})(\/|\/entrega|\/estado)$/);
    if (pm) return await panel(req, env, url, pm[1], pm[2], H) || msg('Prueba privada', 'Eco de Sal solo se abre con un enlace de invitación personal.', 404);
    if (url.pathname === '/privacidad') return new Response(PRIVACIDAD, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600', 'x-content-type-options': 'nosniff' } });
    const m = url.pathname.match(/^\/j\/([A-Za-z0-9_-]{20,64})(\/(activar)?)?$/);
    if (!m) return msg('Prueba privada', 'Eco de Sal solo se abre con un enlace de invitación personal.', 404);
    const token = m[1], base = `/j/${token}/`, key = 't:' + await sha(token);
    const rec = await env.ENLACES.get(key, 'json');
    if (!rec) return msg('Enlace no válido', 'Este enlace no existe o ya ha caducado.', 410);
    const now = Date.now();
    if (now >= rec.exp) return msg('Enlace caducado', 'El periodo de prueba de este enlace ha terminado. ¡Gracias por jugar!', 410);
    const ck = 'eds_' + token.slice(0, 10), ua = req.headers.get('user-agent') || '';
    const maxAge = Math.floor((rec.exp - now) / 1000), plat = NAME[rec.platform] || rec.platform;

    // Activación: solo con el botón (POST), así las vistas previas de enlaces no lo consumen
    if (m[3] === 'activar') {
      if (req.method !== 'POST') return Response.redirect(url.origin + base, 303);
      if (rec.device) return cookie(req, ck) === rec.device ? Response.redirect(url.origin + base, 303) : msg('Enlace ya en uso', 'Este enlace ya se activó en otro dispositivo y no se puede compartir. Pide tu propio enlace.', 403);
      const touch = (await req.formData().catch(() => new FormData())).get('touch') === '1';
      const p = platformOf(ua, touch);
      if (p !== rec.platform) return msg('Dispositivo no compatible', `Este enlace es para <b>${plat}</b>. Ábrelo desde tu ${plat}.`, 403);
      rec.device = crypto.randomUUID(); rec.claimed = now; rec.ua = ua.slice(0, 160);
      await env.ENLACES.put(key, JSON.stringify(rec), { expiration: Math.floor(rec.exp / 1000) + 86400 });
      return new Response(null, { status: 303, headers: { location: base, 'cache-control': 'no-store', 'set-cookie': `${ck}=${rec.device}; Path=${base}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax` } });
    }
    if (!m[2]) return Response.redirect(url.origin + base, 302);
    if (!rec.device) {
      const nav = rec.platform === 'iphone' ? 'Safari' : 'Chrome';
      return page('Activar prueba', `<h1>Tu prueba privada</h1>
<p>Enlace para <b>${plat}</b>, válido hasta el <b>${fmt(rec.exp)}</b>.</p>
<p class="n">Al activarlo quedará ligado a <b>este navegador de este móvil</b> y no funcionará en ningún otro. Ábrelo en <b>${nav}</b> (no dentro de WhatsApp o Instagram) antes de pulsar.</p>
<form method="post" action="${base}activar"><input type="hidden" name="touch" id="t" value="0"><button>Activar y jugar</button></form>
<script>document.getElementById('t').value=navigator.maxTouchPoints>1?'1':'0'</script>`);
    }
    if (cookie(req, ck) !== rec.device) {
      // enlace alargado: si el permiso guardado en el móvil caducó con la fecha antigua, el mismo móvil lo recupera una sola vez
      if (!(rec.old && now > rec.old && rec.ua && ua.slice(0, 160) === rec.ua)) return msg('Enlace ya en uso', 'Este enlace ya se activó en otro dispositivo y no se puede compartir. Pide tu propio enlace.', 403);
      delete rec.old; await env.ENLACES.put(key, JSON.stringify(rec), { expiration: Math.floor(rec.exp / 1000) + 86400 });
    }
    // el permiso se renueva en cada visita, así sigue valiendo si se alarga el enlace
    return new Response(GAME.replace('</body>', ROTATE + '</body>'), { headers: { ...H, 'cache-control': 'private, no-cache', 'set-cookie': `${ck}=${rec.device}; Path=${base}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax` } });
  },
};
