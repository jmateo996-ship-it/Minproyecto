# El Cartógrafo de los Sueños

Juego de **exploración y puzles** para Android (Google Play).

> No controlas a un héroe que lucha: eres un **archivista** que entra en los sueños de otras personas
> para ordenarlos antes de que se despierten.

## Cómo se juega

- **Conecta** la linterna del archivista 🏮 con la puerta del despertar 🌅 girando recuerdos (piezas de mapa).
- **Estabilidad emocional**: el soñador pierde calma con el tiempo y con cada acción, y la recupera cada vez que
  unes un recuerdo nuevo al camino. El mundo cambia según su estado:
  - *Calma* (≥ 60 %): colores suaves.
  - *Inquietud* (30–60 %): el sueño ondula, la música se apaga.
  - *Pesadilla* (< 30 %): tonos rojos y **turbulencias**: los recuerdos sueltos giran solos.
  - A 0 % el soñador se despierta de golpe y hay que volver a empezar.
- **Incongruencias** (no hay enemigos): se resuelven **cambiando las reglas físicas del sueño**:
  - 🎹 *Objetos fuera de lugar* y recuerdos flotantes → cambia la **gravedad** (botones o deslizando el dedo).
  - ⏳ *Bucles temporales* que giran con cada acción → **detén el tiempo** (pero entonces nada más puede girar).
- Estrellas según la estabilidad final, pistas (cuestan calma) y deshacer.

## Contenido

3 soñadores, 14 niveles, cada uno con su recuerdo reconstruido:

| Soñador | Capítulo | Mecánica nueva |
|---|---|---|
| Lucía, 8 años | La tormenta | Girar recuerdos, anclas, niebla |
| Tomás, 34 años | El concierto | Gravedad (2 y 4 direcciones), pianos fuera de lugar |
| Elena, 81 años | La cocina de 1962 | Bucles temporales, detener el tiempo, todo combinado |

Todos los niveles se verifican automáticamente con un solucionador (búsqueda en anchura).

## Estructura

```
www/                 el juego (HTML + CSS + JavaScript, sin dependencias)
  js/engine.js       lógica pura: giros, gravedad, tiempo, conexiones y solucionador
  js/levels.js       soñadores, niveles y textos
  js/game.js         pantallas, dibujo en canvas, controles táctiles
  js/audio.js        música y efectos generados con Web Audio (sin archivos)
android/             proyecto Android (Capacitor 7)
tools/solve.mjs      verifica que todos los niveles tienen solución
tools/gen.mjs        generador de puzles de gravedad
store/               icono, gráfico destacado, capturas y política de privacidad para Google Play
dist/                APK de prueba lista para instalar
```

## Probar

- **En el navegador**: `npm run servir` y abre http://localhost:8080 (añade `?nivel=2-3` para ir a un nivel).
- **En el móvil**: instala `dist/cartografo-de-los-suenos-debug.apk` (activa «instalar apps de origen desconocido»).
- **Verificar niveles**: `npm run verificar`.

Para publicarlo en Google Play, sigue [PUBLICAR.md](PUBLICAR.md).
