# Subir Éxodo 2942 a Google Play · guía paso a paso

Todo lo necesario está en la carpeta `store/google-play/`:

- el paquete firmado `exodo2942-1.0.aab`;
- las capturas en español y en inglés (móvil y tableta);
- la imagen destacada y el icono;
- los vídeos;
- los textos de la ficha (`ficha_es.txt`, `ficha_en.txt`).

La clave de firma está en la carpeta `firma/`, que no se sube a GitHub. Guárdala en un sitio seguro.

## 0. Antes de empezar

1. **Cuenta de desarrollador:** se crea en https://play.google.com/console y cuesta 25 $ (pago único).
2. **Si la cuenta es personal (no de empresa) y es nueva**, Google obliga a hacer primero una **prueba cerrada**:
   - con **al menos 12 personas**;
   - durante **14 días seguidos**;
   - solo después deja publicar en producción.

   Los pasos 3–5 de esta guía son justo esa prueba. Las cuentas de empresa se la saltan.

## 1. Crear la app

En la Play Console: **Crear aplicación**.

| Campo | Valor |
|---|---|
| Nombre de la aplicación | `Éxodo 2942: Shoot'em up` |
| Idioma predeterminado | Español (España) – es-ES |
| ¿Aplicación o juego? | Juego |
| ¿Gratis o de pago? | **Gratis**. El juego completo se vende dentro de la app. Ojo: una app gratis ya no puede pasar a ser de pago. |
| Declaraciones | Marca las dos casillas (políticas y leyes de exportación de EE. UU.) |

## 2. Contenido de la aplicación

Menú **Política → Contenido de la aplicación**:

| Sección | Respuesta |
|---|---|
| Política de privacidad | `https://exodo-pruebas.exodo2942.workers.dev/privacidad` |
| Anuncios | **No**, la app no contiene anuncios |
| Acceso a la aplicación | **Todas las funciones están disponibles sin acceso especial** |
| Clasificación de contenido | Cuestionario IARC (ver la tabla de abajo) |
| Público objetivo | **13–15, 16–17 y 18 o más**. No marques menores de 13: activaría la política de Familias, con requisitos extra. |
| ¿Atrae a niños sin querer? | No |
| Seguridad de los datos | **No se recopilan datos** y **no se comparten datos**. Los pagos los gestiona Google Play y no cuentan. |
| ID de publicidad | **No** usa el ID de publicidad |
| Apps gubernamentales / financieras / salud | No |

**Cuestionario IARC.** Categoría: *Juego*. Respuestas:

| Pregunta | Respuesta |
|---|---|
| Violencia | Sí, **violencia fantástica** contra naves y robots, sin sangre ni personas heridas |
| Miedo, sexo, lenguaje, drogas | No |
| Juego de azar | No |
| Compras dentro de la app | Sí (compra única de 4,99 €) |
| Interacción entre usuarios / compartir ubicación | No |

El resultado esperado es **PEGI 7**, o similar.

## 3. Subir la versión de prueba cerrada

1. Ve a **Probar y publicar → Pruebas → Prueba cerrada → Crear canal** (o usa «Alpha»).
2. Entra en **Testers**:
   - crea una lista de correo con al menos 12 personas (cuentas de Google);
   - guarda el enlace de invitación que genera Play.
3. Entra en **Crear versión** y sube `store/google-play/exodo2942-1.0.aab`.
   - Cuando lo pida, acepta **la firma de apps de Google Play**. Google guarda la clave final; la nuestra solo sirve para subir.
4. Pega las notas de la versión:

```
<es-ES>
Primera versión de Éxodo 2942: 15 misiones, jefes, estancias de personajes y dos finales. ¡Gracias por probarlo!
</es-ES>
<en-US>
First release of Exodus 2942: 15 missions, bosses, character rooms and two endings. Thanks for testing!
</en-US>
```

5. Pulsa **Revisar versión → Iniciar lanzamiento**.
6. Manda a los testers el enlace de invitación:
   - cada uno lo acepta y descarga el juego desde Play;
   - **deben seguir apuntados los 14 días**.

## 4. Crear la compra «Juego completo»

Solo aparece **después** de subir el primer AAB, porque el juego ya incluye la librería de pagos de Google.

1. Ve a **Monetizar → Productos → Productos únicos** (en algunas cuentas, «Productos de compra única») → **Crear producto**.
2. Rellena:
   - ID del producto: `exodo2942.full`. Tiene que ser exactamente este; el juego lo busca así.
   - Nombre: `Juego completo` · en inglés: `Full game`.
   - Descripción: `Desbloquea las misiones 6 a 15, los jefes y el final.` · `Unlocks missions 6 to 15, the bosses and the ending.`
   - Precio: **4,99 €**. Play calcula el de los demás países.
3. Pulsa **Activar**.
4. Para que los testers no paguen de verdad, añádelos en **Configuración → Prueba de licencias**. Podrán comprar con una tarjeta de prueba.

## 5. Ficha de Play Store

Ve a **Crecer → Presencia en Play Store → Ficha principal**. Añade también la traducción **Inglés (Estados Unidos) – en-US** con «Gestionar traducciones».

| Campo | Archivo o texto |
|---|---|
| Nombre (máx. 30) | `Éxodo 2942: Shoot'em up` / `Exodus 2942: Shoot 'em up` |
| Descripción breve (máx. 80) | Está en `ficha_es.txt` / `ficha_en.txt` |
| Descripción completa (máx. 4000) | Está en `ficha_es.txt` / `ficha_en.txt` |
| Icono 512 × 512 | `store/google-play/icono_512.png` |
| Gráfico de funciones 1024 × 500 | `store/google-play/<es\|en>/imagen_destacada_1024x500.png` |
| Capturas de teléfono (2–8) | `store/google-play/<es\|en>/01_…06_*.png` (1080 × 1920) |
| Capturas de tablet de 7" y 10" | `store/google-play/<es\|en>/tablet/*.png` (sirven las mismas para las dos) |
| Vídeo | Sube `store/video/trailer_<es\|en>_1080x1920.mp4` a YouTube (público o no listado) y pega el enlace |
| Categoría | Juegos › **Arcade** |
| Etiquetas | Arcade, Disparos, Ciencia ficción, Un jugador, Sin conexión |
| Correo de contacto | El tuyo. Es obligatorio y se ve en la ficha. |

**Mini vídeos de 15 s** (`store/video/clip_*`). No se suben a la ficha de Play; son para redes (Instagram, TikTok, YouTube Shorts) y para anunciar la prueba:

- `clip_barrera`: la barrera y la fase.
- `clip_oleadas`: la Forja con el láser de Lía.
- `clip_ordo`: el jefe final.

## 6. Pasar a producción

1. Cuando la prueba cerrada cumpla **14 días con 12 testers**, ve a **Panel → Solicitar acceso a producción**.
   - Google hace unas preguntas sobre la prueba: cuántos testers hubo, qué opinaron y qué cambiaste.
2. Cuando lo aprueben, ve a **Producción → Crear versión**:
   - usa el **mismo AAB** («Añadir desde biblioteca»);
   - elige los países;
   - inicia el lanzamiento.
3. La primera revisión de Google suele tardar entre unos días y una semana.

## Para futuras versiones

1. Cambia el juego en `www/`.
2. En `android/app/build.gradle`, sube `versionCode` (2, 3, …) y `versionName` (1.1, …).
3. Compila con:
   ```bash
   npx cap sync android && cd android && ./gradlew bundleRelease
   ```
   El AAB sale en `android/app/build/outputs/bundle/release/app-release.aab`.
4. Se firma solo con `firma/keystore.properties`.
5. **No pierdas la carpeta `firma/`.** Si se pierde, Google puede cambiar la clave de subida, pero tarda unos días.

## Compilar en GitHub (sin Android Studio)

El repositorio incluye `.github/workflows/android-aab.yml`, que compila y firma el AAB en GitHub.

1. Una sola vez, guarda la clave en **Settings → Secrets and variables → Actions → New repository secret**:
   - `ANDROID_KEYSTORE_BASE64`: el archivo de `firma/` en base64. En Windows (PowerShell):
     `[Convert]::ToBase64String([IO.File]::ReadAllBytes("ruta\al\archivo.jks")) | Set-Clipboard`
   - `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`: los valores de `firma/keystore.properties`.
2. Pestaña **Actions → Compilar AAB para Google Play → Run workflow** (elige esta rama).
3. Al terminar, descarga el artefacto `aab` y súbelo a Play.

## Idiomas

El juego está en español, inglés, chino tradicional (`www/js/lang_zh.js`) y japonés (`www/js/lang_ja.js`).
Los textos nuevos se añaden en español en el código y se traducen en los cuatro diccionarios.
