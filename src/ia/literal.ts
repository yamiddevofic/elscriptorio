import type { Numeral } from '../dominio/catecismo.ts';
import type { Cita, TemaDelicado } from '../dominio/delicados.ts';
import { pideConversar } from '../dominio/intencion.ts';
import type { SucesoModelo } from './puerto.ts';

/**
 * Respuestas sin redacción de IA. Un modelo pequeño parafrasea mal justo donde más importa: confunde
 * una inclinación con un acto u olvida un atenuante. En esos temas se copian las frases del libro.
 */
const PERSONAL =
  'Si es algo que estás viviendo, háblalo con un sacerdote de confianza: podrá escucharte y acompañarte.';

/** El texto lo fija el proyecto: ante un riesgo no se deja a lo que un modelo escriba esa vez. */
export const AUXILIO =
  'Siento mucho que estés pasando por esto. No tienes que llevarlo a solas. Si estás en peligro, llama ahora al 123 o ve con alguien de confianza que pueda quedarse contigo. Cuando estés a salvo, habla con un profesional de la salud y, si quieres, también con un sacerdote.';

const entreComillas = (texto: string) => `«${texto.replace(/«/g, '“').replace(/»/g, '”')}»`;

export function* conCitas(citas: Cita[]): Generator<SucesoModelo> {
  for (const [i, { numero, texto }] of citas.entries()) {
    yield { tipo: 'texto', texto: `${i === 0 ? '' : ' '}${entreComillas(texto)}` };
    // Dos frases seguidas del mismo numeral llevan una sola llamada, al final.
    if (citas[i + 1]?.numero !== numero) yield { tipo: 'cita', numero };
  }
}

export function* delTema(
  tema: TemaDelicado,
  citas: Cita[],
  pregunta: string,
): Generator<SucesoModelo> {
  yield {
    tipo: 'texto',
    texto: tema.aclaracion
      ? `${tema.aclaracion} El Catecismo lo dice así: `
      : 'El Catecismo lo enseña con estas palabras: ',
  };
  yield* conCitas(citas);
  if (pideConversar(pregunta)) yield { tipo: 'texto', texto: `\n\n${PERSONAL}` };
  yield { tipo: 'fin', motivo: 'completa' };
}

export function* deCita(citas: Cita[], numeral: Numeral): Generator<SucesoModelo> {
  yield {
    tipo: 'texto',
    texto: numeral.antiguo
      ? 'El catecismo de Astete, de 1787, lo dice así: '
      : 'El Catecismo lo dice así: ',
  };
  yield* conCitas(citas);
  yield { tipo: 'fin', motivo: 'completa' };
}

/**
 * Con un modelo que sí redacta, añade al final las frases del tema cuyo numeral no citó. Mira las
 * citas y no el sentido: eso solo puede juzgarlo quien lea la respuesta.
 */
export async function* conMatices(
  sucesos: AsyncIterable<SucesoModelo>,
  citas: Cita[],
): AsyncGenerator<SucesoModelo> {
  const citados = new Set<number>();
  for await (const s of sucesos) {
    if (s.tipo === 'cita') citados.add(s.numero);
    if (s.tipo === 'borrador') citados.clear();
    if (s.tipo === 'fin' && s.motivo === 'completa') {
      const faltan = citas.filter((c) => !citados.has(c.numero));
      if (faltan.length > 0) {
        yield { tipo: 'texto', texto: '\n\nEl Catecismo añade: ' };
        yield* conCitas(faltan);
      }
    }
    yield s;
  }
}
