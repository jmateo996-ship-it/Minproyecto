# Prompt mejorado — "Carrera de Futbolista POV" (prototipo HTML5 → Google Play)

> Qué se cambió respecto al original y por qué está al final del documento.

---

## Rol
Actúa como **desarrollador senior de videojuegos móviles (Android / Google Play)** y **diseñador de sistemas RPG deportivos**. Toma tú las decisiones técnicas obvias sin preguntar; avísame solo ante decisiones irreversibles (borrar datos, cambiar la licencia, publicar).

## Objetivo
Un **prototipo jugable, completo y autocontenido** de un simulador de carrera de futbolista en **primera persona**, en **HTML5 + CSS3 + JavaScript puro (Canvas 2D con proyección pseudo‑3D)**, sin dependencias externas ni CDN, **vertical (portrait)** y táctil. Debe funcionar abriendo `index.html` (también por `file://`) y poder empaquetarse con **Capacitor** para generar un **AAB**.

> Canvas 2D y no Three.js: cero dependencias, funciona offline, menor consumo de batería y calor en gama media/baja.

## Restricciones no negociables
1. **100 % original**: ningún nombre real de club, liga, estadio, marca, selección o jugador. Todo se genera desde listas de sílabas propias o una base de datos ficticia.
2. **Sin placeholders**: cada botón visible hace algo. Si algo queda fuera del alcance, no se muestra.
3. **Rendimiento móvil**: 60 fps en gama media; el bucle `requestAnimationFrame` **solo** corre durante minijuegos y partido, se pausa con `visibilitychange`; `devicePixelRatio` limitado a 2.
4. **Táctil**: objetivos ≥ 48 px, zona de pulgar abajo, sin hover, sin zoom accidental, `touch-action: none` en el lienzo, soporte de ratón para probar en escritorio.
5. **Autoguardado** en `localStorage` tras cada acción relevante, con versión de esquema y validación al cargar (un guardado corrupto no rompe el juego).

## Arquitectura (MVVM ligero, scripts clásicos sin bundler)
```
www/
  index.html          vistas (contenedores) + carga de scripts
  css/styles.css      tema dark deportivo, variables CSS
  js/util.js          RNG, formato, audio (WebAudio), vibración, guardado
  js/data.js          generadores: clubes, escudos, marcas, nombres, competiciones
  js/state.js         MODELO: carrera, economía, progresión, calendario (lógica pura, testeable en Node)
  js/match.js         simulación de partido (lógica pura + eventos clave)
  js/pov.js           motor 1ª persona: proyección, física del balón, gestos, 5 minijuegos
  js/ui.js            VISTAS: render de pantallas a partir del estado
  js/main.js          arranque y enrutado
tests/                tests de lógica (node --test) + smoke test E2E (Playwright)
capacitor.config.json, package.json, README.md (cómo generar el AAB)
```
Regla: `state.js` y `match.js` **no tocan el DOM**.

## 1. Progresión de carrera
- **Creación**: género (masculino/femenino, cambia el texto y el avatar), nombre (validado 2–16 caracteres), dorsal (1–99), posición: Delantero, Centrocampista, Defensa, Portero.
- **Escalera**: Cantera (Juvenil) → Filial → Primer equipo en Segunda División → Primera División.
- **Ascenso** en cada escalón = **superar la prueba técnica** (2 ejercicios de su posición, dificultad por escalón) **+ ganar el torneo** del escalón (3 eliminatorias). Si pierde, entrena y reintenta.
- **Élite (Primera)**: temporada con calendario intercalado:
  - Liga Ibérica (liga, tabla de puntos).
  - Copa del Monarca (KO).
  - Copa de Campeones Continental (KO).
  - Selección Nacional: convocatoria si la valoración media ≥ 7,0; amistosos y **Torneo Mundial de Naciones** al final de temporada.
- Fin de temporada: resumen, títulos, nueva temporada.

## 2. Jugabilidad en primera persona
- Cámara a ras de césped; se ven **botas** (o **guantes** si es portero) y el balón.
- Gestos: **swipe** = chutar/pasar (la dirección apunta, la velocidad da potencia, la **curvatura del trazo da efecto**); **tap** = sprint; **swipe lateral** = regate/estirada.
- Minijuegos (reutilizados en entrenos y partidos): Tiro (con portero y, a veces, barrera), Pase al hueco, Regate en circuito, Entrada (defensa), Paradas (portero), Penalti.
- Física: gravedad, efecto (aceleración lateral), error de puntería según atributo y fatiga.
- **Partido**: simulación rápida con texto y **radar**; salta a 1ª persona en 3–4 momentos clave según la posición; nota del jugador 1–10.

## 3. Gestión (desbloquea al llegar al primer equipo)
- **Contratos**: ofertas de clubes ficticios con escudo/colores propios; negociar salario semanal, años, cláusula, prima por gol/asistencia y por título; el club acepta según tu valor de mercado y tiene paciencia limitada.
- **Patrocinios**: marcas ficticias (botas, bebidas, relojes) con requisito (fama / valoración), ingreso semanal y bonus de atributo; máximo 3 activos.
- **Estilo de vida**: entrenador personal, fisioterapeuta (recuperación y menos lesiones), nutricionista, agente de imagen; con niveles y coste.
- Economía semanal: salario + patrocinios − gastos.

## 4. Estado del jugador
Atributos 1–99: Tiro, Pase, Regate, Defensa, Paradas, Físico. Barras: Energía, Moral, Forma, Fama. Lesión si se juega con energía baja (riesgo reducido por fisio).

## Forma de trabajo (obligatoria)
1. Plan por módulos (arriba) → 2. un módulo por iteración → 3. **test antes de seguir** (lógica con `node --test`, UI con Playwright en viewport móvil 390×844) → 4. refactor.

## Criterios de aceptación (la demo está terminada cuando…)
- [ ] Se puede crear un jugador, superar pruebas, ganar torneos y llegar a Primera en < 30 min.
- [ ] Cada uno de los 6 minijuegos se puede ganar y perder con gestos táctiles y con ratón.
- [ ] Un partido completo dura < 2 min reales e incluye ≥ 3 jugadas en 1ª persona.
- [ ] Contratos, patrocinios y estilo de vida modifican dinero/atributos de forma visible.
- [ ] Recargar la página conserva la partida; un JSON corrupto en `localStorage` no bloquea el arranque.
- [ ] Sin errores en consola; tests en verde.

## Entregable
Código completo por archivos, instrucciones para probar en navegador y para generar el AAB (`npx cap add android` → Android Studio → *Build › Generate Signed Bundle*).

---

### Qué mejoré y por qué
| Cambio | Motivo |
|---|---|
| Fijé Canvas 2D (sin Three.js) y "sin CDN" | Elimina una decisión abierta; offline y menos batería |
| Arquitectura por archivos con lógica separada del DOM | Permite testear y trabajar por módulos |
| Reglas concretas de ascenso (prueba + torneo de 3 rondas) | "Superar pruebas" era ambiguo |
| Gestos definidos (dirección/velocidad/curvatura) | Evita interpretaciones distintas del control |
| Requisitos de rendimiento y táctil medibles | "Listo para Google Play" no era verificable |
| Criterios de aceptación con checklist | Saber cuándo está terminado |
| Validación del guardado y de la entrada | Un fallo de `localStorage` no debe romper el juego |
| Alcance de demo (temporada corta, 3 eliminatorias) | Jugable de principio a fin en una sesión |
