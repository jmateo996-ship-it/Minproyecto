# Publicar en Google Play

## 1. Requisitos

- Node.js 20+, JDK 21 y Android SDK (Android Studio lo instala todo).
- Una cuenta de desarrollador de Google Play (pago único de 25 USD): https://play.google.com/console

## 2. Crear la clave de firma (solo una vez)

```bash
keytool -genkeypair -v -keystore cartografo-upload.jks -alias cartografo \
  -keyalg RSA -keysize 2048 -validity 10000
```

Guarda el archivo `.jks` y las contraseñas **en un lugar seguro**: sin ellos no podrás actualizar la app.
Crea `android/keystore.properties` (está en `.gitignore`, no se sube al repositorio):

```properties
storeFile=/ruta/a/cartografo-upload.jks
storePassword=TU_CONTRASEÑA
keyAlias=cartografo
keyPassword=TU_CONTRASEÑA
```

## 3. Generar el paquete

```bash
npm install
npm run aab
```

El archivo para subir queda en `android/app/build/outputs/bundle/release/app-release.aab`.
Para cada actualización, sube `versionCode` (y `versionName`) en `android/app/build.gradle`.

## 4. Ficha de Play Console

| Campo | Valor |
|---|---|
| Nombre | El Cartógrafo de los Sueños |
| ID del paquete | `com.cartografo.suenos` (cámbialo en `capacitor.config.json` y `android/app/build.gradle` antes de la primera subida si quieres otro) |
| Categoría | Juegos › Puzles |
| Icono | `store/icono-512.png` |
| Gráfico destacado | `store/grafico-destacado-1024x500.png` |
| Capturas | `store/captura-*.png` |
| Clasificación | Para todos (sin violencia, sin compras, sin anuncios) |
| Seguridad de los datos | No recoge ni comparte datos (el progreso se guarda solo en el móvil) |
| Política de privacidad | Publica `store/politica-privacidad.html` (por ejemplo en GitHub Pages) y pega la URL |

**Descripción breve (80 caracteres):**
> Ordena los recuerdos de quienes duermen antes de que despierten.

**Descripción completa:**
> No eres un héroe que lucha. Eres un archivista que entra en los sueños de otras personas para ordenarlos antes de que se despierten.
>
> 🗺️ Une recuerdos sueltos como si fueran piezas de un mapa y traza un camino seguro hacia el despertar.
> 💗 El sueño cambia con la estabilidad emocional de quien duerme: si pierde la calma, el mundo se vuelve inquieto… y luego pesadilla.
> 🎹 No hay enemigos, sino incongruencias: pianos que flotan, relojes atrapados en bucles. Para resolverlas, cambia las reglas del sueño: invierte la gravedad o detén el tiempo.
>
> • 5 soñadores con su propia historia: una niña que teme a la tormenta, un músico antes de su gran concierto, una abuela que vuelve a su cocina de 1962, un adolescente la noche antes de un examen y una farera entre el día y la noche.
> • 29 sueños hechos a mano, cada uno con un recuerdo que reconstruir.
> • Puzles que cambian: girar piezas, invertir la gravedad, detener relojes, recomponer mapas rotos y mirar el sueño de día o de noche.
> • Música ambiental que reacciona a la calma del soñador.
> • Sin anuncios, sin compras, sin conexión a internet.

## 5. Pruebas antes de producción

Google exige, en cuentas personales nuevas, una **prueba cerrada con al menos 12 testers durante 14 días**
antes de publicar en producción. Sube el `.aab` a «Prueba cerrada», invita a los testers por correo y,
pasado el plazo, solicita el acceso a producción.
