import { TOTAL_NUMERALES } from './catecismo.ts';
import { raicesPropias } from './palabras.ts';

export type Intencion =
  { tipo: 'numeral'; desde: number; hasta: number } | { tipo: 'pregunta' } | { tipo: 'consulta' };

export const MAX_TEXTO = 500;
/** Un rango mayor deja de ser una cita y pasa a ser una lectura. */
export const MAX_RANGO = 20;

const CITA =
  /^(?:(?:cic|cec|catecismo|numerales|numeral|número|numero|núm|num|n)\b[.°º]{0,2}\s*)*(\d{1,4})(?:\s*(?:-|–|a|al)\s*(\d{1,4}))?$/i;

const INTERROGATIVO =
  /^(?:(?:y|pero|entonces|oye|hola)[\s,]+)*(?:(?:a|al|con|de|del|desde|en|hasta|para|por|sobre)\s+)?(?:qué|que|quién|quien|quiénes|quienes|cuál|cual|cuáles|cuales|cómo|como|cuándo|cuando|cuánto|cuanto|cuántos|cuantos|cuántas|cuantas|dónde|donde|adónde|porqué)\s+\S/i;

/** Verbos con los que se pide una explicación o se plantea una duda. */
const PETICION =
  /^(?:explica|explícame|explicame|explíqueme|expliqueme|enséñame|enseñame|ayúdame|ayudame|dime|háblame|hablame|cuéntame|cuentame|resume|resúmeme|resumeme|compara|aclara|aclárame|aclarame|quiero (?:saber|entender|comprender)|necesito (?:saber|entender)|no entiendo|puedo|puede|pueden|podemos|debo|debe|debemos|es (?:pecado|verdad|cierto|necesario|obligatorio|malo|bueno|posible)|hay que|existe|existen|tengo que)(?:\s|$)/i;

/**
 * Decide qué hacer con lo escrito en la barra: abrir un numeral, responder una pregunta o buscar.
 * Son reglas simples a propósito: funcionan sin conexión, no cuestan nada y la persona
 * ve el resultado antes de enviar y puede cambiarlo.
 */
export function interpretar(texto: string): Intencion {
  const limpio = texto.trim().replace(/\s+/g, ' ');

  const cita = CITA.exec(limpio);
  if (cita?.[1]) {
    const desde = Number(cita[1]);
    const hasta = cita[2] ? Number(cita[2]) : desde;
    if (desde >= 1 && hasta >= desde && hasta <= TOTAL_NUMERALES) {
      return { tipo: 'numeral', desde, hasta: Math.min(hasta, desde + MAX_RANGO - 1) };
    }
  }
  if (/[¿?]/.test(limpio) || INTERROGATIVO.test(limpio) || PETICION.test(limpio)) {
    return { tipo: 'pregunta' };
  }
  return { tipo: 'consulta' };
}

/** «el numeral 2558», «CEC 1213-1216», «los numerales 27 y 30». */
const NOMBRADOS =
  /(?<!\p{L})(?:(?:cic|cec|numeral(?:es)?)[\s.,:]*(\d{1,4}(?:\s*(?:[-–,]|al?|y)\s*\d{1,4})*)|n[úu]mero\s+(\d{3,4}))(?!\d)/giu;
/** «explícame 2558», «¿qué dice el 2558?»: sin nada más, el número solo puede ser un numeral. */
const NUMERO_SOLO =
  /^\P{L}*(?:expl[ií]ca(?:me)?|expl[ií]queme|res[úu]me(?:me)?|acl[áa]ra(?:me)?|(?:de\s+)?qu[ée]\s+(?:dice|ense[ñn]a|trata|significa))\s+(?:el\s+)?(\d{3,4})\P{L}*$/iu;

export interface Tramo {
  desde: number;
  hasta: number;
}

/** Los numerales que la pregunta pide por su número: esos se abren, no se buscan. */
export function numeralesNombrados(pregunta: string): Tramo[] {
  const listas = [...pregunta.matchAll(NOMBRADOS)].map((m) => m[1] ?? m[2] ?? '');
  const solo = NUMERO_SOLO.exec(pregunta)?.[1];
  if (solo) listas.push(solo);
  return listas
    .flatMap((lista) => lista.split(/\s*(?:,|y)\s*/i))
    .map((trozo) => {
      const [desde = 0, hasta = desde] = (trozo.match(/\d+/g) ?? []).map(Number);
      return { desde, hasta: Math.min(hasta, desde + MAX_RANGO - 1) };
    })
    .filter(({ desde, hasta }) => desde >= 1 && hasta >= desde && hasta <= TOTAL_NUMERALES);
}

/** Lo que queda de la pregunta sin los números que nombra: de qué más trata. */
export const sinNombrados = (pregunta: string): string =>
  NUMERO_SOLO.test(pregunta) ? '' : pregunta.replace(NOMBRADOS, ' ');

const DEFINICION =
  /^\P{L}*(?:(?:hola|oye|y|pero|entonces|dime|expl[ií]came)[\s,¿¡:]+)*(?:qu[ée]\s+(?:es|son|significan?|quiere\s+decir)|qui[ée]n(?:es)?\s+(?:es|son|fue)|def[ií]ne(?:me)?|definici[óo]n\s+de)\s+(?:(?:el|la|los|las|un|una)\s+)?(.+?)(?:\s+(?:seg[úu]n|para)\s.+)?[\s?.!]*$/iu;
/** Con más palabras ya no se pregunta por un término, sino por una situación. */
const MAX_TERMINO = 4;

/** Aquello cuya definición se pide: «oración» en «¿Qué es la oración?». */
export function terminoDefinido(pregunta: string): string | null {
  const termino = DEFINICION.exec(pregunta.trim())?.[1];
  return termino && termino.split(/\s+/).length <= MAX_TERMINO ? termino : null;
}

/** Pedir que se compare, se resuma, se prepare o se explique es pedir una conversación, no un texto. */
const ELABORAR =
  /(?<!\p{L})(?:compar\p{L}*|diferencias?|relaci[óo]n(?:es)?|res[úu]m\p{L}*|expl[ií]c\p{L}*|ay[úu]d\p{L}*|prep[aá]r\p{L}*|ejemplos?|opin\p{L}*|recom[ie]+nd\p{L}*|consej\p{L}*|c[óo]mo (?:puedo|podemos|hago|estudi\p{L}*|ense[ñn]\p{L}*|vivir)|seg[úu]n (?:san|santa|santo))(?!\p{L})/iu;
/** Quien habla de sí necesita que le respondan a su caso: un numeral suelto puede hacer daño. */
const PERSONAL =
  /(?<!\p{L})(?:mi|mis|me|yo|estoy|estamos|soy|somos|tengo|siento|hago|hice|quiero|quisiera|mi[oa]s?|nuestr[oa]s?|nos)(?!\p{L})/iu;

/** Lo que pide razonar, comparar o atender a una persona: le toca a Antonio, haya o no un buen texto. */
export const pideConversar = (texto: string): boolean =>
  ELABORAR.test(texto) || PERSONAL.test(texto);

const SOBRE =
  /^\P{L}*qu[ée]\s+(?:dice|ense[ñn]a|piensa|cree)n?\s+(?:(?:el|la|los|las)\s+)?(?:(?:iglesia|catecismo|iglesia\s+cat[óo]lica|cat[óo]licos)\s+)?(?:sobre|de|del|acerca\s+del?)\s+(?:(?:el|la|los|las)\s+)?(.+?)[\s?.!]*$/iu;

/** El tema a secas: «divorcio» en «¿Qué dice la Iglesia sobre el divorcio?» y en «divorcio». */
export const asuntoDe = (texto: string): string =>
  terminoDefinido(texto) ??
  SOBRE.exec(texto.trim())?.[1] ??
  texto.replace(/^[\s¿¡]+|[\s?!.]+$/g, '').replace(/^(?:el|la|los|las)\s+/i, '');

const SIGUE = /^\P{L}*(?:y|e|o|pero|entonces|adem[áa]s|tambi[ée]n|contin[úu]a|sigue)(?!\p{L})/iu;
const SENALA =
  /(?<!\p{L})(?:eso|esto|es[ae]s?|esos|est[ae]|est[ao]s|ell[oa]s?|él|ah[ií]|anterior|dich[ao])(?!\p{L})/iu;

/**
 * Con qué se busca en una conversación. «¿Y por qué?» no se entiende sin la pregunta anterior; una
 * pregunta completa, en cambio, se busca sola: mezclarla con otro tema trae numerales ajenos.
 */
export function consultaDe(pregunta: string, anterior?: string): string {
  if (!anterior) return pregunta;
  const completa =
    numeralesNombrados(pregunta).length > 0 ||
    (!SIGUE.test(pregunta) &&
      !SENALA.test(pregunta) &&
      (terminoDefinido(pregunta) !== null || raicesPropias(pregunta).length > 1));
  return completa ? pregunta : `${pregunta} ${anterior}`;
}

/** Quien pregunta quiere más que una respuesta breve. */
export const pideDetalle = (pregunta: string): boolean =>
  /ampl[ií]a|detall|profund|a fondo|extens|paso a paso|desarrolla|m[áa]s largo|expl[ií]ca(?:me)? (?:bien|mejor|m[áa]s)/i.test(
    pregunta,
  );
