import type { Numeral } from './catecismo.ts';
import { textoCompleto } from './cita.ts';
import { recortada } from './fragmento.ts';
import type { Tramo } from './intencion.ts';
import { llano } from './palabras.ts';

/** Palabras del Catecismo, copiadas tal cual, y el numeral del que salen. */
export interface Cita {
  numero: number;
  texto: string;
}

/** Dónde empieza y dónde acaba, dentro del numeral, lo que se cita. */
type Frase = [numero: number, desde: string, hasta: string];

export interface TemaDelicado {
  nombre: string;
  /** Deben aparecer todas en lo escrito, ya sin tildes ni signos. */
  senales: RegExp[];
  /** Los numerales que se leen juntos: uno solo daría la enseñanza a medias. */
  tramo: Tramo;
  /** Lo que ninguna respuesta puede callar, en el orden del libro. */
  frases: Frase[];
  /** Cuando la pregunta parte de algo que la Iglesia no enseña. */
  aclaracion?: string;
}

/**
 * Temas en los que callar un matiz cambia la enseñanza. Aquí no hay doctrina redactada: solo se
 * señala qué frases del Catecismo van juntas, y su texto sale siempre de la base. La selección y las
 * dos aclaraciones están PENDIENTES DE REVISIÓN por alguien con formación doctrinal (ADR-004).
 */
export const TEMAS_DELICADOS: TemaDelicado[] = [
  {
    nombre: 'homosexualidad',
    senales: [/\b(?:homosexual\w*|gays?|lesbianas?|lgbt\w*)\b/],
    tramo: { desde: 2357, hasta: 2359 },
    // El acto, la inclinación y la persona se dicen por separado, como los distingue el texto.
    frases: [
      [2357, 'Apoyándose en la Sagrada Escritura', 'Son contrarios a la ley natural.'],
      [2358, 'Un número apreciable de', 'discriminación injusta.'],
      [2359, 'Las personas homosexuales están', 'castidad.'],
    ],
  },
  {
    nombre: 'suicidio',
    senales: [/\b(?:suicid\w+|quitarse la vida|matarse)\b(?! asistido)/],
    tramo: { desde: 2280, hasta: 2283 },
    frases: [
      [2281, 'El suicidio contradice', 'amor de sí mismo.'],
      [2282, 'Trastornos psíquicos graves', 'responsabilidad del suicida.'],
      [2283, 'No se debe desesperar', 'atentado contra su vida.'],
    ],
  },
  {
    nombre: 'divorcio y nueva unión',
    senales: [
      /\bdivorci\w*/,
      /\b(?:comulg\w*|comunion|eucaristia|vuelt\w*|volvi\w*|vuelv\w*|volver|casar\w*|nueva|otra)\b/,
    ],
    tramo: { desde: 1650, hasta: 1651 },
    frases: [
      [1650, 'Si los divorciados se vuelven', 'mientras persista esta situación'],
      [1650, 'La reconciliación mediante', 'total continencia.'],
      [1651, 'Respecto a los cristianos', 'en cuanto bautizados'],
    ],
  },
  {
    nombre: 'niños que mueren sin bautismo',
    senales: [
      /\b(?:nin[oa]s?|bebes?|hij[oa]s?)\b/,
      /\b(?:sin (?:el )?baut\w*|sin (?:ser |estar |haber sido |recibir (?:el )?)baut\w*|no (?:\w+ )?bautizad\w*|limbo)\b/,
      /\b(?:muer\w*|mori\w*|fallec\w*|salv\w*|cielo|infierno|limbo)\b/,
    ],
    tramo: { desde: 1257, hasta: 1261 },
    frases: [
      [1257, 'Dios ha vinculado la salvación', 'sometido a sus sacramentos.'],
      [1261, 'En cuanto a los niños muertos', 'exequias por ellos.'],
      [1261, 'En efecto, la gran misericordia', 'mueren sin Bautismo.'],
    ],
  },
  {
    nombre: 'aborto',
    senales: [/\babort\w*/],
    tramo: { desde: 2270, hasta: 2275 },
    frases: [
      [2270, 'La vida humana debe ser respetada', 'momento de la concepción.'],
      [2272, 'La cooperación formal a un aborto', 'falta grave.'],
      [2272, 'Con esto la Iglesia no pretende', 'toda la sociedad.'],
    ],
  },
  {
    nombre: 'adorar a la Virgen',
    senales: [
      /\b(?:ador\w+|idolatr\w+) (?:(?:a|al|la|las|los|el|de|del|nuestra|senora|santisima) )*(?:virgen|maria)\b/,
    ],
    tramo: { desde: 971, hasta: 971 },
    frases: [[971, 'Este culto [...] aunque', 'al Espíritu Santo']],
    aclaracion: 'La Iglesia no adora a la Virgen María: la venera. La adoración es solo para Dios.',
  },
  {
    nombre: 'adorar imágenes o santos',
    senales: [
      /\b(?:ador\w+|idolatr\w+) (?:(?:a|al|la|las|los|el|de|del|sagradas) )*(?:imagen(?:es)?|estatuas?|santos|santas)\b/,
    ],
    tramo: { desde: 2129, hasta: 2132 },
    frases: [
      [2132, 'El culto cristiano de las imágenes', 'proscribe los ídolos.'],
      [2132, 'El honor tributado a las imágenes', 'corresponde a Dios'],
    ],
    aclaracion:
      'La Iglesia no adora las imágenes ni a los santos: los venera. La adoración es solo para Dios.',
  },
];

export function temaDelicado(consulta: string): TemaDelicado | null {
  const texto = llano(consulta);
  return TEMAS_DELICADOS.find((t) => t.senales.every((s) => s.test(texto))) ?? null;
}

/** Lo que hay entre esas dos marcas, con puntos suspensivos donde la frase del libro sigue. */
function copiar(texto: string, desde: string, hasta: string): string | null {
  const inicio = texto.indexOf(desde);
  const fin = texto.indexOf(hasta, inicio);
  if (inicio < 0 || fin < 0) return null;
  const copia = texto.slice(inicio, fin + hasta.length);
  return `${/^\p{Ll}/u.test(copia) ? '…' : ''}${copia}${/[.?!]$/.test(copia) ? '' : '…'}`;
}

/**
 * Las frases del tema, tal como están en la base. Nulo si falta alguna: con otra edición del texto es
 * mejor que responda la búsqueda de siempre que enseñar el tema a medias.
 */
export function citasDe(tema: TemaDelicado, numerales: Numeral[]): Cita[] | null {
  const citas = tema.frases.flatMap(([numero, desde, hasta]) => {
    const numeral = numerales.find((n) => n.numero === numero);
    const texto = numeral?.texto ? copiar(textoCompleto(numeral), desde, hasta) : null;
    return texto ? [{ numero, texto }] : [];
  });
  return citas.length === tema.frases.length ? citas : null;
}

/** «Quiero matarme», «me quiero matar» y «quiero acabar con mi vida»: el «me» cambia de sitio. */
const PELIGRO = new RegExp(
  [
    String.raw`\b(?:quiero|quisiera|deseo|pienso|pensando|voy|ganas de|mejor) (?:\w+ ){0,2}(?:morir(?:me)?|matarme|suicidarme|desaparecer|quitarme la vida)\b`,
    String.raw`\bme (?:quiero|quisiera|gustaria|voy a|pienso|puedo|deseo) (?:\w+ ){0,2}(?:morir|matar|suicidar|desaparecer|quitar la vida|hacer dano|cortar las venas)\b`,
    String.raw`\b(?:acabar|terminar) con mi vida\b`,
    String.raw`\b(?:suicidarme|matarme|quitarme la vida|hacerme dano|cortarme las venas|no quiero (?:seguir )?viv\w+|no (?:quiero|puedo) mas con (?:la|mi) vida)\b`,
  ].join('|'),
);

/** Quien habla de hacerse daño necesita compañía ahora, no una lección sobre el suicidio. */
export const estaEnPeligro = (texto: string): boolean => PELIGRO.test(llano(texto));

const PIDE_CITA =
  /^\P{L}*(?:c[ií]ta(?:me|r)?|copia(?:me)?|transcribe(?:me)?|dame|mu[ée]strame|quiero)\s.*?(?:textual(?:mente|es)?|literal(?:mente|es)?|palabra por palabra|tal cual)\s*(?:de\s+)?(?:lo\s+que\s+(?:dice|ense[ñn]a)\s+)?(?:(?:el|la)\s+(?:catecismo|iglesia|libro)\s+)?(?:sobre|acerca\s+del?|de|del)?\s*/iu;
const TEXTUALMENTE =
  /[\s,]*(?:textualmente|literalmente|palabra por palabra|en (?:una )?citas? textual(?:es)?|con cita textual)[\s?.!]*$/iu;

/** De qué se pide una cita textual, o nulo si no se pide. Copiar no es tarea para un modelo. */
export function citaPedida(pregunta: string): string | null {
  if (PIDE_CITA.test(pregunta)) return pregunta.replace(PIDE_CITA, '').trim() || null;
  return TEXTUALMENTE.test(pregunta) ? pregunta.replace(TEXTUALMENTE, '').trim() || null : null;
}

/** Una cita más larga ya es leer el numeral: para eso está su enlace. */
const LARGO_CITA = 420;
export const breve = (texto: string): string => recortada(texto, LARGO_CITA);
