// ECO DE SAL — juego completo: gratis hasta vencer al Pastor de Polvo; un solo pago desbloquea el resto.
// Solo actúa en la app de Google Play (el puente AndroidBridge ofrece la compra). En la web el juego va entero.
(function () {
'use strict';
const G = globalThis.G;
// Código de revisor (para que Google Play pueda probar todo el juego sin comprar). El repositorio es público:
// aquí solo va su huella SHA-256. Para anularlo, cambia la huella: los códigos ya usados dejan de valer.
const CODE = '8781f060550e035db2918342406d6299eeacfe7de3c6ad28fc0376ed688af520', KEY = 'ecodesal_codigo';
const S = G.Store = {
  owned: false, price: '', ready: false, pending: false, note: '', code: false,
  get active() { const b = globalThis.AndroidBridge; return !!(b && b.storeBuy); },
  get limited() { return this.active && !this.owned && !this.code; },
  // parte gratuita = todo lo alcanzable solo con el Paso de Viento (lo que hay antes de usar el doble salto)
  free() {
    if (this._free) return this._free;
    const F = new Set(['V1']); let more = true;
    while (more) { more = false; for (const l of G.world.links) if ((!l.gate || l.gate === 'dash') && F.has(l.a) !== F.has(l.b)) { F.add(l.a); F.add(l.b); more = true; } }
    return this._free = F;
  },
  locked(id) { return this.limited && !this.free().has(id); },
  init() { try { this.code = localStorage.getItem(KEY) === CODE; } catch (e) { } if (this.active) try { this.apply(JSON.parse(AndroidBridge.storeState())); } catch (e) { } },
  apply(s) { this.owned = !!s.owned; this.price = String(s.price || ''); this.ready = !!s.ready; this.pending = !!s.pending; },
  // llamado desde Android cuando cambia algo. event: bought | restored | none | cancel | error | pending
  onState(s) {
    const was = this.owned; this.apply(s); const g = G.game, open = g.menu && g.menu.store;
    this.note = { none: 'No hay ninguna compra en esta cuenta de Google.', cancel: '', error: 'No se ha podido conectar con Google Play. Inténtalo más tarde.', pending: 'Pago pendiente: se desbloqueará cuando Google lo confirme.' }[s.event] || '';
    if (this.owned && !was && (s.event || open)) { if (open) g.menu.opts.back(); G.Audio.sfx('ability'); g.showToast('¡Juego completo desbloqueado!', 'Gracias por apoyar Eco de Sal. Todo Kayra te espera.', 5); }
    else if (g.state === 'title' && was !== this.owned) g.toTitle();
  },
  buy() { this.note = 'Abriendo Google Play…'; try { AndroidBridge.storeBuy(); } catch (e) { this.note = 'No se ha podido abrir Google Play.'; } },
  async redeem(text) {
    const clean = String(text).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 64);
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clean));
    if ([...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('') !== CODE) return false;
    this.code = true; try { localStorage.setItem(KEY, CODE); } catch (e) { } return true;
  },
  // ventana HTML (el lienzo no puede abrir el teclado del móvil); arriba, para que el teclado no la tape
  askCode(done) {
    if (this.box) return;
    const el = (tag, css, text) => { const e = document.createElement(tag); e.style.cssText = css; if (text) e.textContent = G.T(text); return e; };
    const btn = 'min-height:44px;padding:0 18px;border-radius:8px;border:1px solid #ffd36b;font:600 15px sans-serif;';
    const box = this.box = el('form', 'position:fixed;inset:0;z-index:9;display:flex;justify-content:center;align-items:flex-start;padding:16px;background:rgba(0,0,0,.72)');
    const card = el('div', 'width:min(420px,100%);box-sizing:border-box;padding:16px;border-radius:12px;border:1px solid #ffd36b;background:#17101c;color:#fff;font:15px sans-serif');
    const input = el('input', 'width:100%;box-sizing:border-box;margin:10px 0 6px;padding:11px;border-radius:8px;border:1px solid #8a7d95;background:#000;color:#fff;font:18px monospace;text-transform:uppercase;user-select:text;-webkit-user-select:text;touch-action:auto');
    const msg = el('div', 'min-height:20px;color:#ff9a8a'), row = el('div', 'display:flex;gap:10px;justify-content:flex-end;margin-top:8px');
    const no = el('button', btn + 'background:transparent;color:#fff', 'Cancelar'), ok = el('button', btn + 'background:#ffd36b;color:#17101c', 'Aceptar');
    Object.assign(input, { type: 'text', maxLength: 40, autocomplete: 'off', spellcheck: false }); input.setAttribute('autocapitalize', 'characters'); no.type = 'button'; ok.type = 'submit';
    const label = el('label', 'display:block', 'Escribe tu código'); label.append(input); row.append(no, ok); card.append(label, msg, row); box.append(card);
    for (const ev of ['keydown', 'keyup']) box.addEventListener(ev, e => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Escape') this.closeCode(); });
    no.addEventListener('click', () => this.closeCode());
    box.addEventListener('submit', async e => {
      e.preventDefault(); let valid = false; try { valid = await this.redeem(input.value); } catch (err) { }
      if (this.box !== box) return;
      if (!valid) { msg.textContent = G.T('Ese código no es válido.'); return; }
      this.closeCode(); G.Audio.sfx('ability'); done();
    });
    document.body.append(box); input.focus();
  },
  closeCode() { if (!this.box) return false; this.box.remove(); this.box = null; G.Input.keys = {}; return true; },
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
