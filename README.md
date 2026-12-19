# Eco de Sal

Metroidvania de acción 2D para Android (Google Play). Historia, personajes, arte y música 100 % originales, generados por código: sin assets externos.

> *Durante mil años, la ciudad de Velasal ha vivido sobre el caparazón de Kayra, un coloso que camina sin descanso por un desierto de sal. Iru, una campanera ciega que "ve" con el eco, descubre que la Gran Campana que guía al coloso no es un faro: es una cadena.*

## Contenido
- **50 salas** en 7 biomas interconectados (Velasal, Costillas Hundidas, Jardines de Liquen, Salar de la Tormenta, Entrañas Cantoras, Torre del Silencio, Corazón de Kayra).
- **6 mini-jefes y 6 jefes**; el final tiene 3 fases.
- **6 habilidades de progresión**: Paso de Viento (dash), Salto Resonante, Golpe de Campana, Hilo de Eco (gancho), Eco Profundo y la Llave del Latido.
- **3 Eslabones de Alcance** escondidos (Mercado Silencioso, Galería de Costillas, Terrazas de Liquen): cada uno alarga el bastón-campana y el golpe llega más lejos (✦ en el mapa).
- Combate con combo de 3 golpes, ataques arriba/abajo (pogo), **parada perfecta** que refleja proyectiles, curación y Canto (ataque en área con resonancia).
- **Eco**: revela plataformas silenciosas y enemigos invisibles. Es la mecánica central.
- 20 **Ecos Perdidos** (lore) y **dos finales**: el verdadero requiere 16 ecos o más.
- Mapa, viaje rápido entre campanas, tienda, mejoras de vida y resonancia, guardado automático.
- Duración estimada: 2–3 h la primera partida (4 h+ al 100 %).

## Estructura
```
game/src/          Motor y juego (JS modular, sin dependencias)
  00_core.js       Utilidades, input (teclado, mando, táctil), audio procedural, guardado
  01_world_data.js Salas, conexiones y biomas
  02_story.js      Diálogos, ecos, finales, tienda
  03_world.js      Generador determinista de salas y validador de progresión
  10_render.js     Tiles, parallax, partículas, decoración
  12_player.js     Física y jugadora
  13_enemies.js    9 tipos de enemigo, proyectiles, recogibles
  14_bosses.js     12 jefes con corrutinas
  15_ui.js         HUD, controles táctiles, menús, mapa
  21_auto.js       modo prueba: piloto automático que se pasa el juego solo
  20_game.js       Bucle, estados, salas, jefes, historia
android/           Contenedor nativo Kotlin (WebView offline, inmersivo, horizontal)
store/             Icono, gráfico destacado y capturas para Google Play
tests/             Validación del mundo, bots de física real, prueba de humo de jefes
```

## Desarrollo
```bash
node scripts/build.mjs          # genera game/dist/index.html y lo copia a android/app/src/main/assets
node tests/world.test.js        # mundo: solapes, adyacencias, progresión sin bloqueos, puertas alcanzables
node tests/bot.mjs              # recorridos con física real
node tests/vertical.mjs         # las 56 salidas verticales con física real
node tests/smoke.mjs            # todas las salas y los 12 jefes, sin errores de consola
node tests/touch.mjs            # controles táctiles (salto en el joystick, botones, botón contextual)
node tests/autoplay.mjs         # el modo prueba termina el juego solo sin tocar la partida guardada
node tests/prueba_controles.mjs # retroceder, lista de escenarios, JUGAR/AUTO
node tests/alcance.mjs          # los eslabones aparecen, se recogen y alargan el golpe
```
Para jugar en el ordenador, abre `game/index.html`. Controles: flechas/WASD, Espacio salta, X golpea, Q para, Shift dash, E eco (mantén para Canto), F curar, R gancho, M mapa, Esc pausa.

Controles táctiles (compactos; en Opciones → «Tamaño de controles» puedes elegir pequeño, mediano o grande): el joystick izquierdo mueve y, empujado hacia arriba, salta (para el doble salto, bájalo un poco y vuelve a subir). A la derecha, de izquierda a derecha en la fila inferior: CURAR, PARAR, ECO y GOLPE; encima, DASH y GANCHO. Junto a campanas y personajes aparece un botón para descansar, hablar o comerciar.

**Partida normal:** «Nueva partida» o «Continuar» en el título; se guarda sola en las campanas.

**Modo prueba:** en el título, «Modo prueba (juega solo)», o abre la página con `#prueba` al final del enlace. Un piloto automático juega la partida entera (12 jefes y final verdadero, unos 30 min de juego; ×2 o ×4 para ir más rápido) sin tocar tu partida guardada. Panel arriba a la derecha:
- **◀◀** retrocede: el primer toque repite la sala actual desde que entraste; tocar otra vez enseguida va a la sala anterior.
- **LISTA** muestra todos los escenarios recorridos (⚔ = jefe sin vencer) para repetir cualquiera.
- **JUGAR** te da el control desde ese punto, con tus controles normales; **AUTO** se lo devuelve al piloto.
- **SALIR** vuelve al título (también Esc o atrás de Android mientras juega solo).

## Generar el AAB para Google Play
Consulta [docs/PUBLICAR.md](docs/PUBLICAR.md).
