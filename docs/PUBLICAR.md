# Publicar Eco de Sal en Google Play

## 1. Compilar el AAB firmado
Requisitos: JDK 17+ y Android SDK (plataforma 36).

1. Coloca tu clave de subida en `android/upload-keystore.jks`.
2. Crea `android/keystore.properties` (está en `.gitignore`, **nunca lo subas a git**):
   ```
   storeFile=upload-keystore.jks
   storePassword=TU_CONTRASEÑA
   keyAlias=upload
   keyPassword=TU_CONTRASEÑA
   ```
3. Compila:
   ```bash
   node scripts/build.mjs && cd android && ./gradlew bundleRelease
   ```
   Resultado: `android/app/build/outputs/bundle/release/app-release.aab`.

Para cada actualización, sube `versionCode` (y `versionName`) en `android/app/build.gradle.kts`.

## 2. Antes de subirlo por primera vez (decisiones irreversibles)
- **ID de aplicación**: `com.ecodesal.juego`. Una vez publicada la app **no se puede cambiar**. Si quieres otro (p. ej. `com.tuestudio.ecodesal`), cámbialo en `applicationId` y `namespace` antes de la primera subida.
- **Clave de subida**: activa *Play App Signing* (viene por defecto). Google guarda la clave de firma de la app y tú solo la de subida. Guarda `upload-keystore.jks` y su contraseña en un lugar seguro. Si la pierdes, puedes pedir a Google un restablecimiento, pero tarda días.

## 3. Ficha de Play Console
- **Nombre**: Eco de Sal
- **Descripción breve** (80): Una campanera ciega descubre que la campana que guía a su ciudad es una cadena.
- **Descripción completa**: ver abajo.
- **Categoría**: Juegos › Acción. **Etiquetas**: Metroidvania, Plataformas, Aventura.
- **Icono**: `store/icon_512.png`. **Gráfico destacado**: `store/feature_graphic_1024x500.png`.
- **Capturas** (horizontal, 1920×1080): `store/screenshot_*.png`.
- **Clasificación de contenido** (cuestionario IARC): violencia fantástica sin sangre → previsiblemente PEGI 7 / Everyone 10+.
- **Seguridad de los datos**: el desarrollador **no recopila ni comparte datos**; la partida se guarda en el dispositivo. La app lleva la biblioteca de compras de Google Play: revisa lo que Google pida declarar sobre ella al rellenar el formulario.
- **Compras en la app**: sí. Producto de pago único, ID `juego_completo`, 2,99 €. Nombre: «Juego completo». Descripción: «Desbloquea todas las regiones, los 12 jefes y los dos finales. Un solo pago.» Tiene que estar **activo**.
- **Anuncios**: no contiene anuncios.
- **Política de privacidad**: https://ecodesal-pruebas.exodo2942.workers.dev/privacidad
- **Público objetivo**: 13-15, 16-17 y 18+ (no marcar edades infantiles: hay combate).
- **Pruebas**: las cuentas personales nuevas deben hacer una prueba cerrada con 12 testers durante 14 días antes de pasar a producción.

### Descripción completa
Durante mil años, la ciudad de Velasal ha vivido sobre el caparazón de Kayra, un coloso que camina sin descanso a través de un desierto de sal. Si se detiene, la Tormenta Blanca convierte a todos en estatuas.

Esta noche, la Gran Campana que guía sus pasos se ha roto. Y Kayra se ha parado.

Eres Iru, una aprendiz de campanera que nació ciega pero "ve" con el eco. Golpea el aire con tu bastón-campana y el sonido te dibujará el mundo: plataformas que solo existen en el silencio, enemigos invisibles y una voz que nadie más puede oír.

• Un metroidvania de acción con 50 salas en 7 biomas interconectados.
• 12 jefes y mini-jefes, entre ellos un final de 3 fases.
• Combate preciso: combos, ataques aéreos, parada perfecta que devuelve proyectiles y el Canto, un ataque de resonancia.
• 6 habilidades que abren el mundo: dash, doble salto, golpe de campana, gancho de eco y más.
• 20 Ecos Perdidos que reconstruyen una historia que el Consejo quiso enterrar.
• Dos finales.
• Controles táctiles pensados para móvil, con soporte para mando y teclado.
• Sin anuncios y sin recopilación de datos. Se juega sin conexión.

EMPIEZA GRATIS
Juega gratis las primeras 13 salas, hasta vencer al Pastor de Polvo. Si quieres seguir, un único pago desbloquea el juego completo para siempre.

Durante mil años la llevaron. Nadie le preguntó adónde quería ir.
