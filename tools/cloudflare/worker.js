/* Servidor de los enlaces de prueba de Éxodo 2942 (Cloudflare Worker + KV).
   Cada código (guardado solo como huella SHA-256) se une al primer móvil que lo abre y
   cuenta sus días de prueba con la hora del servidor.
   KV "c:<huella>" -> { platform, mode, trial, cap, device?, first? }
   POST /check { h, device, platform } -> { status: ok|invalid|wrong|taken|expired, mode, left, platform } */
import PAGE from './index.html';
import ICON from './apple-touch-icon.png';
import PRIV from './privacidad.html';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', ...CORS } });

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url);
    // El juego se sirve desde aquí mismo: https://exodo-pruebas.exodo2942.workers.dev/#CÓDIGO
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html'))
      return new Response(PAGE, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' } });
    if (req.method === 'GET' && url.pathname === '/apple-touch-icon.png')
      return new Response(ICON, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' } });
    // Política de privacidad para la ficha de Google Play
    if (req.method === 'GET' && ['/privacidad', '/privacy', '/privacidad.html'].includes(url.pathname))
      return new Response(PRIV, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
    if (url.pathname !== '/check' || req.method !== 'POST') return json({ status: 'not_found' }, 404);
    let b; try { b = await req.json(); } catch { return json({ status: 'bad_request' }, 400); }
    const h = String(b.h || ''), device = String(b.device || '').slice(0, 64), platform = String(b.platform || '');
    if (!/^[0-9a-f]{64}$/.test(h) || !device) return json({ status: 'bad_request' }, 400);
    const key = 'c:' + h, rec = await env.KV.get(key, 'json');
    if (!rec) return json({ status: 'invalid' });
    if (rec.platform && rec.platform !== platform) return json({ status: 'wrong', platform: rec.platform });
    const now = Date.now();
    if (!rec.device) { rec.device = device; rec.first = now; await env.KV.put(key, JSON.stringify(rec)); }
    else if (rec.device !== device) return json({ status: 'taken' });
    const cap = rec.cap ? Date.parse(rec.cap.slice(0, 4) + '-' + rec.cap.slice(4, 6) + '-' + rec.cap.slice(6, 8) + 'T23:59:59+01:00') : Infinity;
    const end = Math.min(rec.trial ? rec.first + rec.trial * 864e5 : Infinity, cap);
    if (now >= end) return json({ status: 'expired' });
    return json({ status: 'ok', mode: rec.mode || '', end: isFinite(end) ? end : null, left: isFinite(end) ? Math.ceil((end - now) / 864e5) : null });
  },
};
