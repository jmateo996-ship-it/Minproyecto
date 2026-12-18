# Protocolo Ceniza

Juego de infiltración y supervivencia en 3D para el navegador, con 20 misiones y una historia continua.

Isla Sólveig, Atlántico Norte, noviembre de 2011. La agente SÍLEX, de una unidad que oficialmente no existe, se infiltra en el Complejo Thule-7 de Halden Biosystems. Allí se ha escapado CENIZA, un hongo que convierte a las personas en huéspedes agresivos. Una compañía militar privada vigila la isla mientras su coronel intenta vender la cepa.

## Cómo jugar

**Para publicarlo en Google Play, sigue [PUBLICAR.md](PUBLICAR.md).** El proyecto Android está en `android/`, y la ficha, las capturas y el icono en `store/`.


Abre `index.html` en un navegador moderno de escritorio (Chrome, Edge o Firefox). Three.js se carga desde jsDelivr, así que hace falta conexión a internet.

| Acción | Tecla |
| --- | --- |
| Moverse | W A S D |
| Disparar hacia donde mira Sílex (con puntería asistida) | Clic |
| Acción: activar objetivos, neutralizar guardias, cuchillo | E |
| Agacharse (silencio, menos visibilidad) | C |
| Correr · cambiar arma · linterna · pausa · música | Mayús · Q · F · Esc · M |

La recarga y los botiquines funcionan solos cuando hace falta (también con R y H).

En pantallas táctiles aparece un joystick para moverte (Sílex mira hacia donde la mueves), un botón grande DISPARAR y botones para el resto de acciones.

## Mecánicas

- **Sigilo:** los guardias ven en un cono (visible en el suelo y en el radar) y reaccionan con sospecha («?») antes de la alerta («!»). La alerta pasa a evasión y después a precaución. Los cuerpos encontrados ponen en guardia al resto.
- **Ruido:** cada disparo, carrera o generador emite un anillo de ruido. La pistola lleva silenciador; la escopeta no.
- **Horror:** los infectados ven poco pero oyen todo, y la linterna los atrae. Hay variantes rápidas y gigantes, y en algunas zonas están latentes hasta que algo los despierta.
- **Facciones:** los mercenarios y los infectados también se atacan entre sí.
- **Puzles:** puertas que cortan el camino y piden una llave escondida, teclados numéricos cuyo código (distinto en cada partida) aparece en documentos, fragmentos o por radio, válvulas y compuertas que deben activarse en el orden de un manual (si te equivocas, el estruendo atrae enemigos) y fusibles para devolver la corriente. Los códigos y pistas se apuntan solos en tus notas (Esc). El código de la Bóveda se reúne en una misión y se usa en la siguiente.
- **Misiones variadas:** infiltración, sabotaje, recogida de pruebas, C4, escolta, defensa contra oleadas, jefe final y huida contrarreloj.
- **Música:** banda sonora de misterio generada en tiempo real (cajita de música en el título, temas distintos para exteriores, laboratorios e interiores) que cede el paso a la música de acción durante las alertas.
- **Suspense:** sustos programados con apagones, un detector de esporas en el traje que acelera sus clics cuando un infectado se acerca y latidos cuando algo acecha cerca.
- **Pensado para móvil:** joystick, botón de disparo con puntería asistida, botón de acción contextual (abrir, código, neutralizar, cuchillo…), flecha que señala el objetivo, vibración, puntos de control a mitad de misión, tres dificultades y pausa automática al salir de la app.
- **Rangos:** cada misión termina con un rango (S–D) según alertas, bajas, daño y tiempo. El progreso se guarda en el navegador.

## Desarrollo

El código fuente está en `src/` y se compila con:

```sh
npm install
npm run build      # index.html (web, CDN) y app/www/ (app sin conexión)
npm run android    # además, copia app/www/ al proyecto Android
```

- `src/story.js`: guion, diálogos y diseño de las 20 misiones.
- `src/world.js`: temas visuales, generación de mapas y construcción 3D.
- `src/actors.js`: modelos articulados y animación.
- `src/main.js`: render, IA, combate, objetivos e interfaz.
- `src/textures.js` y `src/audio.js`: texturas y sonido 100 % procedurales (no hay archivos externos).

Los gráficos usan Three.js con sombras dinámicas de la linterna, iluminación por zonas, materiales PBR con mapas normales generados, niebla, partículas, bloom, aberración cromática, grano de película y viñeteado.
