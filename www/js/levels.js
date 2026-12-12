// Tokens del mapa:
//  .    vacío (el vacío del sueño)
//  tXr  memoria suelta, forma X (I L T X), rotación r (0-3) — se desordena al empezar
//  fXr  memoria anclada (no gira)
//  sDr  entrada del archivista      eDr  puerta del despertar
//  oXr  memoria flotante (cae con la gravedad)
//  bXr  bucle temporal (gira solo a cada acción mientras el tiempo fluye)
//  k    incongruencia: objeto fuera de lugar (cae con la gravedad y estorba)
//  w    niebla densa (inmóvil)

export const CHAPTERS = [
  {
    id: 'lucia',
    dreamer: 'Lucía',
    age: '8 años',
    title: 'La tormenta',
    palette: { a: '#5a7bd8', b: '#9fc3ff', glow: '#ffd27a' },
    icons: ['🌧️', '🚲', '☂️', '🌻', '🐞', '🪁'],
    oddity: '🐟',
    intro: 'Lucía duerme con la luz encendida. Esta noche sueña con la tormenta del verano en que perdió su bicicleta roja. Une sus recuerdos antes de que un trueno la despierte asustada.',
    outro: 'Lucía se despierta despacio. Fuera llueve, pero ya no da miedo.',
    levels: [
      {
        id: '1-1', name: 'El patio de la abuela', rules: [], seed: 11, calm: 150,
        tip: 'Toca un recuerdo para girarlo. Conecta la linterna del archivista con la puerta del despertar.',
        memory: 'El patio olía a tierra mojada y a pan recién hecho.',
        map: [
          '.   sD2 .   tL1 .',
          '.   tI0 .   .   .',
          '.   tL0 tI1 tL2 .',
          '.   tT0 .   tI0 .',
          '.   .   .   eD0 .',
        ],
      },
      {
        id: '1-2', name: 'La bicicleta roja', rules: [], seed: 5, calm: 140,
        tip: 'Cada acción calma o inquieta al soñador. Si su estabilidad llega a cero, se despierta de golpe.',
        memory: 'La bicicleta roja quedó apoyada en la valla, con el timbre lleno de lluvia.',
        map: [
          'sD1 tI1 tL2 .   .  ',
          '.   tT0 tI0 tL1 .  ',
          '.   .   tL0 tI1 tL2',
          'tX0 .   .   .   tI0',
          '.   .   tL1 tI1 tL3',
          '.   .   eD0 .   .  ',
        ],
      },
      {
        id: '1-3', name: 'Truenos lejanos', rules: [], seed: 23, calm: 130,
        tip: 'Las memorias con ancla dorada no se pueden girar. La niebla densa no deja pasar.',
        memory: 'Contaba los segundos entre el rayo y el trueno: uno, dos, tres… cada vez más lejos.',
        map: [
          'w   .   .   sD2 .  ',
          '.   tL1 tI1 tL3 w  ',
          'w   tI0 w   tT0 .  ',
          '.   fL0 tT1 tI1 tL2',
          '.   tL0 w   .   tI0',
          '.   .   .   .   eD0',
        ],
      },
      {
        id: '1-4', name: 'El paraguas amarillo', rules: [], seed: 41, calm: 140,
        tip: 'Si te equivocas, puedes deshacer, pero el soñador lo nota.',
        memory: 'Papá abrió el paraguas amarillo y dijo: «Mientras estemos debajo, la tormenta no cuenta».',
        map: [
          'tL0 tI0 w   tT0 .   sD2',
          '.   tL2 .   tI1 w   tI0',
          'w   tT2 tL1 tI1 tI1 tL3',
          'tX0 .   tI0 w   tL1 .  ',
          'tL1 tI1 tL3 tT0 tI0 .  ',
          'tI0 w   .   .   tL2 .  ',
          'tL0 tI1 eD3 .   .   .  ',
        ],
      },
    ],
  },
  {
    id: 'tomas',
    dreamer: 'Tomás',
    age: '34 años',
    title: 'El concierto',
    palette: { a: '#8a5ad8', b: '#e0b3ff', glow: '#7af0ff' },
    icons: ['🎵', '🎻', '🎼', '🎭', '🥁', '🎺'],
    oddity: '🎹',
    intro: 'Mañana Tomás toca frente a mil personas. En su sueño las notas se han escapado del pentagrama y hay pianos flotando donde no deberían. Cambia la gravedad del sueño para devolver cada cosa a su sitio.',
    outro: 'Tomás abre los ojos con una melodía en la cabeza. Hoy va a salir bien.',
    levels: [
      {
        id: '2-1', name: 'Notas que flotan', rules: ['gravedad'], gravity: 'up', seed: 3, calm: 130,
        tip: 'Las memorias flotantes obedecen a la gravedad del sueño. Usa el control de gravedad para hacerlas caer.',
        memory: 'La primera canción que aprendió tenía solo tres notas, y las tocaba con un dedo.',
        map: [
          '.   .   .   w   .  ',
          '.   .   .   oI1 .  ',
          'sD2 .   .   .   .  ',
          'tI0 .   .   .   .  ',
          'tL0 tI1 tI1 .   tL2',
          '.   .   .   w   eD0',
        ],
      },
      {
        id: '2-2', name: 'Un piano en el cielo', rules: ['gravedad4'], seed: 8, calm: 130,
        tip: 'Un piano fuera de lugar bloquea el camino. Ahora la gravedad puede apuntar a los cuatro lados: muévelo antes de colocar la nota.',
        memory: 'El piano del colegio tenía una tecla que nunca sonaba. Él la tocaba igual.',
        map: [
          'sD1 tI1 tI1 tL2 .  ',
          'w   w   .   tI0 .  ',
          '.   .   oI1 tI0 .  ',
          'w   tL1 k   tL3 .  ',
          '.   tI0 w   .   .  ',
          '.   eD0 .   .   .  ',
        ],
      },
      {
        id: '2-3', name: 'Partituras al revés', rules: ['gravedad4'], seed: 4, calm: 140,
        tip: 'El orden importa: inclinar el sueño a la izquierda y luego abajo no es lo mismo que al revés.',
        memory: 'Una vez leyó la partitura al revés y descubrió que también sonaba bonita.',
        map: [
          'sD1 fI1 tL2 .   w   .  ',
          '.   oI0 .   k   .   w  ',
          '.   w   tL0 tI1 .   .  ',
          '.   .   w   .   fI0 .  ',
          '.   .   w   w   tI0 .  ',
          '.   .   .   w   eD0 oL2',
        ],
      },
      {
        id: '2-4', name: 'El teatro vacío', rules: ['gravedad4'], seed: 9, calm: 150,
        tip: 'Si te atascas, la pista muestra el siguiente paso, pero inquieta un poco al soñador.',
        memory: 'En el teatro vacío, su voz rebotaba en las butacas como si alguien contestara.',
        map: [
          'w   .   .   w   .   sD2',
          '.   .   .   .   .   fI0',
          'w   .   tL1 fI1 .   tL3',
          '.   oI1 tI0 .   w   .  ',
          '.   k   .   .   w   .  ',
          '.   w   tL0 fI1 eD3 .  ',
          'oI0 .   w   .   w   .  ',
        ],
      },
      {
        id: '2-5', name: 'Aplausos', rules: ['gravedad4'], seed: 12, calm: 160,
        tip: 'Tres recuerdos flotan a la vez. Imagina dónde caerá cada uno antes de inclinar el sueño.',
        memory: 'Al terminar no oyó los aplausos: solo su corazón, que por fin iba despacio.',
        map: [
          '.   .   .   w   eD2 .  ',
          'w   oL1 .   .   fI0 w  ',
          '.   w   .   tI1 .   .  ',
          'oI1 .   tI0 .   .   w  ',
          'tL1 .   tL3 .   .   .  ',
          'fI0 w   w   .   .   .  ',
          'sD0 .   w   oL3 k   .  ',
        ],
      },
    ],
  },
  {
    id: 'elena',
    dreamer: 'Elena',
    age: '81 años',
    title: 'La cocina de 1962',
    palette: { a: '#c97a4a', b: '#ffd9a8', glow: '#fff1b8' },
    icons: ['☕', '🍞', '📻', '🌿', '🧶', '🍋'],
    oddity: '🫖',
    intro: 'Despierta, Elena olvida dónde deja las llaves. Dormida, vuelve a su cocina de 1962, donde los relojes giran en bucle. Ordena el tiempo para que pueda despertar recordando.',
    outro: 'Elena se despierta sonriendo. Por un momento, la cocina huele igual que entonces.',
    levels: [
      {
        id: '3-1', name: 'El reloj de la cocina', rules: [], seed: 2, calm: 130,
        tip: 'Los bucles temporales giran solos con cada acción que haces. Planea tus movimientos para que estén alineados al final.',
        memory: 'El reloj de la cocina adelantaba diez minutos. Nadie lo arregló nunca, a propósito.',
        map: [
          '.   sD2 .   .   .  ',
          '.   tI0 .   .   .  ',
          '.   tL0 bI0 tL2 .  ',
          'w   .   .   tI0 .  ',
          '.   .   tL1 tL3 .  ',
          '.   .   eD0 .   .  ',
        ],
      },
      {
        id: '3-2', name: 'El instante quieto', rules: ['gravedad', 'tiempo'], gravity: 'up', scramble: false, calm: 110,
        tip: 'Detén el tiempo: los bucles se congelan, pero tampoco podrás girar memorias. La gravedad sigue funcionando.',
        memory: 'Su madre cantaba mientras amasaba. Elena se quedaba quieta para no interrumpirla.',
        map: [
          'sD2 .   .   w   oL2',
          'fI0 .   .   .   .  ',
          'fL0 bI1 fL2 .   .  ',
          'w   .   fL0 fI1 .  ',
          '.   .   .   .   fI0',
          '.   .   .   .   eD0',
        ],
      },
      {
        id: '3-3', name: 'La receta perdida', rules: [], seed: 6, calm: 150,
        tip: 'Dos bucles giran a la vez, pero no al mismo ritmo. Usa memorias que no necesitas para “esperar”.',
        memory: 'La receta nunca estuvo escrita: una pizca de canela, y cantar mientras se hornea.',
        map: [
          'sD1 fI1 bL0 .   .  ',
          '.   tT0 tI0 w   .  ',
          'w   .   tL0 bI1 tL2',
          '.   fL2 w   .   fI0',
          '.   .   tL1 fI1 tL3',
          '.   .   eD0 .   .  ',
        ],
      },
      {
        id: '3-4', name: 'Dos relojes', rules: ['gravedad', 'tiempo'], gravity: 'up', seed: 14, calm: 150,
        tip: 'Gira cuando el tiempo fluye; detenlo para mover memorias sin que los relojes avancen.',
        memory: 'Había dos relojes en la casa: uno para su madre y otro para ella. Nunca marcaban la misma hora.',
        map: [
          'sD2 .   oI0 .   .   .  ',
          'fI0 .   .   .   w   .  ',
          'tL0 bL0 .   w   .   .  ',
          'w   tI0 .   .   .   .  ',
          '.   tL0 .   bI1 tL2 .  ',
          '.   .   w   .   eD0 .  ',
        ],
      },
      {
        id: '3-5', name: 'Buenos días, Elena', rules: ['gravedad4', 'tiempo'], seed: 18, calm: 170,
        tip: 'Todo lo que has aprendido, a la vez. Respira: el sueño espera mientras piensas, pero no para siempre.',
        memory: '«Buenos días, Elena», decía la radio. Y ella contestaba, aunque la radio no la oyera.',
        map: [
          '.   w   sD2 .   .   .  ',
          'k   .   fI0 .   .   .  ',
          'w   .   .   bI0 tL2 .  ',
          '.   w   .   .   fI0 w  ',
          '.   .   oL0 w   .   .  ',
          '.   w   tL1 fI1 tL3 .  ',
          '.   w   eD0 .   .   oI0',
        ],
      },
    ],
  },
];

export const ALL_LEVELS = CHAPTERS.flatMap((ch, ci) => ch.levels.map((lv, li) => ({ ...lv, chapter: ci, index: li })));
