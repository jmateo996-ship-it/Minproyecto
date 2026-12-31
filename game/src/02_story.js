// ECO DE SAL — historia, diálogos y ecos perdidos
(function () {
'use strict';
const G = globalThis.G;

G.CHARS = {
  iru: { name: 'Iru', color: '#5fe0d0' },
  tula: { name: 'Maestra Tula', color: '#ffb35c' },
  kesh: { name: 'Kesh', color: '#9be86a' },
  oyama: { name: 'Archicampanera Oyamá', color: '#ffd36b' },
  mabu: { name: 'Mabu, anciana Sorda', color: '#c7b8ff' },
  doa: { name: 'Doa la caravanera', color: '#7fd0ff' },
  kayra: { name: 'Kayra', color: '#ff8ad0' },
  voz: { name: '???', color: '#ff8ad0' },
  sys: { name: '', color: '#ffffff' }
};

G.PROLOGUE = [
  'Hace mil años, el mundo entero se volvió sal.',
  'Sobre el caparazón de Kayra, un coloso que jamás se detiene, se alzó Velasal: la última ciudad.',
  'Las Campaneras guían sus pasos con la Gran Campana. Si Kayra se detiene, la Tormenta Blanca nos convierte en estatuas.',
  'Me llamo Iru. Nací sin ojos que vean. Pero oigo cómo el mundo rebota.',
  'Esta noche, la Gran Campana se ha roto.',
  'Y por primera vez en mil años... Kayra se ha parado.'
];

G.SCENES = {
  v1: [
    ['tula', '¡Iru! ¿Lo has oído? No ha sido un trueno... ha sido la Campana.'],
    ['iru', 'El suelo ya no se mece, maestra. Kayra se ha detenido.'],
    ['tula', 'Si no vuelve a caminar, la Tormenta Blanca nos alcanzará. Coge tu bastón.'],
    ['tula', 'Golpea el aire con tu ECO. El sonido te dibujará lo que el silencio esconde.'],
    ['tula', 'Ve a la Plaza, al este. La Archicampanera Oyamá reunirá a todos.']
  ],
  v3: [
    ['oyama', '¡Pueblo de Velasal! La Gran Campana no se rompió sola.'],
    ['oyama', 'Los Sordos de las Costillas la sabotearon. Siempre han odiado su canto.'],
    ['oyama', 'Recuperaremos el badajo y fundiremos una campana nueva. Kayra volverá a caminar.'],
    ['voz', '...duele...'],
    ['iru', '¿Quién ha dicho eso? Nadie más lo ha oído...'],
    ['kesh', '(Kesh te toma la mano y dibuja signos en tu palma) No fuimos nosotros.'],
    ['kesh', '(signos) Soy Kesh. Los Sordos sentimos lo que vosotros no oís. Algo se ha soltado en el Taller, bajo la Calle de los Badajos.'],
    ['kesh', '(signos) Si me traes sal, te afino el bastón. Aquí siempre habrá trueque para ti.']
  ],
  badajo_in: [['iru', '¡El badajo de la Gran Campana... se mueve solo!']],
  badajo_out: [['voz', 'Ese hierro... me golpeó durante mil años.'], ['iru', 'Otra vez esa voz. Viene... de debajo de mis pies.'], ['iru', 'Con este impulso podré romper el cristal ámbar del oeste y bajar al Pozo de Ecos. Las Costillas están ahí abajo.']],
  c3: [
    ['mabu', '(signos, a través de Kesh) Tus pies tiemblan, niña campanera. Es Kayra. Siempre ha temblado.'],
    ['mabu', '(signos) Con cada tañido de vuestra campana, Kayra se encoge de dolor. Nosotros lo sentimos en los huesos.'],
    ['mabu', '(signos) Por eso nos dejaron sordos. Agujas de sal en los oídos, para que nadie la escuchara.'],
    ['mabu', '(signos) El Pastor de Polvo guarda el fondo de las Costillas. Antes era uno de los nuestros.'],
    ['iru', 'Entonces la Campana... no guía a Kayra. La castiga.']
  ],
  pastor_in: [['sys', 'Una figura de polvo se alza entre los huesos, apoyada en un cayado de costilla.']],
  pastor_out: [['voz', 'Él cuidaba de mis crías de hueso... cuando aún soñaba con tenerlas.'], ['iru', '¿Crías? ¿Kayra... está esperando algo?'], ['iru', 'Con este salto podré subir a las Azoteas, sobre la Plaza. Desde allí se llega a los jardines del caparazón.']],
  j2: [
    ['kesh', '(signos) ¡Iru! Subí por las enredaderas. Aquí arriba el caparazón está lleno de cicatrices.'],
    ['kesh', '(signos) Los jardines solo crecen donde Kayra está herida. Mira cuántos hay.'],
    ['kesh', '(signos) La Reina Liquen se come las heridas. Dicen que sabe lo que hizo el Consejo.']
  ],
  hermanas_in: [['sys', 'Dos campanas cantan a la vez, en tonos que se odian.']],
  reina_in: [['voz', '¿Una campanera aquí? ¿Vienes a apretar la cadena, niña?']],
  reina_out: [['voz', 'La campana... no guía. Encadena. Y tú... tú hueles a ella. A Kayra.'], ['iru', '¿Qué significa eso?'], ['iru', 'Ahora puedo romper suelos agrietados. El del Mercado Silencioso lleva fuera del coloso...']],
  s4: [
    ['doa', 'Vaya, una campanera fuera de las murallas. Bienvenida al fin del mundo.'],
    ['doa', 'Llevo veinte años siguiendo a Kayra con mi caravana. Y te diré un secreto: ahí fuera no hay nada.'],
    ['doa', 'Mil años andando y el horizonte sigue blanco. Kayra no va a ninguna parte. Solo huye del dolor.'],
    ['doa', 'Algo enorme se ha agarrado a su tobillo. Desde entonces, cojea. Ten cuidado ahí abajo.']
  ],
  pata_in: [['sys', 'La arena se abre. Algo ciego y hambriento muerde el tobillo del coloso.']],
  pata_out: [['voz', 'Quiero... detenerme. Ella va a nacer, Iru.'], ['iru', '¡Sabes mi nombre! ¿Quién eres?'], ['kayra', 'Soy quien te lleva. Entra en mí. Por la garganta.']],
  e4: [
    ['kesh', '(signos) Estamos dentro de ella. ¿Lo sientes? Late cada vez más despacio.'],
    ['kesh', '(signos) Si su corazón se para, la tormenta nos enterrará. Pero si la campana vuelve... ella sufrirá mil años más.'],
    ['iru', 'Tiene que haber otro camino, Kesh.']
  ],
  e8: [
    ['sys', 'En el centro de la cámara, un huevo de sal del tamaño de una casa late débilmente.'],
    ['kayra', 'Aquí te encontraron, Iru. Envuelta en mi eco, hace diecisiete años.'],
    ['kayra', 'Te di mis oídos porque nadie quería escucharme. Por eso tus ojos no ven: miran hacia dentro.'],
    ['iru', 'Yo... soy tu voz.'],
    ['kayra', 'Eres la única que puede preguntármelo. Adónde quiero ir.']
  ],
  coro_in: [['sys', 'Tres máscaras cantan en la oscuridad: las campaneras que Kayra se tragó al caer.']],
  coro_out: [['kayra', 'Descansad, hermanas. Ya no hay que tocar.'], ['iru', 'Mi eco... resuena distinto. Más hondo.'], ['kayra', 'La Sal Viva que sella la Torre del Consejo, sobre las Azoteas, ya no te detendrá. Allí guardan la verdad.']],
  centinela_in: [['sys', 'Una armadura sin boca bloquea la escalera. No oye. No duda.']],
  oyama_in: [
    ['oyama', '¿Así que lo sabes? Bien. La Campana no guía, niña. ARRASTRA.'],
    ['oyama', 'Sin dolor, Kayra se tumbaría a poner su huevo y la tormenta nos enterraría a todos.'],
    ['oyama', 'Necesito un badajo nuevo. Alguien que lleve su voz dentro. Tú.'],
    ['iru', 'No voy a ser tu badajo.']
  ],
  oyama_out: [
    ['oyama', 'No... ¡no dejaré que se pare! ¡Mil años de Velasal no acabarán por compasión!'],
    ['sys', 'Oyamá se arroja con los fragmentos de la Campana al pozo que lleva al Corazón de Kayra.'],
    ['iru', 'Va a fundirlos con su latido... Tengo que bajar. Al Útero.']
  ],
  k1: [
    ['kayra', 'Está en mi corazón. Con los pedazos. Si los funde con mi latido, caminaré hasta morir.'],
    ['kayra', 'Y mi hija nunca nacerá.'],
    ['iru', 'Entonces sonaremos juntas. Una última vez.']
  ],
  campana_in: [['oyama', '¡Mírame, Iru! ¡Soy la Campana! ¡Soy el camino!'], ['sys', 'LA CAMPANA ROTA — Oyamá, fundida con mil años de dolor.']],
  campana_p2: [['oyama', '¡Todavía puedo sonar!']],
  campana_p3: [['oyama', 'Solo... quería salvarlos...']]
};

G.BOSS_TITLES = {
  badajo: ['EL BADAJO DESBOCADO', 'Hierro que recuerda cada golpe'],
  grillo: ['GRILLO CARCELERO', 'Guardián de las jaulas de hueso'],
  pastor: ['EL PASTOR DE POLVO', 'Lo que queda de quien escuchó demasiado'],
  hermanas: ['LAS HERMANAS TAÑEDORAS', 'Dos tonos, un odio'],
  reina: ['LA REINA LIQUEN', 'Raíz que bebe del caparazón'],
  cangrejo: ['CANGREJO RELICARIO', 'Coraza de mil reliquias'],
  pata: ['PATA CIEGA', 'Parásito del tobillo eterno'],
  anguila: ['ANGUILA DE VIDRIO', 'Solo el eco la delata'],
  coro: ['EL CORO', 'Las campaneras tragadas'],
  centinela: ['EL CENTINELA MUDO', 'Ni oye ni perdona'],
  oyama: ['ARCHICAMPANERA OYAMÁ', 'Guardiana de Velasal'],
  campana: ['LA CAMPANA ROTA', 'Mil años de dolor fundidos']
};

G.ECHOES = [
  ['Diario de una fundidora', 'La campana suena mejor cuando el coloso gime. El Consejo dice que es casualidad. Yo ya no duermo.'],
  ['Niño sin nombre', 'Mamá dice que no hay que pegar la oreja al suelo. Yo lo hice. Algo lloraba allí abajo.'],
  ['Placa del mirador', 'Desde aquí se ve el horizonte. Siempre el mismo. Siempre blanco.'],
  ['Mabu', 'Nos quitaron el oído con agujas de sal para que no escucháramos a Kayra. Pero los pies no se pueden coser.'],
  ['El Pastor, antes del polvo', 'Las crías de hueso dejaron de crecer. Kayra no tiene tiempo de criar mientras camina.'],
  ['Inscripción en una tumba', 'Aquí yace quien se negó a tocar.'],
  ['Una jardinera', 'El liquen solo crece donde el caparazón está herido. Este jardín es una cicatriz.'],
  ['Canción infantil', 'Tañe, tañe, campanita, que la tortuga no se fatiga. Tañe, tañe, sin parar, que si para... ¿qué pasará?'],
  ['Semilla con eco', 'Los fundadores llegaron huyendo de la sal. Encontraron a Kayra dormida. La despertaron con hierro.'],
  ['Grieta', 'La sangre de Kayra es sal. Cada paso deja una herida que se cristaliza.'],
  ['Caravanera perdida', 'Caminamos hacia donde Kayra señala. No hay nada. Nunca hubo nada.'],
  ['Huella petrificada', 'Estas huellas tienen mil años. Las de al lado, también. Kayra camina en círculos.'],
  ['Eco de Kayra', 'Antes del hierro, cantaba. Mis crías me respondían desde el otro lado del horizonte.'],
  ['Campanera tragada', 'Me caí al tocar demasiado fuerte. Aquí dentro la campana no se oye como música. Se oye como un grito.'],
  ['Eco de Kayra', 'Respiro sal. Exhalo ciudades.'],
  ['Eco de Kayra', 'El huevo lleva mil años esperando que me detenga.'],
  ['Acta del Consejo, año 1', 'Se aprueba fundir la laringe del coloso para la Gran Campana. Así, cada tañido será su propio grito, y nunca dejará de huir de él.'],
  ['Acta del Consejo, año 983', 'La niña hallada en el útero no debe saber de dónde viene. Será campanera. Así la tendremos cerca.'],
  ['Oyamá, a los quince años', 'Juré proteger la ciudad. Nadie me dijo que la ciudad no fuera inocente.'],
  ['Eco de Kayra', 'No os odio. Solo quiero que alguien me pregunte adónde quiero ir.']
];

G.ENDINGS = {
  normal: [
    'Iru golpeó la Campana Rota con todo su eco. Y la Campana, por fin, calló.',
    'Kayra dio un último paso... y se arrodilló sobre la sal.',
    'La Tormenta Blanca llegó al amanecer. Pero Kayra extendió su cuerpo de piedra sobre Velasal, y la ciudad no se movió.',
    'Por primera vez en mil años, Velasal no caminaba. Y no tenía miedo.',
    'Bajo el ala de piedra, algo latía.',
    'FIN — Encuentra todos los Ecos Perdidos para descubrir el verdadero final.'
  ],
  true: [
    'Iru no golpeó la Campana. Cantó con ella. Con la voz que Kayra le había prestado.',
    'Los fragmentos se convirtieron en polvo de sal, y Oyamá, libre, cayó de rodillas llorando.',
    'Kayra se tumbó. El huevo se abrió. Una cría de coloso, pequeña como una montaña, abrió los ojos.',
    '—¿Adónde quieres ir? —preguntó Iru.',
    'Por primera vez en mil años, alguien se lo preguntó.',
    'Y la ciudad, esta vez, caminó por elección.',
    'VERDADERO FIN — Gracias por escuchar.'
  ]
};

// Núcleos sonoros del bastón: se consiguen venciendo guardianes y se cambian en cualquier campana.
// dmg = daño, spd = duración del golpe (más = más lento), wave = onda a distancia, breaks = atraviesa escudos
G.CLAPPERS = {
  bronce: { name: 'Núcleo Bronce', why: 'Equilibrado: el de siempre.', dmg: 1, spd: 1, col: '#ffcf5a', size: 1 },
  ligero: { name: 'Núcleo Rayo', why: 'Golpes mucho más rápidos, con algo menos de daño.', dmg: 0.68, spd: 0.6, col: '#8ffff0', size: 0.85, from: 'V6' },
  pesado: { name: 'Núcleo Titán', why: 'Lento y demoledor: atraviesa escudos y aturde.', dmg: 1.9, spd: 1.6, col: '#b8b8cc', size: 1.4, from: 'C4', breaks: 1 },
  cantor: { name: 'Núcleo Onda', why: 'Cada golpe lanza una onda que hiere a distancia.', dmg: 0.6, spd: 1.1, col: '#ff9ad0', size: 1.05, from: 'J4', wave: 0.4 }
};
G.hasClapper = id => { const c = G.CLAPPERS[id], s = G.game.save; return !!c && (!c.from || !!(s && s.flags['b:' + c.from])); };

G.SHOP = [
  { id: 'dmg', name: 'Afinar el bastón', desc: '+30% de daño', why: 'Tus golpes hacen un 30% más de daño a enemigos y jefes.', cost: [60, 160, 320], max: 3 },
  { id: 'hp', name: 'Vasija de ámbar', desc: '+1 vida máxima', why: 'Añade un punto de vida para siempre y te cura del todo.', cost: [120, 260], max: 2 },
  { id: 'echo', name: 'Cera de eco', desc: 'El eco dura casi el doble', why: 'El eco dura 8 segundos en vez de 4,5: ves lo invisible más tiempo.', cost: [90], max: 1 },
  { id: 'parry', name: 'Amuleto del tañido', desc: 'Parar es más fácil', why: 'PARAR te protege más tiempo: es más fácil acertar la parada perfecta.', cost: [140], max: 1 },
  { id: 'heal', name: 'Bálsamo de liquen', desc: 'Curar es más rápido', why: 'Curar tarda 0,45 segundos en vez de 0,75: menos riesgo en combate.', cost: [110], max: 1 }
];
})();
