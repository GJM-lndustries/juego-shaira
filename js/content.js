'use strict';
/* ====== Contenido: personajes, preguntas, niveles ====== */
const VERSION = '2.0';

// Personajes. stats: spd (velocidad), cd (enfriamiento de lanzamiento, menor = más rápido), pow (tamaño del golpe)
const CHARS = [
  { id: 'b1', base: 'boy', n: 'Chico Azul', d: 'Tranquilo pero rapidito. Su stand lo protege de todo.', hair: '#3b2a1a', skin: '#f2c9a0', top: '#3d7bd9', top2: '#2a5cad', bot: '#2b3a55', shoe: '#1d1d2b', st: { spd: 1.05, cd: 1.0, pow: 1.0 }, stand: { n: 'Escudo Celeste', a: 'shield', c: '#7fd6ff' } },
  { id: 'b2', base: 'boy', n: 'Chico Fuego', d: 'Pura energía. Su stand pega ráfagas a mil.', hair: '#111111', skin: '#d9a47a', top: '#e04545', top2: '#a82a2a', bot: '#333344', shoe: '#1d1d2b', st: { spd: 1.0, cd: 0.9, pow: 1.0 }, stand: { n: 'Puño Carmesí', a: 'barrage', c: '#ff5a5a' } },
  { id: 'b3', base: 'boy', n: 'Chico Emo', d: 'Misterioso y de negro. Su stand detiene el tiempo.', hair: '#1a1a24', skin: '#f5d0b0', top: '#26222e', top2: '#5a1f3a', bot: '#3a3a44', shoe: '#111111', st: { spd: 1.0, cd: 1.0, pow: 1.05 }, stand: { n: 'Reloj Sombra', a: 'freeze', c: '#b18cff' }, emo: 1 },
  { id: 'g1', base: 'girl', n: 'Chica Rosa', d: 'Dulce y certera. Sus corazones persiguen al otro.', hair: '#5a3018', skin: '#f2c9a0', top: '#ff6fa8', top2: '#d94a86', bot: '#ff6fa8', shoe: '#7a2b4a', st: { spd: 1.05, cd: 0.95, pow: 0.95 }, stand: { n: 'Cupido Rosa', a: 'homing', c: '#ff9ccf' }, bow: '#ffffff' },
  { id: 'g2', base: 'girl', n: 'La Gótica', d: 'Oscura, elegante y peligrosa. Detiene el tiempo con murciélagos.', hair: '#111111', skin: '#f7e3d8', top: '#2a1a3a', top2: '#5b2a86', bot: '#1a1024', shoe: '#000000', st: { spd: 1.0, cd: 0.95, pow: 1.05 }, stand: { n: 'Luna Gótica', a: 'freeze', c: '#a35bff' }, lips: '#5a0040', goth: 1 },
  { id: 'g3', base: 'girl', n: 'Chica Rubí', d: 'Brava y sin miedo. Su stand reparte ráfagas.', hair: '#b5442a', skin: '#d9a47a', top: '#d62839', top2: '#9a1a28', bot: '#d62839', shoe: '#4a1010', st: { spd: 1.0, cd: 0.9, pow: 1.0 }, stand: { n: 'Rosa Furiosa', a: 'barrage', c: '#ff6b8a' } },
  { id: 'omni', base: 'omni', hero: 1, n: 'Omni-Papá', d: 'Bigote legendario y fuerza bruta. Sus golpes pesan el doble de grandes.', hair: '#141414', skin: '#e8b98f', top: '#f2f2f2', top2: '#d42a2a', bot: '#f2f2f2', shoe: '#d42a2a', cape: '#c81e1e', st: { spd: 0.95, cd: 1.1, pow: 1.35 }, stand: { n: 'Papá Imparable', a: 'barrage', c: '#ff3b3b' } },
  { id: 'patria', base: 'patria', hero: 1, n: 'Patria-Man', d: 'Sonrisa perfecta y mirada láser. Nadie se le escapa.', hair: '#f1d36b', skin: '#f2c9a0', top: '#1f3f9e', top2: '#ffd23f', bot: '#1f3f9e', shoe: '#18306f', cape: '#c81e1e', cape2: '#ffffff', st: { spd: 1.0, cd: 1.0, pow: 1.1 }, stand: { n: 'Ojo Patriota', a: 'laser', c: '#ff4040' } },
  { id: 'scary', base: 'scary', hero: 1, n: 'Scary', d: 'Capucha negra y máscara gritona. Te llama y pregunta: "¿Cuál es tu película de terror favorita?" Su stand te asusta y te paraliza.', hair: '#101014', skin: '#f4f4f0', top: '#141418', top2: '#2c2c34', bot: '#141418', shoe: '#08080a', st: { spd: 1.1, cd: 1.0, pow: 1.0 }, stand: { n: 'Grito Fantasma', a: 'boo', c: '#e8e8ff' } },
];
const charById = id => CHARS.find(c => c.id === id) || CHARS[0];

const STAND_INFO = {
  shield: { shout: '¡ESCUDO TOTAL!', race: 'Corazones x2 y no te afectan las bombas', fight: 'Invencible 5 s y devuelves lo que te lancen' },
  barrage: { shout: '¡ORA ORA ORA ORA!', race: 'Aspira todos los corazones cerca', fight: 'Ráfaga de 12 golpes seguidos' },
  freeze: { shout: '¡EL TIEMPO SE DETIENE!', race: 'Congela al otro 3 s', fight: 'Congela al otro 2.5 s' },
  homing: { shout: '¡FLECHAS DE CUPIDO!', race: 'Los corazones vuelan hacia ti', fight: '6 corazones que persiguen al otro' },
  laser: { shout: '¡VISIÓN LÁSER!', race: 'Láser que recoge toda una columna', fight: 'Rayo láser de 2 de daño' },
  boo: { shout: '¡¡BUUUU!!', race: 'Asusta al otro: lo paraliza 2 s y le roba 3 corazones', fight: 'Aparece por detrás, asusta y paraliza 2 s (1 de daño)' },
};

// 44 preguntas sobre uno mismo (me) y su versión para adivinar (guess)
const QUIZ = [
  ['¿Cuál es tu comida favorita?', '¿Cuál es la comida favorita de {n}?'],
  ['¿Cuál es tu color favorito?', '¿Cuál es el color favorito de {n}?'],
  ['¿Qué es lo que más te da risa?', '¿Qué es lo que más le da risa a {n}?'],
  ['¿Qué canción no te cansas de escuchar?', '¿Qué canción no se cansa de escuchar {n}?'],
  ['¿Cuál es un sueño que tienes?', '¿Cuál es un sueño que tiene {n}?'],
  ['¿A qué le tienes miedo?', '¿A qué le tiene miedo {n}?'],
  ['¿Cuál es tu plan perfecto para un domingo?', '¿Cuál es el domingo perfecto para {n}?'],
  ['¿Cuál es tu antojo o dulce favorito?', '¿Cuál es el antojo favorito de {n}?'],
  ['¿Cuál es tu serie o película favorita?', '¿Cuál es la serie o peli favorita de {n}?'],
  ['¿Qué animal te encanta?', '¿Qué animal le encanta a {n}?'],
  ['¿Qué bebida pides siempre?', '¿Qué bebida pide siempre {n}?'],
  ['¿Qué te pone de mal genio rapidito?', '¿Qué pone de mal genio rapidito a {n}?'],
  ['¿Cuál es tu fruta favorita?', '¿Cuál es la fruta favorita de {n}?'],
  ['¿Qué superpoder te gustaría tener?', '¿Qué superpoder le gustaría tener a {n}?'],
  ['¿Cuál es tu artista o cantante favorito?', '¿Cuál es el artista favorito de {n}?'],
  ['¿A qué país te gustaría viajar?', '¿A qué país le gustaría viajar a {n}?'],
  ['¿Qué haces cuando estás aburrid@?', '¿Qué hace {n} cuando está aburrid@?'],
  ['¿Cuál es tu personaje de anime o caricatura favorito?', '¿Cuál es el personaje de anime o caricatura favorito de {n}?'],
  ['¿Qué comida no te comerías nunca?', '¿Qué comida no se comería nunca {n}?'],
  ['¿Cuál es tu emoji más usado?', '¿Cuál es el emoji más usado de {n}?'],
  ['¿Cuál es tu juego favorito?', '¿Cuál es el juego favorito de {n}?'],
  ['¿Prefieres playa o montaña?', '¿{n} prefiere playa o montaña?'],
  ['¿Prefieres frío o calor?', '¿{n} prefiere frío o calor?'],
  ['¿Qué materia del colegio odiabas?', '¿Qué materia del colegio odiaba {n}?'],
  ['¿Cuál es tu helado favorito?', '¿Cuál es el sabor de helado favorito de {n}?'],
  ['¿Qué te gustaría aprender a hacer?', '¿Qué le gustaría aprender a hacer a {n}?'],
  ['¿Qué te hace sentir mejor en un mal día?', '¿Qué hace sentir mejor a {n} en un mal día?'],
  ['¿Cuál es tu hora favorita del día?', '¿Cuál es la hora favorita del día de {n}?'],
  ['¿Qué ropa te pones para estar cómod@?', '¿Qué se pone {n} para estar cómod@?'],
  ['¿Cuál es tu mayor manía?', '¿Cuál es la mayor manía de {n}?'],
  ['¿Qué comida rápida te encanta?', '¿Qué comida rápida le encanta a {n}?'],
  ['¿Cuál es tu flor favorita?', '¿Cuál es la flor favorita de {n}?'],
  ['¿Qué app usas más en el cel?', '¿Qué app usa más {n} en el cel?'],
  ['¿Qué mascota tendrías?', '¿Qué mascota tendría {n}?'],
  ['¿Cuál es tu palabra o frase que más dices?', '¿Cuál es la frase que más dice {n}?'],
  ['¿Qué profesión tendrías si no fuera la tuya?', '¿Qué profesión tendría {n} si no fuera la suya?'],
  ['¿Qué te da más pena (vergüenza)?', '¿Qué le da más pena a {n}?'],
  ['¿Cuál es tu postre favorito?', '¿Cuál es el postre favorito de {n}?'],
  ['¿Qué género de música es tu favorito?', '¿Qué género de música le gusta más a {n}?'],
  ['¿Qué harías con un millón de pesos hoy?', '¿Qué haría {n} con un millón de pesos hoy?'],
  ['¿Cuál es tu número favorito?', '¿Cuál es el número favorito de {n}?'],
  ['¿Qué estación o clima te gusta más: sol, lluvia o nublado?', '¿Qué clima le gusta más a {n}?'],
  ['¿Qué es lo primero que haces al despertar?', '¿Qué es lo primero que hace {n} al despertar?'],
  ['¿Qué olor te encanta?', '¿Qué olor le encanta a {n}?'],
];
// Preguntas finales (valen más)
const FINALQ = [
  ['Si pudieras viajar mañana a cualquier lugar del mundo, ¿a dónde irías?', '¿A dónde viajaría {n} mañana si pudiera ir a cualquier lugar?'],
  ['¿Qué es lo que más te gusta de ti?', '¿Qué es lo que más le gusta de sí a {n}?'],
  ['¿Qué harías si te ganaras la lotería?', '¿Qué haría {n} si se ganara la lotería?'],
  ['¿Cuál sería tu cena soñada?', '¿Cuál sería la cena soñada de {n}?'],
  ['¿Cuál es tu meta más grande para el otro año?', '¿Cuál es la meta más grande de {n} para el otro año?'],
  ['Si fueras un personaje de videojuego, ¿cuál serías?', '¿Qué personaje de videojuego sería {n}?'],
  ['¿Cuál es tu recuerdo de infancia favorito?', '¿Cuál es el recuerdo de infancia favorito de {n}?'],
  ['¿Qué regalo te haría saltar de la emoción?', '¿Qué regalo haría saltar de la emoción a {n}?'],
];
// 32 preguntas románticas
const ROMQ = [
  '¿Qué fue lo primero que te gustó de mí?', '¿Cuál es tu recuerdo favorito conmigo?', 'Descríbeme en 3 palabras',
  '¿Qué canción te hace pensar en mí?', '¿Qué es lo que más te gusta de mi forma de ser?', '¿A dónde te gustaría que nos fuéramos de viaje?',
  '¿Qué cosita pequeña hago que te hace feliz?', 'Termina la frase: "Me encanta cuando tú..."', '¿Cómo sería nuestra cita perfecta?',
  '¿Qué apodo me pondrías y por qué?', '¿Qué es lo que más extrañas de mí cuando no estamos juntos?', 'Si fuéramos personajes de una peli, ¿cuál sería?',
  '¿Qué parte de mi cara te gusta más?', '¿Cuándo te diste cuenta de que te gustaba?', '¿Qué plan quieres que hagamos este mes?',
  '¿Qué te dan ganas de decirme y casi nunca me dices?', 'Si te pudiera regalar cualquier cosa, ¿qué pedirías?', '¿Qué hago que te da risa siempre?',
  'Si fuera un postre, ¿cuál sería y por qué?', '¿Cuál ha sido el mejor beso que te he dado?', '¿Qué canción bailarías conmigo ya mismo?',
  '¿Qué es lo más tierno que he hecho por ti?', 'Escríbeme un piropo bien bacano', '¿Qué te gustaría que hiciéramos juntos que nunca hemos hecho?',
  'Si tuviéramos una mascota, ¿cómo se llamaría?', '¿Qué emoji me representa y por qué?', '¿En qué momento te sientes más cerca de mí?',
  '¿Cómo me describirías a alguien que no me conoce?', '¿Qué es lo que más admiras de mí?', '¿Qué promesa me harías hoy?',
  'Si fuéramos superhéroes, ¿cuál sería nuestro poder en pareja?', '¿Qué te gustaría que te dijera más seguido?',
];
const LEVELS = {
  1: { t: '¿Qué tanto me conoces?', icon: '🧠', th: 'quiz', d: 'Respondan sobre ustedes en secreto 🤫, después adivinen lo del otro. El dueño dice si le atinaron. +10 por acierto.' },
  2: { t: 'Carrera de corazones', icon: '💖', th: 'race', d: 'Agarren corazones 💖 (los dorados valen x3), poderes 🎁 y esquiven las bombas de agua 💣. ¡Brinca para esquivar!' },
  3: { t: 'Preguntas del corazón', icon: '💌', th: 'rom', d: 'A cada uno le sale una pregunta romántica. El otro califica de 1 a 3 corazones (5 puntos cada uno). Si los dos dan 3: ¡match perfecto!' },
  4: { t: 'Guerra de almohadas', icon: '🛏️', th: 'fight', d: 'Cada uno en su mitad. Lanza almohadas y besitos, esquiva con el dash y ojo con el gatito del medio 🐱. Al mejor de 3.' },
  5: { t: 'La gran final', icon: '🏆', th: 'final', d: 'Carrera final con fuegos artificiales (corazones valen doble) y una última pregunta que vale 20. ¡El que gane se lleva el boleto dorado! 🎟️' },
};
const PRIZES = ['Un abrazo largo 🤗', 'Una cita 🍕', 'Un masaje 💆', 'Una canción dedicada 🎶', 'Muchos besitos 😘', 'Un desayuno sorpresa 🥞', 'Una peli juntos 🍿', 'Lo que quieras ✨'];
const EMOJIS = ['😘', '😂', '😡', '❤️'];
const PU = {
  mag: { n: 'Imán de corazones', i: '🧲', c: '#ff5a5a' },
  shield: { n: 'Escudo', i: '🛡️', c: '#5ad1ff' },
  speed: { n: 'Velocidad', i: '⚡', c: '#ffd23f' },
  freeze: { n: '¡Congelado!', i: '❄️', c: '#a8f0ff' },
  x2: { n: 'Corazón x2', i: '✖️2', c: '#ff6fa8' },
  heal: { n: '+2 vidas', i: '💗', c: '#ff8fb0' },
  triple: { n: 'Lanzamiento triple', i: '🔱', c: '#ffb800' },
};
const RACE_PU = ['mag', 'shield', 'speed', 'freeze', 'x2'];
const FIGHT_PU = ['shield', 'speed', 'freeze', 'heal', 'triple'];
