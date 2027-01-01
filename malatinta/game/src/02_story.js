// MALA TINTA — historia, diálogos y recuerdos de Teo (+18)
(function () {
'use strict';
const G = globalThis.G;
// Los identificadores internos (iru, tula, kesh...) son los del motor; los nombres y colores son los de Mala Tinta.
G.CHARS = {
  iru: { name: 'Lía', color: '#ff3d6e' },
  tula: { name: 'Rufo', color: '#e8c27a' },
  kesh: { name: 'La Perla', color: '#7fe3d0' },
  oyama: { name: 'La Madre', color: '#ffd24a' },
  mabu: { name: 'Sor Nieves', color: '#cfd6ff' },
  doa: { name: 'El Chispa', color: '#6ae4ff' },
  kayra: { name: 'La Bestia', color: '#b07aff' },
  teo: { name: 'Teo', color: '#9be86a' },
  voz: { name: '???', color: '#b07aff' },
  sys: { name: '', color: '#ffffff' }
};
G.AGE_NOTICE = '+18 · Violencia, sangre, lenguaje adulto, alcohol y drogas.';
G.PROLOGUE = [
  'AVISO +18 · Contiene violencia, sangre, lenguaje adulto, alcohol, drogas y temas de duelo y adicción.',
  'Puerto Carmín. Aquí no ha dejado de llover en cuarenta años.',
  'Bajo el muelle, algo enorme sangra una tinta negra que se mueve sola.',
  'La Madre la embotella y la vende. Tatúatela y serás más fuerte, más rápida, imparable.',
  'El precio: cada tatuaje te borra un recuerdo.',
  'Me llamo Lía Saavedra. Tatúo para vivir.',
  'Anoche sacaron a mi hermano Teo del agua. Llevaba un tatuaje que no recuerdo haberle hecho.',
  'Con mi firma.'
];
G.SCENES = {
  v1: [
    ['tula', 'Siéntate, Lía. Los de la Policía Portuaria ya se han ido. No van a mover un dedo.'],
    ['iru', 'Era un corazón atravesado por un puñal, Rufo. Con mis iniciales. Yo no se lo hice.'],
    ['tula', 'Toma. Un tarro de Tinta Viva. Se lo quité a un yonqui hace años y nunca me atreví a usarlo.'],
    ['tula', 'Cada tatuaje te dará algo. Y te quitará algo. Un recuerdo. No eliges cuál.'],
    ['iru', 'Pues empezamos por un ojo. En la palma. Quiero ver lo que esta ciudad esconde.'],
    ['tula', 'Con la MIRADA verás las marcas de tinta invisible de los contrabandistas. Caminos que nadie más ve.'],
    ['tula', 'Los hombres de La Madre se juntan en la Plaza de las Grúas, al este. Ve con cuidado, niña.']
  ],
  v3: [
    ['oyama', '¡Puerto Carmín! Anoche un chaval se ahogó en el Muelle Siete. Pasa. El mar cobra.'],
    ['oyama', 'Y yo también. Quien me debe, paga. Con dinero, con sangre o con memoria.'],
    ['voz', '...más... tinta...'],
    ['iru', '¿Quién ha dicho eso? Viene... de debajo del muelle.'],
    ['kesh', 'Shh, cariño. Soy La Perla, del Remolcador. Tu hermano me debía tres copas y una sonrisa.'],
    ['kesh', 'Esa noche, doce hombres de La Madre estaban en el muelle. La Docena. Empieza por Bruno, el del Almacén de Barriles.'],
    ['kesh', 'Y si traes fichas, te vendo lo que necesites. Aquí siempre hay trato para ti.']
  ],
  badajo_in: [['sys', 'Un barril de doscientos litros rueda solo. Dentro, alguien se ríe.'], ['iru', '¿Bruno? Mi hermano debía dinero. ¿Por eso lo matasteis?']],
  badajo_out: [['sys', 'Bruno escupe un diente: «Nosotros no lo tocamos, muñeca. Ya estaba tatuado cuando llegamos.»'], ['iru', 'Golondrina. Me arde el cuello...'], ['iru', 'Teníamos un perro. ¿Cómo se llamaba? ...No me acuerdo.']],
  c3: [
    ['mabu', 'Bienvenida a mi clínica, hija. Aquí abajo curamos lo que La Madre rompe arriba.'],
    ['mabu', 'La Tinta Viva no es tinta. Es lo que sangra la cosa del fondo del puerto. Ella la corta y se la vende a los chavales.'],
    ['mabu', 'Una semana son invencibles. Luego no recuerdan ni a su madre. La de verdad.'],
    ['mabu', 'Tu hermano venía aquí, Lía. A temblar en esa camilla.'],
    ['iru', 'Mentira. Teo no se metía nada.'],
    ['mabu', 'El Padre Anselmo vigila la Capilla Ahogada, más abajo. Bendice los sacos antes de tirarlos al agua.']
  ],
  pastor_in: [['sys', 'Un cura con la sotana empapada bendice un saco que gotea. Levanta la vista.']],
  pastor_out: [['sys', 'Anselmo, de rodillas: «Tu hermano se confesó aquí. Dijo que La Aguja le haría el último.»'], ['iru', '¿El último qué? ¡¿El último qué?!'], ['iru', 'Estrella náutica. Ya puedo saltar en el aire... ¿Qué canción me cantaba mamá? Se ha ido.']],
  j2: [
    ['kesh', 'Bebe algo, cariño, que tiemblas. El Remolcador nunca cierra.'],
    ['kesh', 'Las Gemelas Garfio cosen a los chivatos dentro de las velas del astillero. Las dos a la vez.'],
    ['kesh', 'Y el Mascarón de la proa... ese no es humano. Era la mascota de La Madre. Ahora es su perro guardián.']
  ],
  hermanas_in: [['sys', 'Dos navajas silban a la vez. Las Gemelas Garfio sonríen con los mismos dientes de oro.']],
  reina_in: [['voz', 'Otra niña con tinta en la piel. ¿Cuánto te queda de ti, cariño?']],
  reina_out: [['voz', 'La tinta no da poder, niña. Lo presta. Y cobra en recuerdos.'], ['iru', 'Cabo de amarre. Ya llego a las argollas.'], ['iru', '¿Cuándo era el cumpleaños de Teo? ...Joder. ¿Cuándo era?']],
  s4: [
    ['doa', 'Aquí Radio Chispa, emitiendo desde el tejado más alto de esta ciudad podrida.'],
    ['doa', 'Lía Saavedra. Media ciudad te busca y la otra media apuesta por cuánto duras.'],
    ['doa', 'Esa noche la cámara del Hotel Ovidia grabó el muelle entero. La cinta sigue dentro del cartel.'],
    ['doa', 'Pero el vaquero de neón... se ha despertado. Lleva veinte años encendido. Y tiene hambre.']
  ],
  pata_in: [['sys', 'El vaquero del cartel arranca las botas de la azotea. Chisporrotea. Te apunta con el dedo.']],
  pata_out: [['sys', 'Entre los tubos rotos, un trozo de cinta: Teo en el muelle. Una mujer le sujeta el brazo con una máquina de tatuar.'], ['iru', 'Ancla. Ya puedo reventar suelos podridos...'], ['iru', 'Esa mujer lleva mi chaqueta.']],
  e4: [
    ['kesh', 'Cámara de mi primo. Aquí nadie pregunta. Aquí es donde La Madre fabrica la tinta.'],
    ['kesh', 'La desangran de esa cosa, la cortan con sangre de cerdo y la embotellan en el Matadero.'],
    ['kesh', 'Si sigues tatuándote, Lía, al final del camino no vas a quedar tú.'],
    ['iru', 'Me queda lo justo para recordar por qué hago esto. Con eso me basta.']
  ],
  e8: [
    ['sys', 'Una taquilla con un nombre rayado: TEO. Dentro, un cuaderno lleno de dibujos. Todos son diseños tuyos.'],
    ['teo', '«Le debo treinta mil a La Madre. Si Lía me hace el corazón con la tinta buena, aguanto la paliza. Mañana se lo pido.»'],
    ['iru', 'Me acuerdo. Vino al estudio llorando. Le dije que no. Insistió. Y se lo hice.'],
    ['iru', 'Con la tinta buena. Murió esa noche.'],
    ['kayra', 'Y tú viniste a mí. Me pediste que te lo borrara. Fue tu primer tatuaje. El ojo.']
  ],
  coro_in: [['sys', 'En la cámara siete cuelgan veinte ganchos. Lo que cuelga de ellos no es ganado. Y se mueve.']],
  coro_out: [['kayra', 'Eran los que más tinta compraron. Ya no recuerdan ni cómo morir.'], ['iru', 'Mi Mirada... arde distinta. Más hondo.'], ['kayra', 'La tinta seca que sella el Casino ya no te detiene. Ella te espera arriba.']],
  centinela_in: [['sys', 'El crupier baraja sin mirar. «La casa siempre cobra, señorita. ¿Jugamos?»']],
  oyama_in: [
    ['oyama', '¿Vienes a vengarle? Qué tierno. ¿Sabes quién le hizo el último tatuaje, cariño?'],
    ['oyama', 'Tu firma. Tu aguja. Mi tinta. Yo solo la vendí.'],
    ['oyama', 'Y luego viniste llorando a mi Bestia para que te lo borrara. Todos queréis olvidar algo.'],
    ['iru', 'Cállate.'],
    ['oyama', 'Hazme callar, Aguja.']
  ],
  oyama_out: [
    ['oyama', 'Si matas a la Bestia, la tinta se seca. Doscientas mil personas viven de ella. ¿Vas a dejarlas sin olvido?'],
    ['sys', 'La Madre se lanza por el hueco del montacargas con su última botella, hacia El Fondo.'],
    ['iru', 'Corazón y puñal. El tatuaje de Teo, ahora en mi pecho. Abre la compuerta.'],
    ['iru', 'Antes tengo que ver la Cámara 9. Necesito saberlo todo.']
  ],
  k1: [
    ['kayra', 'Ella está en mí. Bebiéndome. Si me matas, todos recordarán lo que la tinta les quitó.'],
    ['kayra', 'Tú también. Cada noche. Cada detalle. Para siempre.'],
    ['iru', 'Entonces que duela.']
  ],
  campana_in: [['oyama', '¡Mírame, Lía! ¡Soy la tinta! ¡Soy el puerto!'], ['sys', 'LA BESTIA DEL FONDO — La Madre, fundida con lo que sangra bajo Puerto Carmín.']],
  campana_p2: [['oyama', 'Todo el mundo quiere olvidar algo. Yo solo se lo vendo.']],
  campana_p3: [['oyama', 'Tú también... querías olvidar...']]
};
G.BOSS_TITLES = {
  badajo: ['BRUNO EL BARRIL', 'Cobrador de La Madre. Rueda, aplasta, cobra'],
  grillo: ['EL REY DE LAS RATAS', 'Un nudo de ratas con corona de chapas'],
  pastor: ['EL PADRE ANSELMO', 'Bendice los sacos antes de tirarlos al agua'],
  hermanas: ['LAS GEMELAS GARFIO', 'Dos navajas, un solo odio'],
  reina: ['EL MASCARÓN', 'La mujer de madera de la proa. Tiene hambre'],
  cangrejo: ['TENAZAS', 'Contrabandista con brazos de grúa'],
  pata: ['EL VAQUERO DE NEÓN', 'Veinte años encendido sobre el Hotel Ovidia'],
  anguila: ['EL DESPIEZADOR', 'Solo tu Mirada lo delata'],
  coro: ['LOS COLGADOS', 'Lo que cuelga en la cámara siete no es ganado'],
  centinela: ['EL CRUPIER', 'Reparte cartas. Y cuchilladas'],
  oyama: ['LA MADRE', 'Ovidia Lázaro, dueña de Puerto Carmín'],
  campana: ['LA BESTIA DEL FONDO', 'Lo que sangra bajo el puerto']
};
// 20 recuerdos de Teo que la tinta te quitó. Recuperar 16 desbloquea el verdadero final.
G.ECHOES = [
  ['Recuerdo: el perro', 'Se llamaba Café. Teo lo sacó de una caja en el muelle. Dormía en mis botas.'],
  ['Recuerdo: la canción', 'Mamá nos cantaba «Marinero de luces» cuando había tormenta. Teo la tarareaba desafinando.'],
  ['Recuerdo: el faro', 'Subíamos al faro apagado a ver los barcos de La Madre. Teo decía que un día los hundiría todos.'],
  ['Recuerdo: la cicatriz', 'Teo se partió la ceja a los nueve, saltando de una grúa. No lloró. Yo sí.'],
  ['Recuerdo: el primer tatuaje', 'Le tatué una golondrina a los dieciocho. Torcida. Le encantaba.'],
  ['Recuerdo: la deuda', 'Teo empezó a llegar tarde. A no mirarme a los ojos. Yo pensé que era una chica.'],
  ['Recuerdo: el cumpleaños', 'Catorce de marzo. Siempre pedía tarta de limón y siempre se quejaba de que estaba ácida.'],
  ['Recuerdo: la promesa', '«Cuando tenga pasta, te compro un estudio de verdad, Lía. Con ventana al mar.»'],
  ['Recuerdo: mamá', 'El día del entierro de mamá, Teo me agarró la mano y no la soltó en tres horas.'],
  ['Recuerdo: la pelea', 'Le grité que era igual que papá. Se fue sin cerrar la puerta. Fue lo último que le dije en un mes.'],
  ['Recuerdo: la radio', 'Teo llamaba a Radio Chispa para pedir canciones con nombre falso. Siempre la misma.'],
  ['Recuerdo: las manos', 'Teo tenía las manos de papá. Grandes. Temblaban cuando le faltaba.'],
  ['Recuerdo: el temblor', 'La primera vez que lo vi temblar, me dijo que era frío. En agosto.'],
  ['Recuerdo: la súplica', '«Solo uno, Lía. Con la tinta buena. Si me pegan, aguanto. Por favor.»'],
  ['Recuerdo: el no', 'Le dije que no tres veces. A la cuarta, cogí la máquina.'],
  ['Recuerdo: el corazón', 'Le dibujé el corazón y el puñal. Le firmé el pecho: L.S. Me dijo «gracias, hermanita».'],
  ['Recuerdo: la noche', 'Se fue al muelle silbando «Marinero de luces». A las tres, sonó el teléfono.'],
  ['Recuerdo: el ojo', 'Bajé al Fondo con la botella de Rufo. Le pedí a la Bestia que me lo quitara todo. Me lo quitó.'],
  ['Recuerdo: La Madre', 'Ovidia Lázaro también tuvo un hermano. Lo mató la primera tinta. Desde entonces, la vende.'],
  ['Recuerdo: la risa', 'Teo se reía con la boca abierta, como un crío. Es lo que más miedo me da olvidar.']
];
G.ENDINGS = {
  sangre: [
    'Lía no perdonó a nadie. Ni a La Madre, ni a sí misma.',
    'El Casino Ovidia cambió de dueña esa misma noche.',
    'Las fichas ahora llevan un corazón atravesado por un puñal.',
    'Rufo dejó de venir a La Aguja. Sor Nieves dejó de rezar por ella.',
    'La tinta sigue bajando al Fondo. Ahora la vende ella.',
    'FINAL DE SANGRE — la ciudad tiene nueva Madre.'
  ],
  normal: [
    'Lía cogió la última botella de La Madre. Le temblaban las manos. Igual que a Teo.',
    '—No quiero acordarme —dijo. Y se tatuó el último.',
    'La Bestia calló. Puerto Carmín siguió bebiendo tinta, ahora de otras manos.',
    'En el estudio La Aguja, una mujer con un ojo en la palma tatúa a los chavales del muelle.',
    'No recuerda a nadie llamado Teo.',
    'FIN — Recupera los recuerdos de Teo para descubrir el verdadero final.'
  ],
  true: [
    'Lía rompió la última botella contra el suelo de El Fondo.',
    'La tinta se secó en toda la ciudad. Los tatuajes se apagaron. Doscientas mil personas recordaron a la vez.',
    'Y Lía lo recordó todo: el perro Café, la canción de mamá, la tarta de limón, el «gracias, hermanita».',
    'Dolía exactamente lo que tenía que doler.',
    'Al amanecer dejó de llover en Puerto Carmín por primera vez en cuarenta años.',
    'Lía se hizo un último tatuaje, con tinta normal, en la muñeca: TEO.',
    'VERDADERO FIN — Hay cosas que no se borran. Se cargan.'
  ]
};
G.SHOP = [
  { id: 'dmg', name: 'Cadena templada', desc: '+30% de daño', cost: [60, 160, 320], max: 3 },
  { id: 'hp', name: 'Chaqueta de cuero', desc: '+1 vida máxima', cost: [120, 260], max: 2 },
  { id: 'echo', name: 'Colirio de tinta', desc: 'La Mirada revela el doble de tiempo', cost: [90], max: 1 },
  { id: 'parry', name: 'Nudillos de latón', desc: 'Ventana de parada más amplia', cost: [140], max: 1 },
  { id: 'heal', name: 'Petaca de whisky', desc: 'Curar es más rápido', cost: [110], max: 1 }
];
})();
