# MALA TINTA (+18)

Metroidvania noir para adultos. Proyecto independiente: reutiliza el motor de *Eco de Sal* (física, mapa, guardado, táctil, modo prueba), pero la historia, los personajes, el mundo, el arte y la música son nuevos.

**Gancho:** «Cada tatuaje me da un poder. Y me quita un recuerdo de él.»

## Historia
Puerto Carmín lleva 40 años bajo la lluvia. La Madre (Ovidia Lázaro) vende *Tinta Viva*, la sangre de una criatura que vive bajo el muelle. Quien se tatúa con ella gana poderes y pierde recuerdos.
Lía «Aguja» Saavedra, tatuadora y expresidiaria, encuentra a su hermano Teo ahogado con un tatuaje de corazón y puñal firmado por ella. Para averiguar qué pasó, se tatúa con la tinta, y cada poder le borra un recuerdo de Teo.

**Giro:** Teo era adicto a la tinta. Lía le hizo el último tatuaje, el que lo mató, y después le pidió a la Bestia que le borrara ese recuerdo.

**Finales:**
- Normal: Lía se pone el último tatuaje y olvida a Teo.
- Verdadero (16 de 20 recuerdos): rompe la última botella, la tinta se seca y toda la ciudad recuerda.

**Contenido:** violencia, sangre, lenguaje adulto, alcohol, drogas, duelo y adicción. No hay contenido sexual. El aviso +18 aparece al empezar.

## Correspondencia con el motor (ids internos → Mala Tinta)
| Motor | Mala Tinta |
|---|---|
| eco / canto / resonancia | MIRADA (ojo en la palma) / MANCHA / tinta |
| ecos perdidos | Recuerdos de Teo (20) |
| campana de descanso | farola de neón |
| sal (moneda) | fichas de casino |
| dash · djump · slam · hook · deep · key | GOLONDRINA · ESTRELLA NÁUTICA · ANCLA · CABO DE AMARRE · OJO ABIERTO · CORAZÓN Y PUÑAL |
| heart · bowl · reach | CICATRIZ · TINTERO · TRAMO DE CADENA |
| CRYSTAL · CRACK · SALVIVA · SEAL | cristal de neón · suelo podrido · tinta seca · compuerta de El Fondo |
| iru · tula · kesh · mabu · doa · oyama · kayra | Lía · Rufo · La Perla · Sor Nieves · El Chispa · La Madre · La Bestia |
| biomas V C J S E T K | Muelle Siete · Las Cloacas · Cementerio de Barcos · Las Azoteas · El Matadero · Casino Ovidia · El Fondo |
| jefes badajo … campana | Bruno el Barril · Rey de las Ratas · Padre Anselmo · Gemelas Garfio · El Mascarón · Tenazas · Vaquero de Neón · El Despiezador · Los Colgados · El Crupier · La Madre · La Bestia del Fondo |
| enemigos | rata · sapo · gaviota · ahogado · dron · cámara · matón · perro de pelea · portero |

## Dónde está cada cosa
- `game/src/01_world_data.js`: distritos, salas, tatuajes. `02_story.js`: historia, diálogos, recuerdos, finales y tienda.
- `game/src/16_arte.js`: dibujos de jefes, NPCs, objetos y título (sobrescribe los del motor). Lía está en `12_player.js`, los enemigos en `13_enemies.js`, y fondos y atrezo en `10_render.js`.
- Música noir (Rhodes, contrabajo, escobillas): `00_core.js`.

## Compilar y probar
```bash
node malatinta/scripts/build.mjs
```
```bash
for t in smoke alcance touch bot vertical prueba_controles autoplay; do node malatinta/tests/$t.mjs; done
```
Para Android (`com.malatinta.juego`), dentro de `malatinta/android`, ejecuta `./gradlew bundleRelease`. Se firma con la clave de subida de `keystore.properties`, que no está en git.

## v1.1.0 — mapa y niveles propios
- Mapa nuevo de Puerto Carmín (49 salas, 50 conexiones), en corte transversal de ciudad: calle del Muelle en el centro, Azoteas encima, Casino como torre al oeste, Cloacas y Matadero debajo, Cementerio de Barcos al sureste y El Fondo abajo del todo.
- Orden de habilidades nuevo: dash → doble salto → cabo (gancho) → ancla (golpe abajo) → mirada → llave.
- Generador nuevo (`03_world.js`): cajas, contenedores y toldos en el muelle; andenes, tuberías y canales de ácido en las cloacas; cascos varados con aparejos en el cementerio de barcos; edificios a distinta altura con huecos al vacío en las azoteas; altillos y cámaras frigoríficas en el matadero; mesas, palcos y tragaperras en el casino; costillas y charcos de tinta en El Fondo; escaleras de incendios en las salas altas.
- Pasarelas y peligros dibujados distintos en cada distrito (rejilla, tubería, tablón, raíl, palco, membrana / agua, ácido, vacío, cuchillas, cristales, tinta).
- Mecánica nueva: Lía se agarra a las paredes, se desliza por ellas y salta de una pared a otra.
- Modo prueba: despeja la sala si se queda rebotando entre dos salas.

## v1.2.0 — motor propio
- Carrera con inercia: tras medio segundo corriendo, Lía esprinta (×1,4) y la cámara adelanta la vista.
- Latigazo cargado: mantener GOLPE y soltar; más alcance, ×2,6 de daño y arrastra al enemigo hacia Lía.
- Punta de la cadena: el golpe que entra con el extremo hace ×1,5 ("¡PUNTA!").
- Tiempo bala: tras un bloqueo perfecto y al rematar un jefe; el mundo pierde el color.
- Racha: cada golpe encadenado sin recibir daño sube el multiplicador de fichas (hasta ×2).
- Capa noir: grano de película, barras de cine en jefes y tiempo bala, pulso rojo con 1 vida.

## v1.3.0 — 15 novedades (`game/src/17_extras.js`, test `tests/extras.mjs`)
1. Tatuajes: cada jefe se tatúa en Lía (ventaja pasiva) y hay 4 combinaciones. Pausa → Tatuajes.
2. Decisiones: perdonar o rematar a los 5 jefes grandes. Rematar da fichas y daño; perdonar hace que te ayuden en El Fondo. Con 3 o más rematados llega el final de sangre (3 finales en total).
3. La ciudad recuerda: los barrios sin limpiar se llenan de matones élite y la luz cambia con cada capítulo.
4. Interrogatorios: un matón malherido se puede interrogar (amenazar, sobornar o mentir). Revela salas en el mapa o suelta fichas.
5. Modo detective: 12 pistas que solo se ven con la Mirada y un tablero de corcho con 4 casos.
6. Lluvia interactiva: charcos que reflejan a los enemigos y charcos con neón que dan chispazos cada 3 s.
7. Jefes que aprenden: a partir del 4.º golpe igual seguido, ese golpe hace solo el 30% del daño.
8. Casino: dados en la Bodega del Casino (T5), con 3 premios únicos, uno cada 3 victorias.
9. Persecuciones: el incendio de las Azoteas (S2) y la riada de las Cloacas (C2), con la cámara empujada.
10. Fotomatón: Pausa → Modo foto, con filtros Cómic, Noir y Sangre. En Android guarda en Pictures/MalaTinta.
11. Desafío del día: sala con la semilla de la fecha y 3 oleadas. Los tiempos se guardan solo en el dispositivo.
12. Música dinámica: la racha acelera el jazz y le añade capas.
13. Cómics: 6 historias de 4 viñetas que se desbloquean explorando y cerrando casos.
14. Nueva partida+: conserva vidas, tatuajes y premios; la noche es permanente y los enemigos son más duros.
15. Vibración: distinta para racha, punta, latigazo, parada perfecta y daño; se puede desactivar en Opciones.

## v1.4.0 — arma, esquiva, curación y menú nuevos
- Arma: la **máquina de tatuar**, una pistola de agujas de tinta. La munición se recarga sola al dejar de disparar. Dispara adelante, arriba o abajo; el disparo hacia abajo en el aire frena la caída y rebota en los pinchos.
- Mantener y soltar: **tatuaje**, un proyectil que atraviesa enemigos y los **marca**. Un enemigo marcado recibe ×1,6 y explota al morir, hiriendo a los cercanos.
- «A quemarropa»: disparar desde cerca hace ×1,5 (sustituye a la punta de la cadena).
- **Rodar** en vez de parar: rodada con invulnerabilidad; si coincide con el golpe es una esquiva perfecta y activa el tiempo bala.
- **Trago con botellas**: cada botella cura 2 vidas y se rellenan en las farolas. Los «cuencos» pasan a ser botellas extra.
- HUD nuevo con placas inclinadas (vida, munición, Mirada, botellas y fichas) y **menú principal moderno** con tarjetas y resumen de la partida.

## v1.5.0 — enemigos y jefes nuevos
- Enemigos (`19_rivales.js`), cada uno con su propia táctica:
  - **matón**: puñetazo con aviso, casi no retrocede;
  - **navajero**: esquiva tus agujas saltando y se lanza con la navaja;
  - **francotirador**: láser que te sigue, se fija y dispara, y luego cambia de sitio;
  - **escopetero**: tras una chapa que para los disparos de frente; asoma y dispara perdigones. El tatuaje cargado atraviesa la chapa;
  - **perros** y **ratas** en jauría;
  - **dron**: foco de luz; si te ve, da la alarma, los demás enemigos se alertan y dispara una ráfaga;
  - **molotov**: botellas incendiarias que dejan fuego en el suelo;
  - **bidón**: borracho que corre a explotar encima de ti; si le disparas de lejos, revienta y daña a los demás;
  - **cuervo**: cae en picado.
- Los 12 jefes tienen patrones nuevos (`19_jefes.js`). Casi todos tienen un momento de **punto débil**, marcado con una diana, en el que reciben más daño:
  - Bruno: barriles incendiarios, y se atonta si choca al embestir.
  - Rey de las Ratas: se esconde bajo el suelo, asoma debajo de ti y llama a sus ratas.
  - Padre Anselmo: agua bendita que quema y se teletransporta a tu espalda.
  - Gemelas: una apunta con láser mientras la otra cruza en tijera.
  - Mascarón: su boca abierta es el punto débil.
  - Tenazas: la grúa tira contenedores y la pinza se atasca si falla.
  - Vaquero de Neón: duelos al desenfundar y lazo alto o bajo.
  - Despiezador: invisible salvo con la Mirada; sus ganchos te arrastran.
  - Colgados: péndulos con sogas de luz.
  - Crupier: ruleta de casillas y un farol que solo rompe el tatuaje.
  - La Madre: rifle con mira, subasta y guardaespaldas.
  - Bestia: tentáculos, marea de tinta y mordisco.
- Herramientas comunes: láseres, caídas de cajas, órbitas y fuego (`G.R`). El piloto automático aprende a rodar ante los avisos.

## v1.5.1 — ajustes de control
- En táctil, el botón para hablar o usar aparece justo encima del joystick, resaltado, para pulsarlo con el mismo pulgar.
- Disparo más corto: 170 px de base y +35 por cada mejora de alcance (antes 300 + 60).
- Puntería asistida: la aguja se inclina hacia el enemigo que tienes delante. Así se alcanza a ratas, perros y otros enemigos bajos o un poco elevados.

## v1.6.0 — estilo cómic negro, sin Mirada
- **Sin Mirada**: se quitan el botón MIRAR, su barra y el «canto».
  - Los muros de **tinta viva** se disuelven con el tatuaje cargado (hace falta la habilidad «Tinta viva»).
  - Los andamios (antes ocultos) se ven siempre.
  - Las pistas se recogen sin Mirada.
  - Al Despiezador se le ve mientras está marcado.
- **Nuevo aspecto** (`22_tinta.js`):
  - cámara más cercana (×1,3);
  - mundo en siluetas de tinta negra, sin juntas de baldosa, con contorno de neón propio de cada distrito, rayado y ventanas iluminadas;
  - barreras nuevas: cinta policial, tablones clavados, persiana con candado y muro de tinta con tatuajes;
  - cristales rotos y alambre de espino en lugar de pinchos;
  - pasarelas de escalera de incendios;
  - trama de puntos en el fondo y viñeta de cómic.
- **Onomatopeyas** (¡BLAM!, ¡CRAC!, ¡BUUM!, ¡AGH!, ¡KO!), **bocadillos** sobre quien habla, cartelas amarillas de narrador y cartelas inclinadas al entrar en un distrito o empezar un jefe («VS»).
- **Lía rediseñada**: capucha roja bajo chaqueta de cuero con tachuelas, pañuelo de calavera, falda, mallas de rejilla y botas de plataforma. Ya no tiene coleta ni abrigo al viento.

## v1.7.0 — menú nuevo y ritmo más pausado
- Arreglado el cuelgue del menú: al abrir Opciones desde la portada sin partida cargada, el juego intentaba dibujar un escenario inexistente. Además hay una red de seguridad: cualquier menú abierto sin partida se dibuja sobre la portada.
- Menú principal con **pestañas** (JUGAR · MODOS · MÁS), tarjetas grandes y **Lía grande en una azotea** bajo un neón «TATTOO», que de vez en cuando dispara.
- Lía más lenta: corre a 160 (antes 205) y esprinta a ×1,25 (antes ×1,4).
- Enemigos más lentos: avanzan al 70 % y piensan algo más despacio; todas las balas enemigas van al 80 %; el francotirador ve a 400 (antes 560).
- **No se dispara hacia arriba** (solo hacia delante, y hacia abajo en el aire). El tatuaje cargado abre la tinta viva cercana aunque esté en el techo. Contra jefes, la puntería asistida se inclina algo más. La Bestia vuela más baja y tiene 1500 de vida.
