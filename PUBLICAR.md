# Cómo publicar Protocolo Ceniza en Google Play

El repositorio ya incluye el proyecto Android (carpeta `android/`, hecho con Capacitor 7), el icono, la pantalla de carga, las capturas, los textos de la ficha y la política de privacidad. El juego funciona sin conexión: la librería 3D y las fuentes van dentro de la app.

## 1. Preparar el equipo (una sola vez)
1. Instala [Node.js](https://nodejs.org) 20 o superior.
2. Instala [Android Studio](https://developer.android.com/studio). Al abrirlo por primera vez, deja que descargue el SDK de Android.
3. En la carpeta del proyecto ejecuta:
   ```sh
   npm install
   npm run android        # compila el juego en app/www y lo copia al proyecto Android
   npm run abrir-android  # abre el proyecto en Android Studio
   ```

## 2. Antes de la primera subida
- **Identificador de la app:** ahora es `com.protocoloceniza.juego` (en `capacitor.config.json` y `android/app/build.gradle`). Si quieres otro, cámbialo antes de subirla: Google Play no deja cambiarlo después.
- **Nivel de API objetivo:** el proyecto apunta a Android 15 (API 35), en `android/variables.gradle`. Google Play sube cada agosto el mínimo exigido para apps nuevas. Si Play Console te pide uno mayor, súbelo ahí (`compileSdkVersion` y `targetSdkVersion`) y deja que Android Studio actualice Gradle.
- **Versión:** en cada actualización sube `versionCode` (1, 2, 3…) y `versionName` en `android/app/build.gradle`.
- **Política de privacidad:** edita `privacidad.html`, pon tu correo de contacto y publícala en una URL pública. Por ejemplo, activa GitHub Pages en el repositorio y quedará en `https://<tu-usuario>.github.io/<repositorio>/privacidad.html`.

## 3. Generar el archivo para Google Play (AAB firmado)
1. Prueba el juego en un móvil real: conecta el teléfono con la depuración USB activada y pulsa ▶ en Android Studio.
2. **Build → Generate Signed App Bundle / APK → Android App Bundle.**
3. Crea una clave de subida (*Create new…*). **Guarda el archivo .jks y su contraseña en un lugar seguro y nunca lo subas a GitHub**: sin ella no podrás publicar actualizaciones.
4. Elige la variante `release`. El archivo queda en `android/app/release/app-release.aab`.

## 4. Play Console
1. Crea una cuenta de desarrollador en [Play Console](https://play.google.com/console) (pago único de 25 USD y verificación de identidad).
2. **Crear app** → nombre «Protocolo Ceniza», juego, gratis.
3. **Ficha principal:** copia los textos de `store/ficha-google-play.md` y sube el icono, el gráfico destacado y las capturas de `store/`.
4. **Contenido de la app:** URL de la política de privacidad, anuncios = no, clasificación de contenido (cuestionario: violencia y sangre → PEGI 16), público objetivo mayor de 16 y **seguridad de los datos: no se recoge ningún dato**.
5. **Pruebas:** las cuentas personales nuevas deben hacer una **prueba cerrada con al menos 12 testers durante 14 días** antes de poder publicar en producción. Sube el AAB a «Prueba cerrada», invita a amigos y familiares por correo y, pasados los 14 días, solicita el acceso a producción.
6. **Producción:** crea la versión con el mismo AAB (o uno nuevo) y envíala a revisión.

## 5. Para que la gente lo descargue
Publicar no garantiza descargas. Lo que más ayuda:
- **Ficha en inglés además de en español:** multiplica el público potencial.
- **Las 3 primeras capturas y el icono:** son lo que se ve en los resultados de búsqueda.
- **Un vídeo corto de YouTube en la ficha:** 30 segundos con un susto, un puzle y el jefe final.
- **Valoraciones tempranas:** pide a los testers de la prueba cerrada que dejen reseña sincera.
- **Comunidades:** r/AndroidGaming, r/IndieGaming, TikTok y YouTube Shorts con clips de sustos.

## Regenerar el material gráfico
```sh
npm run build
(cd app/www && python3 -m http.server 8765 &)
npm i -D playwright && npx playwright install chromium   # solo la primera vez
node tools/generar-arte.cjs
```
