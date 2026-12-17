/* Configuración de la versión.
   demo: true  -> versión de tienda: el Acto I es gratis y el resto se
                  desbloquea con una compra única (productId).
   demo: false -> juego completo sin compras (pruebas, versión de pago). */
window.GAME_CONFIG = {
  demo: true,      // versión de tienda (las páginas de prueba lo fuerzan a false al compilarse)
  productId: 'exodo2942.full',
  priceFallback: '2,99 €',
  soloCampana: true, // true -> solo el modo historia, misión a misión (sin MISIONES, JEFES 1 VS 1 ni MODOS EXTRA)
  art: false,      // true cuando existan los retratos y fondos encargados en www/assets (ver ASSETS.md)
};
