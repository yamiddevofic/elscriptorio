/** Lo que la persona seleccionó para preguntar sobre ello: parte de un numeral o algo suyo. */
export interface Adjunto {
  /** De dónde sale, tal como se le dice a la persona y a la IA: «Catecismo, numeral 2559». */
  origen: string;
  texto: string;
  /** El numeral del que sale, para leerlo entero y no solo el trozo. */
  numero?: number | null | undefined;
}

export const MAX_ADJUNTO = 1500;
const MAX_ORIGEN = 200;
/** Las primeras palabras bastan para saber de qué trata. */
const LARGO_BUSQUEDA = 300;

export const adjuntoValido = ({ origen, texto }: Adjunto): boolean =>
  texto.trim().length > 0 &&
  texto.length <= MAX_ADJUNTO &&
  origen.trim().length > 0 &&
  origen.length <= MAX_ORIGEN;

/** Recorta por una palabra entera lo que no cabe. */
function recortar(texto: string, maximo: number): string {
  const limpio = texto.trim();
  if (limpio.length <= maximo) return limpio;
  const corte = limpio.lastIndexOf(' ', maximo - 1);
  return `${limpio.slice(0, corte > 0 ? corte : maximo - 1)}…`;
}

/** Prepara un texto para preguntar sobre él, dentro de lo que admite el servidor. */
export const adjuntar = (
  origen: string,
  texto: string,
  numero?: number | null,
  maximo = MAX_ADJUNTO,
): Adjunto => ({
  origen: recortar(origen, MAX_ORIGEN),
  texto: recortar(texto, maximo),
  ...(numero && { numero }),
});

/** La pregunta tal como la lee la IA, con el texto del que trata. */
export const conAdjunto = (pregunta: string, adjunto?: Adjunto | null): string =>
  adjunto
    ? `${pregunta}\nSe refiere a este texto que seleccionó (${adjunto.origen}):\n«${adjunto.texto}»`
    : pregunta;

/** Con qué se busca: la pregunta sola («explícamelo») no dice de qué trata. */
export const busquedaDeAdjunto = (pregunta: string, { numero, texto }: Adjunto): string =>
  [numero && `numeral ${numero}`, pregunta, texto.slice(0, LARGO_BUSQUEDA)]
    .filter(Boolean)
    .join(' ');
