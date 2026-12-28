import { raicesPropias, sinTildes } from '../dominio/palabras.ts';
import type { SucesoModelo } from './puerto.ts';

/** «El Hijo es Dios» repite palabras sin repetir la idea: una frase tan corta no se juzga. */
const MINIMO_DE_PALABRAS = 5;
/** Parte de sus palabras que ya se habían dicho para que una frase no aporte nada. */
const YA_DICHO = 0.85;
/** Dos frases seguidas repetidas son un bucle: un modelo pequeño ya no sale de él. */
const BUCLE = 2;
/** Una negación o una excepción cambia el sentido aunque las demás palabras sean las mismas. */
const MATIZA =
  /\b(?:no|nunca|jamas|tampoco|ni|sin|salvo|excepto|pero|aunque|sino|solo|solamente|unicamente)\b/;
/** Donde acaba una frase, si después empieza otra. El espacio se queda con la siguiente. */
const FINAL =
  /(?:[.!?…]["»”)\]]*(?=\s+["«“(¿¡]?[\p{Lu}\d])|(?=\n))(?<!\b(?:cf|Cf|s|ss|n|nn|v|S|Sto|Sta|p|art)\.)/u;
const TERMINADA = /[.!?…:]["»”)\]]*\s*$/;

type Cita = Extract<SucesoModelo, { tipo: 'cita' }>;
interface Frase {
  texto: string;
  /** Cada cita con el lugar del texto en el que llegó. */
  citas: { en: number; suceso: Cita }[];
}

const vacia = (): Frase => ({ texto: '', citas: [] });
const abiertas = (texto: string) =>
  (texto.match(/[«“]/g)?.length ?? 0) - (texto.match(/[»”]/g)?.length ?? 0);

/** Dónde termina la primera frase completa, sin partir una cita entre comillas; -1 si no termina. */
function finalDe(texto: string): number {
  let desde = texto.search(/\S/);
  while (desde >= 0) {
    const m = FINAL.exec(texto.slice(desde));
    if (!m) return -1;
    const fin = desde + m.index + m[0].length;
    if (abiertas(texto.slice(0, fin)) <= 0) return fin;
    desde = fin + 1;
  }
  return -1;
}

/**
 * Quita las frases que no dicen nada nuevo. Los modelos pequeños vuelven sobre lo mismo aunque se
 * les pida que no: esto lo cumple aunque desobedezcan. Ante una negación o una excepción se
 * conserva la frase, porque perder un matiz es peor que repetirse (AGENTS.md §6).
 */
export async function* sinRepetir(
  sucesos: AsyncIterable<SucesoModelo>,
  /** Deja de escuchar al modelo cuando entra en un bucle. Ahorra minutos si es de este equipo. */
  detener = false,
): AsyncGenerator<SucesoModelo> {
  let dichas: { raices: Set<string>; matiza: boolean }[] = [];
  let actual = vacia();
  /** La primera frase no puede repetir nada: se muestra según llega. */
  let mostrado = 0;
  let repetidas = 0;
  let citadas = 0;

  const repite = (texto: string): boolean => {
    if (abiertas(texto) !== 0) return false;
    const suyas = raicesPropias(texto);
    if (suyas.length < MINIMO_DE_PALABRAS) return false;
    const incluida = (en: Set<string>) =>
      suyas.filter((r) => en.has(r)).length / suyas.length >= YA_DICHO;
    if (MATIZA.test(sinTildes(texto)))
      return dichas.some(
        (d) => d.matiza && incluida(d.raices) && d.raices.size <= suyas.length / YA_DICHO,
      );
    return incluida(new Set(dichas.flatMap((d) => [...d.raices])));
  };

  function* mostrar({ texto, citas }: Frase, desde = 0): Generator<SucesoModelo> {
    let hasta = desde;
    for (const { en, suceso } of citas) {
      if (en < desde) continue;
      if (en > hasta) yield { tipo: 'texto', texto: texto.slice(hasta, en) };
      hasta = en;
      citadas += 1;
      yield suceso;
    }
    if (texto.length > hasta) yield { tipo: 'texto', texto: texto.slice(hasta) };
  }

  /** Decide sobre la frase ya completa. */
  function* cerrar(frase: Frase): Generator<SucesoModelo> {
    if (!frase.texto.trim() && frase.citas.length === 0) return;
    if (dichas.length > 0 && repite(frase.texto)) {
      repetidas += 1;
      // Si es la única que trae respaldo, la cita se conserva: sirve a la frase que repite.
      if (citadas === 0) for (const { suceso } of frase.citas) yield* mostrar(conCita(suceso));
      return;
    }
    repetidas = 0;
    if (dichas.length > 0) yield* mostrar(frase);
    dichas.push({
      raices: new Set(raicesPropias(frase.texto)),
      matiza: MATIZA.test(sinTildes(frase.texto)),
    });
  }
  const conCita = (suceso: Cita): Frase => ({ texto: '', citas: [{ en: 0, suceso }] });

  for await (const s of sucesos) {
    if (s.tipo === 'cita') {
      if (dichas.length === 0) {
        citadas += 1;
        yield s;
      } else actual.citas.push({ en: actual.texto.length, suceso: s });
      continue;
    }
    if (s.tipo === 'texto') {
      actual.texto += s.texto;
      for (let fin = finalDe(actual.texto); fin >= 0; fin = finalDe(actual.texto)) {
        // Las citas que siguen al punto, antes de la frase nueva, son de la que acaba.
        const espacio = /^\s*/.exec(actual.texto.slice(fin))?.[0].length ?? 0;
        const frase: Frase = {
          texto: actual.texto.slice(0, fin),
          citas: actual.citas
            .filter((c) => c.en <= fin + espacio)
            .map((c) => ({ ...c, en: Math.min(c.en, fin) })),
        };
        const resto: Frase = {
          texto: actual.texto.slice(fin),
          citas: actual.citas
            .filter((c) => c.en > fin + espacio)
            .map((c) => ({ ...c, en: c.en - fin })),
        };
        if (dichas.length === 0) {
          if (fin > mostrado) yield { tipo: 'texto', texto: frase.texto.slice(mostrado) };
          // El espacio que ya se mostró no se repite.
          resto.texto = resto.texto.slice(Math.max(0, mostrado - fin));
          mostrado = 0;
        }
        yield* cerrar(frase);
        actual = resto;
        if (detener && repetidas >= BUCLE) {
          yield { tipo: 'fin', motivo: 'completa' };
          return;
        }
      }
      if (dichas.length === 0 && actual.texto.length > mostrado) {
        yield { tipo: 'texto', texto: actual.texto.slice(mostrado) };
        mostrado = actual.texto.length;
      }
      continue;
    }
    if (s.tipo === 'borrador') {
      dichas = [];
      actual = vacia();
      mostrado = 0;
      repetidas = 0;
      citadas = 0;
    } else if (s.tipo === 'fin') {
      // La primera ya está a la vista. De las demás, una a medias no se entiende: no se muestra.
      const aMedias = s.motivo === 'cortada' && !TERMINADA.test(actual.texto);
      if (dichas.length > 0 && !aMedias) yield* cerrar(actual);
      actual = vacia();
    }
    yield s;
  }
  if (dichas.length > 0) yield* cerrar(actual);
}
