import { llano } from '../dominio/palabras.ts';
import type { SucesoModelo } from './puerto.ts';

/** Con ocho palabras seguidas iguales ya no es casualidad: está transcribiendo. */
const VENTANA = 8;
/** Lo que se deja pasar de una cita, y de todas las de una respuesta. */
const SEGUIDAS = 30;
const TOTAL = 90;

const palabrasDe = (texto: string) => llano(texto).split(' ').filter(Boolean);

/**
 * Deja pasar citas cortas y corta las transcripciones largas de los textos consultados (ADR-012).
 * Pedírselo al modelo no basta: esto lo cumple aunque desobedezca.
 */
export async function* sinCopiar(
  sucesos: AsyncIterable<SucesoModelo>,
  consultados: () => string[],
): AsyncGenerator<SucesoModelo> {
  let secuencias: Set<string> | null = null;
  let recientes: string[] = [];
  let seguidas = 0;
  let copiadas = 0;
  let cortando = false;
  let pendiente = '';

  const esCopia = () => {
    if (recientes.length < VENTANA) return false;
    secuencias ??= new Set(
      consultados().flatMap((texto) => {
        const palabras = palabrasDe(texto);
        return palabras.slice(VENTANA - 1).map((_, i) => palabras.slice(i, i + VENTANA).join(' '));
      }),
    );
    return secuencias.has(recientes.join(' '));
  };

  /** Lo que se puede mostrar de una palabra, con sus signos y espacios. */
  const revisar = (trozo: string): string => {
    for (const palabra of palabrasDe(trozo)) recientes = [...recientes, palabra].slice(-VENTANA);
    if (palabrasDe(trozo).length === 0) return cortando ? '' : trozo;
    if (!esCopia()) {
      seguidas = 0;
      cortando = false;
      return trozo;
    }
    const nuevas = seguidas === 0 ? VENTANA : 1;
    seguidas += nuevas;
    copiadas += nuevas;
    if (seguidas <= SEGUIDAS && copiadas <= TOTAL) return trozo;
    if (cortando) return '';
    cortando = true;
    return '[…] ';
  };

  for await (const s of sucesos) {
    if (s.tipo === 'texto') {
      const trozos = (pendiente + s.texto).match(/\s*\S+\s*/g) ?? [pendiente + s.texto];
      // La última palabra puede llegar partida: espera a que se vea dónde termina.
      const ultimo = trozos.at(-1) ?? '';
      pendiente = /\S$/.test(ultimo) ? (trozos.pop() ?? '') : '';
      const texto = trozos.map(revisar).join('');
      if (texto) yield { tipo: 'texto', texto };
      continue;
    }
    if (pendiente) {
      const texto = revisar(pendiente);
      pendiente = '';
      if (texto) yield { tipo: 'texto', texto };
    }
    if (s.tipo === 'borrador') {
      recientes = [];
      seguidas = 0;
      copiadas = 0;
      cortando = false;
    }
    yield s;
  }
  if (pendiente) {
    const texto = revisar(pendiente);
    if (texto) yield { tipo: 'texto', texto };
  }
}
