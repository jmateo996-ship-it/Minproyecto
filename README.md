# El Cartógrafo de los Sueños

Juego de **exploración y puzles** para Android (Google Play).

> No controlas a un héroe que lucha: eres un **archivista** que entra en los sueños de otras personas
> para ordenarlos antes de que se despierten.

## Cómo se juega

- **Conecta** el farol con la puerta del despertar 🌅 uniendo recuerdos (piezas de mapa). El soñador de cada
  sueño (Lucía, Tomás, Elena, Mateo o Nora, cada uno dibujado con su aspecto) recorre el camino al terminar.
- **Sin atajos desde el final**: solo puedes tocar lo que tu camino ya ha alcanzado o tiene justo delante.
  Lo demás duerme bajo la niebla del olvido.
- **Estabilidad emocional**: el soñador pierde calma con el tiempo y con cada acción, y la recupera al unir
  recuerdos nuevos. *Calma* → *Inquietud* (el sueño ondula) → *Pesadilla* (turbulencias). A 0 % se despierta.
- **Incongruencias** (no hay enemigos), que se resuelven cambiando las reglas del sueño:
  - 🎹 objetos fuera de lugar y recuerdos flotantes → **gravedad** (2 o 4 direcciones, botones o deslizando);
  - ⏳ bucles temporales → **detener el tiempo**;
  - 🌙 recuerdos que solo existen de día o de noche → **perspectiva**; lo que no existe no frena a nada.
- **Obstáculos en el camino**: 🌀 **portales** (el camino entra por uno y sale por su gemelo), 🔒 **verjas** que
  solo abre una 🗝️ **llave** (hay que desviarse hasta ella y luego rehacer el camino) y 🔗 **recuerdos
  entrelazados** que giran todos a la vez.
- **Figuras**: recta, curva, bifurcación, cruce, **puente** (dos caminos que se cruzan sin tocarse) y
  **doble curva**.
- **Dinámicas distintas**: girar piezas, mover el mundo con la gravedad, sincronizar relojes, **intercambiar**
  piezas de un mapa roto (capítulo de Mateo) y alternar **día y noche** (capítulo de Nora).

## Contenido

5 soñadores, 34 niveles:

| Soñador | Capítulo | Dinámica |
|---|---|---|
| Lucía, 8 años | La tormenta | Girar recuerdos, anclas, niebla, puentes, dobles curvas, portales, llaves y verjas |
| Tomás, 34 años | El concierto | Gravedad (2 y 4 direcciones), pianos fuera de lugar, portales |
| Elena, 81 años | La cocina de 1962 | Bucles temporales, detener el tiempo, recuerdos entrelazados |
| Mateo, 16 años | El laberinto del instituto | Intercambiar piezas: los recuerdos no giran; portales y verjas |
| Nora, 45 años | El faro | Perspectiva día/noche que cambia la física del sueño; llave de día, portal de noche |

Todos los niveles se verifican automáticamente (`npm run verificar`).

## Estructura

```
www/                 el juego (HTML + CSS + JavaScript, sin dependencias)
  js/engine.js       lógica pura: giros, gravedad, tiempo, conexiones y solucionador
  js/levels.js       soñadores, niveles y textos
  js/game.js         pantallas, dibujo en canvas, controles táctiles
  js/audio.js        música y efectos generados con Web Audio (sin archivos)
  js/characters.js   los soñadores dibujados en canvas (caminan con el farol)
android/             proyecto Android (Capacitor 7)
tools/solve.mjs      verifica que todos los niveles tienen solución
tools/gen.mjs        generador de puzles de gravedad
tools/rotgen.mjs     generador de puzles de giro (puentes, portales, llave y verja)
store/               icono, gráfico destacado, capturas y política de privacidad para Google Play
dist/                APK de prueba lista para instalar
```

## Probar

- **En el navegador**: `npm run servir` y abre http://localhost:8080 (añade `?nivel=2-3` para ir a un nivel).
- **En el móvil**: instala `dist/cartografo-de-los-suenos-debug.apk` (activa «instalar apps de origen desconocido»).
- **Verificar niveles**: `npm run verificar`.

Para publicarlo en Google Play, sigue [PUBLICAR.md](PUBLICAR.md).
