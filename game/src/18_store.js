// ECO DE SAL — juego completo: gratis hasta vencer al Pastor de Polvo; un solo pago desbloquea el resto.
// Solo actúa en la app de Google Play (el puente AndroidBridge ofrece la compra). En la web el juego va entero.
(function () {
'use strict';
const G = globalThis.G;
const S = G.Store = {
  owned: false, price: '', ready: false, pending: false, note: '',
  get active() { const b = globalThis.AndroidBridge; return !!(b && b.storeBuy); },
  get limited() { return this.active && !this.owned; },
  // parte gratuita = todo lo alcanzable solo con el Paso de Viento (lo que hay antes de usar el doble salto)
  free() {
    if (this._free) return this._free;
    const F = new Set(['V1']); let more = true;
    while (more) { more = false; for (const l of G.world.links) if ((!l.gate || l.gate === 'dash') && F.has(l.a) !== F.has(l.b)) { F.add(l.a); F.add(l.b); more = true; } }
    return this._free = F;
  },
  locked(id) { return this.limited && !this.free().has(id); },
  init() { if (this.active) try { this.apply(JSON.parse(AndroidBridge.storeState())); } catch (e) { } },
  apply(s) { this.owned = !!s.owned; this.price = String(s.price || ''); this.ready = !!s.ready; this.pending = !!s.pending; },
  // llamado desde Android cuando cambia algo. event: bought | restored | none | cancel | error | pending
  onState(s) {
    const was = this.owned; this.apply(s); const g = G.game, open = g.menu && g.menu.store;
    this.note = { none: 'No hay ninguna compra en esta cuenta de Google.', cancel: '', error: 'No se ha podido conectar con Google Play. Inténtalo más tarde.', pending: 'Pago pendiente: se desbloqueará cuando Google lo confirme.' }[s.event] || '';
    if (this.owned && !was && (s.event || open)) { if (open) g.menu.opts.back(); G.Audio.sfx('ability'); g.showToast('¡Juego completo desbloqueado!', 'Gracias por apoyar Eco de Sal. Todo Kayra te espera.', 5); }
    else if (g.state === 'title' && was !== this.owned) g.toTitle();
  },
  buy() { this.note = 'Abriendo Google Play…'; try { AndroidBridge.storeBuy(); } catch (e) { this.note = 'No se ha podido abrir Google Play.'; } },
  restore() { this.note = 'Buscando tu compra…'; try { AndroidBridge.storeRestore(); } catch (e) { this.note = 'No se ha podido abrir Google Play.'; } },
  menu(back, end) {
    const g = G.game, items = [
      { label: 'Desbloquear juego completo', right: () => this.pending ? 'pendiente' : this.price, sub: '5 regiones más, 9 jefes y los dos finales. Un solo pago, sin anuncios.', action: () => this.buy() },
      { label: 'Ya lo compré', right: '', sub: 'Recupera tu compra si has cambiado de móvil o reinstalado el juego.', action: () => this.restore() },
      { label: 'Ahora no', right: '', sub: 'Puedes seguir explorando la parte gratuita. Tu partida se conserva.', action: () => back() }
    ];
    g.menu = new G.Menu(end ? 'El camino continúa' : 'Juego completo', items, { back, w: 456, ih: 50, footer: () => this.note || (end ? 'Has completado la parte gratuita de Eco de Sal' : 'El pago lo gestiona Google Play') });
    g.menu.store = true; g.state = 'menu';
  }
};
})();
