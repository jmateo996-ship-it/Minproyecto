# Leyenda POV — Carrera de futbolista en primera persona

Prototipo jugable en HTML5 con estadio 3D en WebGL (Three.js r149 incluido en `www/vendor`, sin CDN ni build), vertical y táctil, pensado para empaquetar con Capacitor y publicar en Google Play. Todos los nombres (clubes, ligas, marcas, selecciones) son inventados.

El prompt de diseño mejorado está en [`PROMPT.md`](PROMPT.md).

## Probar en el navegador
Abre `www/index.html` directamente, o sírvelo:

```bash
npm run serve
```

En escritorio, el ratón funciona como dedo (arrastra para deslizar); en regate y entrada también valen WASD/flechas + Espacio (acción) y Mayús (sprint). Para la experiencia móvil, usa las DevTools en modo dispositivo (390×844).

## Cómo se juega
| Acción | Gesto |
|---|---|
| Chutar / pasar | Desliza desde abajo hacia el objetivo. Longitud = altura/distancia, velocidad = potencia, **curva del trazo = efecto** |
| Regatear | **Joystick** (pulgar izquierdo, aparece donde apoyas) para moverte · **SPRINT** mantenido (gasta resistencia y te adelantas el balón) · **REGATE** cuando el rival se agache con el aro rojo: se tira al sitio equivocado. En Segunda/Primera algunos rivales amagan la entrada |
| Entrada (defensa) | **Joystick** para cerrarle el paso · **ENTRADA** cuando recorta y se le separa el balón (cuidado con el amago) |
| Estirada (portero) | Desliza hacia donde va el balón · toca para blocar al centro |

**Progresión:** Cantera → Filial → Segunda → Primera. Para subir: superar la prueba técnica (3/5 en los 2 ejercicios de tu posición) y ganar el torneo (3 eliminatorias). En Primera: Liga Ibérica (12 equipos), Copa del Monarca, Copa de Campeones Continental, Selección (media ≥ 7.0) y Torneo Mundial de Naciones.

**Gestión** (desde el Primer Equipo): contratos con negociación, patrocinios (máx. 3) y estilo de vida (entrenador, fisio, nutricionista, agente).

## Gráficos
- Estadio 3D real (WebGL): césped con franjas de corte, marcas del campo, gradas con público animado (se levanta con los goles), vallas LED con anuncios ficticios en movimiento, focos con halo, porterías con red que se mueve.
- Jugadores articulados (piernas, brazos, cabeza, pelo, dorsal) con animaciones de carrera, agacharse, tackle en plancha y estirada del portero.
- La cámara 3D usa la misma proyección que el motor de juego, así el HUD 2D (trayectoria prevista, marcadores, joystick) encaja al píxel.
- Efectos: estela del balón, partículas de césped, confeti en el gol, chispas en paradas, temblor de cámara, destellos y viñeta.
- **Calidad adaptativa**: si el móvil no llega a ~40 fps baja la resolución 3D (hasta ×0,5) y la sube cuando sobra margen; la física usa subpasos para ir a la misma velocidad aunque bajen los fps. Sin WebGL, cae automáticamente al motor 2D.

## Estructura
```
www/index.html        vistas
www/css/styles.css    tema dark
www/js/util.js        RNG, audio, guardado
www/js/data.js        datos ficticios y generadores
www/js/state.js       modelo de carrera (sin DOM)
www/js/match.js       simulación de partido (sin DOM)
www/js/pov.js         motor 1ª persona, joystick/botones, efectos + 7 minijuegos
www/js/r3d.js         renderizador 3D (estadio, jugadores, balón, porterías)
www/vendor/           three.min.js r149 (licencia MIT en three.LICENSE)
www/js/ui.js          vistas
www/js/main.js        arranque
tests/                lógica (node --test), E2E y sonda de equilibrio (Playwright)
```

## Tests
```bash
npm test
```
```bash
npm run test:e2e
```
```bash
npm run probe
```
`tests/human.probe.js` mide la tasa de acierto con un bot "humano" (reacción de ~250 ms y error de puntería). Curva objetivo: ~75 % en Cantera → ~40-50 % en Primera.
```bash
node tests/human.probe.js
```

### Prueba en iPhone 16 Pro Max
Emula el iPhone 16 Pro Max en Chromium (440×956 a ×3, toques reales, Dynamic Island y barra de inicio simuladas) en dos escenarios: Safari y app a pantalla completa. Comprueba zonas seguras, objetivos táctiles ≥ 44 pt, desbordamientos, orientación, coste por frame, calidad adaptativa y el joystick con dos dedos a la vez (joystick + REGATE). En un servidor sin GPU los fps salen bajos (WebGL por software) y se muestran solo como información.
```bash
npm run test:iphone
```
![Capturas en iPhone 16 Pro Max](docs/iphone16promax.png)

## Generar el AAB para Google Play
Requisitos: Node 18+, Android Studio (JDK 17+).

```bash
npm install
```
```bash
npm run cap:add
```
```bash
npm run cap:sync
```
```bash
npm run cap:open
```
En Android Studio: **Build › Generate Signed Bundle / APK › Android App Bundle**, crea o elige tu keystore y compila `release`. El `.aab` queda en `android/app/release/`.

Antes de publicar: fija la orientación en vertical (`android:screenOrientation="portrait"` en la `activity` de `AndroidManifest.xml`), cambia `appId` en `capacitor.config.json` por tu dominio, y añade iconos (`npx @capacitor/assets generate`).
