// Servidor de duelos de Saltarines Kart (Cloudflare Workers + Durable Objects).
// Cada sala tiene un código y admite 2 jugadores. Solo reenvía el estado de uno al otro:
// no guarda nombres, partidas ni ningún otro dato.
import { DurableObject } from "cloudflare:workers";

const CODE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}$/; // sin I, O, 0 ni 1, que se confunden
const ID = /^[a-z0-9]{12,24}$/;
const MAX_BYTES = 4096, MAX_PER_SECOND = 45, MAX_PLAYERS = 2;

export default {
  async fetch(request, env) {
    const url = new URL(request.url), code = url.pathname.match(/^\/sala\/([^/]+)$/)?.[1];
    if (!code) return new Response("Servidor de Saltarines Kart en marcha");
    if (!CODE.test(code) || !ID.test(url.searchParams.get("id") || "")) return new Response("Sala no válida", { status: 400 });
    if (request.headers.get("Upgrade") !== "websocket") return new Response("Se esperaba un WebSocket", { status: 426 });
    return env.SALAS.getByName(code).fetch(request);
  }
};

export class Sala extends DurableObject {
  rate = new Map();

  players() { return this.ctx.getWebSockets().filter(w => w.readyState === 1 && !w.deserializeAttachment()?.old); }
  tell(message, except) { for (const w of this.players()) if (w !== except) try { w.send(message); } catch {} }

  async fetch(request) {
    const q = new URL(request.url).searchParams, id = q.get("id"), mode = q.get("m");
    const [client, server] = Object.values(new WebSocketPair());
    const mine = this.players().filter(w => w.deserializeAttachment()?.id === id), others = this.players().length - mine.length;
    let refuse = 0;
    if (others >= MAX_PLAYERS) refuse = 4009;             // sala llena
    else if (mode === "new" && others) refuse = 4010;     // ese código ya se usa: el juego prueba otro
    else if (mode === "join" && !others) refuse = 4004;   // no existe
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id, old: !!refuse });
    server.send(JSON.stringify({ s: refuse || 1 })); // respuesta inmediata: el cierre puede tardar unos segundos en llegar
    if (refuse) server.close(refuse, "no");
    else for (const w of mine) { w.serializeAttachment({ id, old: true }); w.close(4001, "reconectado"); } // misma persona que vuelve
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, message) {
    const me = ws.deserializeAttachment(); if (!me || me.old) return;
    if (typeof message !== "string" || message.length > MAX_BYTES) return ws.close(1009, "demasiado grande");
    const now = Date.now(); let r = this.rate.get(me.id); if (!r || now - r.t > 1000) this.rate.set(me.id, r = { t: now, n: 0 });
    if (++r.n > MAX_PER_SECOND) return; // de más: se ignora
    let p; try { p = JSON.parse(message); } catch { return; }
    if (!p || typeof p !== "object" || Array.isArray(p)) return;
    this.tell(JSON.stringify({ i: me.id, p }), ws);
  }

  gone(ws) { const me = ws.deserializeAttachment(); if (!me || me.old) return; ws.serializeAttachment({ ...me, old: true }); this.rate.delete(me.id); this.tell(JSON.stringify({ i: me.id, x: 1 }), ws); }
  webSocketClose(ws, code) { this.gone(ws); try { ws.close(code >= 1000 && ![1004, 1005, 1006, 1015].includes(code) ? code : 1000); } catch {} }
  webSocketError(ws) { this.gone(ws); }
}
