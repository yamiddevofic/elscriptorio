import type { Tramo } from './intencion.ts';

const ESTUDIO =
  /(?<!\p{L})(?:estudi(?:o|ar|arlo|e|es|as|a|amos|ando)|memori[zc]\p{L}*|repas\p{L}*)(?!\p{L})/iu;
const MODO =
  /c[óo]mo|m[ée]todo|t[ée]cnica|(?<!\p{L})plan(?:es)?(?!\p{L})|consejo|mejor|manera|forma|h[áa]bito|rutina|horario|d[óo]nde|eficien|[óo]ptim|ayúdame|ayudame/iu;
/** «¿Cómo empezar a orar?» es doctrina; «¿cómo empiezo a leer el Catecismo?», método. */
const LECTURA =
  /(?<!\p{L})(?:leer|lectura|leo|lea|empe[zc]\p{L}*|empie[zc]\p{L}*|comen[zc]\p{L}*|comien[zc]\p{L}*|aprend\p{L}*)/iu;
const LIBRO = /(?<!\p{L})(?:catecismo|numerales|doctrina)(?!\p{L})/iu;

/** Se pide un método, no una enseñanza: «¿cómo estudio mejor el Catecismo?». */
export const esDeEstudio = (pregunta: string): boolean =>
  MODO.test(pregunta) &&
  (ESTUDIO.test(pregunta) || (LECTURA.test(pregunta) && LIBRO.test(pregunta)));

/** Lo que el propio Catecismo dice sobre cómo leerlo: como una unidad y con sus resúmenes. */
export const INDICACIONES: Tramo[] = [
  { desde: 18, hasta: 19 },
  { desde: 22, hasta: 22 },
];

/**
 * Consejos de método, escritos por la aplicación. No son doctrina, y así se le dice a la IA: sin
 * ellos respondería que el Catecismo no habla de técnicas de estudio.
 */
export const GUIA_DE_ESTUDIO = `Guía de estudio de El Scriptorio. Son consejos prácticos, no enseñanza de la Iglesia: preséntalos como sugerencias, sin número entre corchetes. Elige los dos o tres que mejor respondan y di cómo aplicarlos.
- Elegir por dónde empezar: una pregunta propia, o una de las cuatro partes (lo que creemos, lo que celebramos, cómo vivimos, cómo oramos).
- Sesiones cortas y frecuentes: 15 o 20 minutos y de dos a cinco numerales seguidos rinden más que una lectura larga.
- Recuerdo activo: al terminar, cerrar el texto y explicarlo con palabras propias; después, comprobar qué faltó.
- Repaso espaciado: volver a lo leído al día siguiente, a la semana y al mes.
- Resúmenes: los numerales con el epígrafe «Resumen», al final de cada tema, reúnen lo esencial para memorizar.
- Ir a la Biblia: buscar las citas que trae cada numeral.
- En El Scriptorio: subrayar y comentar al leer, reunir los apuntes en el Cuaderno, escribir un ensayo breve y preguntarle a Antonio sobre un fragmento.
- Acompañarse: comentarlo en grupo o con un catequista, y dejar un momento para orar lo leído.`;
