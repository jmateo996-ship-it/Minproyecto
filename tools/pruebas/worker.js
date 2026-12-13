// Enlaces de prueba privados: cada enlace caduca y queda ligado al primer dispositivo que lo abre.
// FILES lo inserta build.mjs: { ruta: [tipo, base64] }.
const FILES = __FILES__;

const page = (title, msg, status) => new Response(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${title}</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;
background:#120d2b;color:#f4eedd;font-family:Georgia,serif;text-align:center;padding:2rem;box-sizing:border-box}
h1{font-weight:normal;font-size:1.6rem}p{color:#b9b0d6;line-height:1.5}</style></head>
<body><div><div style="font-size:3rem">🗺️</div><h1>${title}</h1><p>${msg}</p></div></body></html>`,
{ status, headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex', 'cache-control': 'no-store' } });

function cookies(req) {
  const out = {};
  for (const part of (req.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

function decode(b64) {
  const bin = atob(b64);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const m = url.pathname.match(/^\/j\/([A-Za-z0-9_-]{16,64})(\/.*)?$/);
    if (!m) return page('El Cartógrafo de los Sueños', 'Esta prueba solo se abre con un enlace de invitación.', 404);
    const token = m[1];
    const rest = m[2];
    const raw = await env.ENLACES.get('tok:' + token);
    if (!raw) return page('Enlace no válido', 'Este enlace no existe o ya ha caducado.', 410);
    const rec = JSON.parse(raw);
    const now = Date.now();
    if (now > rec.exp) return page('Enlace caducado', 'Los 5 días de prueba de este enlace han terminado.', 410);
    const ck = 'cds_' + token.slice(0, 8);
    const dev = cookies(req)[ck];
    const maxAge = Math.floor((rec.exp - now) / 1000);
    const base = `/j/${token}/`;

    if (!rec.device) {
      // Primer uso: el enlace queda ligado a este dispositivo
      const id = crypto.randomUUID();
      rec.device = id; rec.claimed = now; rec.ua = (req.headers.get('user-agent') || '').slice(0, 200);
      await env.ENLACES.put('tok:' + token, JSON.stringify(rec), { expiration: Math.floor(rec.exp / 1000) + 86400 });
      return new Response(null, {
        status: 302,
        headers: {
          location: base,
          'set-cookie': `${ck}=${id}; Path=${base}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`,
          'cache-control': 'no-store',
        },
      });
    }
    if (dev !== rec.device) {
      return page('Enlace ya en uso', 'Este enlace de prueba ya se abrió en otro dispositivo y no se puede compartir. Pide un enlace propio.', 403);
    }
    if (!rest) return Response.redirect(url.origin + base, 302);
    let path = rest.slice(1) || 'index.html';
    const f = FILES[path];
    if (!f) return page('No encontrado', 'Esa página no existe.', 404);
    return new Response(decode(f[1]), {
      headers: {
        'content-type': f[0],
        'cache-control': 'private, no-cache',
        'x-robots-tag': 'noindex',
        'referrer-policy': 'no-referrer',
      },
    });
  },
};
