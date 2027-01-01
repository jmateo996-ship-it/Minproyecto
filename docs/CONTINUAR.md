# Eco de Sal — resumen para continuar en otro chat

Pega este archivo (o su enlace en GitHub) al empezar un chat nuevo. Repositorio `jmateo996-ship-it/Minproyecto`, rama `claude/exciting-hopper-c97if7`.

## Qué es
Metroidvania 2D original para Google Play (y web). Iru, aprendiz de campanera **ciega que ve por eco**, vive en Velasal, una ciudad sobre el lomo del coloso Kayra. La Gran Campana no guía a Kayra: lo **arrastra** encadenado. La antagonista es la Archicampanera Oyamá. Kayra quiere detenerse y **poner su huevo** (sala E8, «Útero de Kayra»). Jefe final: LA CAMPANA ROTA (K2). Dos finales: el verdadero pide 16 o más Ecos Perdidos.

- 50 salas, 7 biomas, 6 minijefes + 6 jefes, 20 Ecos Perdidos, 5 corazones, 2 cuencos, **3 Eslabones de Alcance** (V4, C2, J1).
- Progresión: dash@V6 (Badajo) → cuenco@C4 (Grillo) → doble salto@C7 (Pastor) → corazón@J4 (Hermanas) → golpe de campana@J7 (Reina) → gancho@S7 (Pata Ciega) → eco profundo@E7 (El Coro) → llave@T7 (Oyamá) → final K2.
- Versión en esta rama: **1.4.1** (versionCode 21): portada y menú nuevos (`23_portada.js`; al publicar novedades, cambia `NEWS` y `newsMenu`), sobre la 1.3.0 de combate y desafíos. En Play Console hay un borrador de prueba cerrada con la 1.2.0 (código 15). applicationId `com.ecodesal.juego`.

## Arquitectura
- Juego en **JavaScript sin dependencias** (canvas 2D, arte vectorial procedural), módulos en `game/src/` con espacio global `G`:
  `00_core` (entrada, audio, utilidades) · `01_world_data` (salas, conexiones, habilidades) · `02_story` (diálogos, prólogo, títulos de jefes) · `03_world` (generación de salas) · `04_i18n` (idiomas) · `05_lang` (traducciones) · `10_render` · `12_player` · `13_enemies` · `14_bosses` · `15_ui` (táctil, menús, HUD, mapa) · `16_guide` (guía ilustrada de controles) · `20_game` (bucle, estados, guardado) · `21_auto` (modo prueba que juega solo, retroceso, lista de escenarios).
- `node scripts/build.mjs` → `game/dist/index.html` (un único HTML de ~250 KB) y lo copia a `android/app/src/main/assets/index.html`.
- **Android**: shell Kotlin con WebView + WebViewAssetLoader (`android/`). AGP 8.13, Gradle 8.14, Kotlin 2.2, SDK 36, mín. 26. Firma «upload» leída de `android/keystore.properties`.
  `cd android && ./gradlew bundleRelease assembleRelease` → AAB y APK en `app/build/outputs/`. Al publicar una versión nueva, sube versionCode/versionName en `android/app/build.gradle.kts`.
- `demo/index.html`: copia de dist para la demo web (sin `viewport-fit=cover`, título «— demo»).

## Combate y desafíos (1.3.0)
- **Escudo**: mantener PARAR cubre de frente y gasta aguante (`stam`); lo imparable y las zonas rojas lo atraviesan. Parada perfecta = onda que aturde + siguiente golpe ×3.
- **Núcleos sonoros** (antes «badajos»; `G.CLAPPERS` en `02_story`): Rayo (V6), Titán (C4), Onda (J4); se cambian en las campanas. `save.clap`.
- **Élites y desafíos**: `22_retos.js`. Un élite como mucho por sala (30 %, tras el primer guardián). Oleadas por zona y jefes a contrarreloj desde la campana; récords en `save.best`; todas las oleadas = +1 vida (`flags.retos`). La sala de oleadas no está en el mapa y `game.trial` indica desafío en marcha.

## Idiomas
Español (original), inglés, chino tradicional y japonés; se elige solo según el móvil (otros idiomas → inglés) y se cambia en Opciones › Idioma. El código sigue en español: `G.T` traduce al pintar. Un texto nuevo necesita su línea en `05_lang.js`; `tests/idiomas.mjs` avisa si falta o no cabe. Ficha de Play traducida: `docs/FICHA_IDIOMAS.md`. No hay voces grabadas. Las traducciones no las ha revisado un hablante nativo.

## Compra del juego completo
Sin botón en los menús (petición del usuario): la oferta sale solo tras vencer al Pastor y en las puertas de pago.
Gratis hasta el Pastor de Polvo (C7); un pago (`juego_completo`, 2,99 €) desbloquea el resto. Juego: `game/src/18_store.js` (solo limita si existe el puente de Android; la web va entera). Android: `Store.kt`, Play Billing 9.2.1. La compra real solo se prueba instalando desde Google Play (prueba interna + probadores de licencias).

### Código de revisor
Google Play exige poder probar la parte de pago sin comprar. En la app, **Opciones › Tengo un código** (solo sale si el juego está bloqueado) desbloquea todo. En el repositorio, que es público, solo va la huella SHA-256 (`CODE` en `18_store.js`); el código lo tiene el dueño y está en la declaración «Datos de inicio de sesión» de Play Console. **No escribirlo aquí.** Para anularlo: cambiar la huella y publicar versión nueva.

## ⚠️ Claves de firma (NO están en git)
**Claves nuevas desde el 22/12/2026** (sustituyen a las anteriores en Eco de Sal). Huella SHA-1 del certificado de subida: `BF:5D:B9:13:CB:89:A5:A4:7E:95:CA:8B:8D:21:B1:16:07:FA:0F:3C`. Comprobar que el AAB lleva esta huella antes de subirlo.

`android/upload-keystore.jks` y `android/keystore.properties` están en `.gitignore`. **Guarda las copias que te envié**: sin ese keystore no podrás actualizar la app en Google Play. En un chat nuevo, súbelos de nuevo a `android/` antes de compilar el AAB.

## Pruebas
```bash
node tests/world.test.js        # mundo y progresión
node tests/bot.mjs              # recorridos con física
node tests/vertical.mjs         # 56 salidas verticales
node tests/smoke.mjs            # todas las salas y jefes sin errores
node tests/touch.mjs            # controles táctiles y mapa
node tests/autoplay.mjs         # el piloto automático (solo en tests/build/prueba.html, no en el juego publicado) termina el juego solo (~31 min simulados, final verdadero, 12/12 jefes)
node tests/prueba_controles.mjs # retroceder / lista / JUGAR-AUTO
node tests/doble_salto.mjs      # doble salto con gestos del pulgar y salida V3→V5
node tests/alcance.mjs          # eslabones de alcance
node tests/rejas.mjs            # las rejas de los 12 jefes siempre se abren
node tests/salidas.mjs          # ninguna sala sin salida, con cada habilidad
node tests/compra.mjs           # juego completo: compra, cancelación, pendiente, restaurar, reembolso (tienda simulada)
node tests/codigo.mjs           # código de revisor: ventana, errores, se recuerda y se puede anular
node tests/idiomas.mjs          # traducciones completas, que caben, y selector
node tests/enemigos.mjs         # todos los enemigos de todas las salas: ninguno parado, atrapado ni dentro de la roca
node tests/menus.mjs            # todas las ventanas: ✕, deslizar listas, sin ecos y con ecos
node tests/inicio.mjs           # todo el menú de inicio, con y sin partida, directo y en marco aislado
node tests/mapa.mjs             # mapa: se cierra solo con ✕, ampliar y arrastrar
node tests/tienda.mjs           # explicación de cada mejora
node tests/pozo.mjs             # el Pozo de Ecos enseña a usar el eco
node tests/combate.mjs          # escudo, contragolpe, badajos, élites y los 19 desafíos
node tests/azar.mjs 40 [semilla] # jugador aleatorio por las 50 salas: errores, atascos, capa estirada
node tests/toques.mjs           # toques al azar por todos los menús, web y con compra
node tests/guia.mjs             # guía ilustrada y aviso del eco
node tests/panel.mjs            # panel de entregas de invitaciones
node deploy/pruebas/worker.test.mjs  # servidor de enlaces privados
```
Playwright usa el Chromium preinstalado: `createRequire(import.meta.url)('playwright')`.

## Lo que ya existe fuera del código
- **Demo web (artifact de Claude)**: https://claude.ai/artifact/9DcQeQQMFpJafdJZ8LQZtD (privado, slug `428bdaf3-1d9a-442f-8aab-b6e74a924fc2`).
- **Enlaces de prueba privados** (Cloudflare Worker `ecodesal-pruebas` en la cuenta de Cloudflare del usuario, KV `ecodesal-enlaces`): web del juego final; cada enlace es Android o iPhone (tabletas incluidas), se liga al primer dispositivo que pulsa «Activar y jugar» y caduca. Hay 20 creados (5 Android, 15 iPhone) que caducan el **30/12/2026** (15:12 y 16:41, hora de España). Los enlaces no están en git. Además hay un panel privado de entregas con 20 Android + 20 iPhone (`/panel/<código>/`: a quién se dio cada uno y si se activó); su dirección no está en git. Ver `deploy/pruebas/README.md` para desplegar y crear más.
- **Reel de Instagram** (40 s, 1080×1920): se genera con `marketing/reel/` (README dentro). Texto de publicación en `marketing/reel/caption.txt`.
- **Ficha de Google Play**: icono, gráfico destacado y capturas en `store/`; guía en `docs/PUBLICAR.md`; política de privacidad en `docs/privacidad.md`.

## Ideas pendientes
- Publicar en Google Play (prueba interna → cerrada → producción) siguiendo `docs/PUBLICAR.md`.
- Versión iOS nativa (hoy solo web vía enlaces).

## Preferencias de trabajo
Español. Arquitecto senior de juegos móviles: plan por módulos, un cambio por iteración, probar antes de seguir, refactorizar; cuidar rendimiento, batería y táctil; generar AAB. No pedir permiso para pasos obvios; avisar solo ante decisiones irreversibles.

## Segundo juego: MALA TINTA (+18), en `malatinta/`
- Proyecto aparte. Reutiliza el motor de Eco de Sal y tiene su propio `android/` (`com.malatinta.juego`, v1.0.0, código 1), firmado con la misma clave de subida (las copias locales del keystore están en gitignore).
- Toda la información está en `malatinta/README.md`.
- Demo (artifact): https://claude.ai/artifact/8HSMJBbEzMTZLuKozoJkvB (slug 3afb7e4e-fb69-4a0b-af92-f43d276a35c0).
- Pruebas OK: smoke, alcance, touch, bot, vertical 56/0, controles. Autoplay: final verdadero, 12/12 jefes, ~31,7 min simulados.

### Mala Tinta v1.1.0
Mapa, generador de niveles y salto de pared propios (ver malatinta/README.md). El modo prueba termina el juego con el final verdadero en unos 37 min simulados. AAB versionCode 2.

### Mala Tinta en Cloudflare
Worker `malatinta-pruebas` + KV `malatinta-enlaces` (https://malatinta-pruebas.exodo2942.workers.dev), con el mismo sistema de enlaces privados, panel y /privacidad que Eco de Sal. Código en `malatinta/deploy/pruebas/`. Desde `malatinta/`: `node scripts/build.mjs && python3 deploy/pruebas/deploy.py`. Enlaces: `ENLACES_OUT=~/enlaces.txt python3 deploy/pruebas/deploy.py enlaces android 5 10`. Regla permanente en `CLAUDE.md`: todos los juegos van en Cloudflare.
