import type { Numeral } from './catecismo.ts';
import { textoCompleto } from './cita.ts';
import type { Material } from './cuaderno.ts';
import { frasesDe, recortada } from './fragmento.ts';
import { llano } from './palabras.ts';

export const TEMAS = {
  fe: 'Fe y doctrina',
  biblia: 'Biblia',
  iglesia: 'Iglesia',
  sacramentos: 'Sacramentos',
  liturgia: 'Liturgia',
  moral: 'Vida moral',
  oracion: 'Oración',
} as const;
export type Tema = keyof typeof TEMAS;
export const esTema = (valor: string): valor is Tema => Object.hasOwn(TEMAS, valor);

export interface DatosTermino {
  termino: string;
  /** Otras maneras de nombrarlo, para encontrarlo y reconocerlo en una pregunta. */
  formas: string[];
  tema: Tema;
  /** El primero es el que mejor lo define. */
  numerales: number[];
  /**
   * Dónde empieza la definición dentro del numeral, cuando no es la frase que se elegiría sola.
   */
  desde?: string;
  /** Vacía si basta con lo que dice el Catecismo: se cita su frase, no una redacción nuestra. */
  definicion: string;
}

/**
 * - `catecismo`: lo define una frase literal de un numeral.
 * - `borrador`: lo redactó una IA y nadie lo ha revisado; no se usa para responder.
 * - `revisado`: lo escribió, corrigió o aprobó la persona.
 */
export type EstadoTermino = 'catecismo' | 'borrador' | 'revisado';

export interface Termino extends DatosTermino {
  /** El nombre sin tildes ni mayúsculas. */
  clave: string;
  estado: EstadoTermino;
  /** Está en el diccionario de partida: si se borra lo propio, vuelve a verse este. */
  dePartida: boolean;
}

export interface RepositorioTerminos {
  listar(): DatosTermino[];
  /** Sustituye al que tenga el mismo nombre. Devuelve su clave. */
  guardar(datos: DatosTermino): string;
  borrar(clave: string): void;
}

export const claveDeTermino = llano;

const porNombre = new Intl.Collator('es').compare;

/** Una entrada como está escrita en `contenido/diccionario.json`: lo que falta queda vacío. */
export type EntradaDePartida = Pick<DatosTermino, 'termino' | 'tema'> & Partial<DatosTermino>;

export const completarPartida = (entradas: EntradaDePartida[]): DatosTermino[] =>
  entradas.map((e) => ({ formas: [], numerales: [], definicion: '', ...e }));

/** El diccionario que se ve: el de partida, con lo que la persona añadió o cambió por encima. */
export function reunirTerminos(partida: DatosTermino[], propios: DatosTermino[]): Termino[] {
  const reunidos = new Map<string, Termino>();
  for (const datos of partida) {
    const clave = claveDeTermino(datos.termino);
    const estado = datos.definicion ? 'borrador' : 'catecismo';
    reunidos.set(clave, { ...datos, clave, estado, dePartida: true });
  }
  for (const datos of propios) {
    const clave = claveDeTermino(datos.termino);
    const original = reunidos.get(clave);
    // Si solo cambió sus otros nombres, sigue citando la misma frase del mismo numeral.
    const desde = original?.numerales[0] === datos.numerales[0] ? original?.desde : undefined;
    reunidos.set(clave, {
      ...datos,
      ...(desde && { desde }),
      clave,
      estado: 'revisado',
      dePartida: !!original,
    });
  }
  return [...reunidos.values()].sort((a, b) => porNombre(a.termino, b.termino));
}

/** «los sacramentos» y «sacramento» nombran lo mismo; «sacerdotes» y «sacerdote» quedan sin «e». */
const singular = (palabra: string) =>
  palabra.length > 4 ? palabra.replace(/(?:(?<=[^aeiou])es?|s)$/, '') : palabra;
const comparable = (texto: string) => llano(texto).split(' ').map(singular);

const LARGO_DEFINICION = 420;
const palabras = (lista: string) => new Set(lista.split(' '));
const VERBOS = palabras(
  'es son significa significan consiste consisten designa designan comprende expresa',
);
const VERBOS_CON_SE = palabras('llama llaman define');
/** «Es también» o «es así» añaden algo, pero no dicen qué es. */
const NO_DEFINEN = palabras('tambien asi por');
/** Lo que puede ir delante cuando la frase empieza por el término. */
const ENCABEZAN = palabras('el la los las un una por llamamos se llama');
/** «Se llama purgatorio», «con el nombre de Pentecostés»: hasta tres palabras antes. */
const SE_LLAMA = / (?:llama(?:da|do|das|dos|mos)?|denomina\w*|nombre de|es decir) (?:\w+ ){0,3}$/;

const mismaPalabra = (una: string, otra: string) =>
  una.startsWith(otra) && ['', 'e', 's', 'es'].includes(una.slice(otra.length));

/** Cuánto se parece una frase, ya partida en palabras llanas, a la definición de algo. */
function puntosDe(frase: string[], nombre: string[]): number {
  const verboEn = (i: number) => {
    const palabra = frase[i] ?? '';
    return VERBOS.has(palabra) || (palabra === 'se' && VERBOS_CON_SE.has(frase[i + 1] ?? ''))
      ? i + (palabra === 'se' ? 2 : 1)
      : 0;
  };
  /** Lo que sigue al primer verbo que haya a esa distancia; nulo si no hay. */
  const trasVerbo = (desde: number, distancia: number): string | undefined => {
    for (let i = desde; i <= desde + distancia; i++) if (verboEn(i)) return frase[verboEn(i)];
    return undefined;
  };
  let puntos = 0;
  for (let i = 0; i + nombre.length <= frase.length; i++) {
    if (!nombre.every((p, j) => mismaPalabra(frase[i + j] ?? '', p))) continue;
    const fin = i + nombre.length;
    const encabeza = frase.slice(0, i).every((p) => ENCABEZAN.has(p));
    const definido = trasVerbo(fin, 3);
    const antes = ` ${frase.slice(Math.max(0, i - 5), i).join(' ')} `;
    if (encabeza && definido && !NO_DEFINEN.has(definido)) return 5;
    if (SE_LLAMA.test(antes)) puntos = Math.max(puntos, 4);
    else if (trasVerbo(fin, 2)) puntos = Math.max(puntos, 3);
    else puntos = Math.max(puntos, encabeza ? 2 : 1);
  }
  return puntos;
}

/** «El sentido literal.» encabeza el párrafo y «entendemos:» lo anuncia: solas no dicen nada. */
const FRASE_CORTA = 60;
const incompleta = (frase: string) => frase.length < FRASE_CORTA || frase.endsWith(':');

/** La definición que empieza en ese punto del texto; nula si ya no está ahí. */
export function definicionDesde(texto: string, desde: string): string | null {
  const lugar = texto.indexOf(desde);
  if (lugar < 0) return null;
  const frase = conLoQueSigue(frasesDe(texto.slice(lugar)), 0);
  if (!/^\p{Ll}/u.test(frase)) return frase;
  // En medio de una enumeración basta con su parte, y se avisa de que no empieza ni acaba ahí.
  const parte = frase.split(';')[0] ?? '';
  return `…${parte}${parte.length < frase.length ? '…' : ''}`;
}

/** La frase del numeral que dice qué es el término, tal como está escrita. */
export function fraseQueDefine(texto: string, nombres: string[]): string {
  const frases = frasesDe(texto);
  if (frases.length === 1) return conLoQueSigue(frases, 0);
  const suyas = nombres.map(comparable);
  let mejor = 0;
  let puntos = 0;
  frases.forEach((frase, i) => {
    const llana = llano(frase).split(' ');
    const suyos = Math.max(...suyas.map((nombre) => puntosDe(llana, nombre)));
    if (suyos > puntos) {
      mejor = i;
      puntos = suyos;
    }
  });
  return conLoQueSigue(frases, mejor);
}

function conLoQueSigue(frases: string[], i: number): string {
  const frase = frases[i] ?? '';
  const siguiente = incompleta(frase) ? (frases[i + 1] ?? '') : '';
  return recortada(`${frase} ${siguiente}`, LARGO_DEFINICION);
}

/** Lo que se lee al buscar el término: lo escrito o, si no, la frase del Catecismo que lo define. */
export function definicionDe(
  { termino, formas, definicion, desde }: DatosTermino,
  numeral: Pick<Numeral, 'previo' | 'texto'> | undefined,
): string {
  if (definicion) return definicion;
  if (!numeral?.texto) return '';
  const senalada = desde ? definicionDesde(textoCompleto(numeral), desde) : null;
  return senalada ?? fraseQueDefine(numeral.texto, [termino, ...formas]);
}

/**
 * Prepara la búsqueda de términos dentro de un texto. Gana el nombre más largo: en «sacramento del
 * Orden» no se reconoce además «sacramento».
 */
export function crearReconocedor<T extends DatosTermino>(terminos: T[]): (texto: string) => T[] {
  const porNombre = new Map<string, T>();
  let largo = 1;
  for (const termino of terminos) {
    for (const nombre of [termino.termino, ...termino.formas]) {
      const palabras = comparable(nombre);
      const clave = palabras.join(' ');
      if (!porNombre.has(clave)) porNombre.set(clave, termino);
      largo = Math.max(largo, palabras.length);
    }
  }
  return (texto) => {
    const palabras = comparable(texto);
    const hallados = new Set<T>();
    for (let i = 0; i < palabras.length; ) {
      let avance = 1;
      for (let n = Math.min(largo, palabras.length - i); n > 0; n--) {
        const termino = porNombre.get(palabras.slice(i, i + n).join(' '));
        if (!termino) continue;
        hallados.add(termino);
        avance = n;
        break;
      }
      i += avance;
    }
    return [...hallados];
  };
}

/** Lo que la IA lee del diccionario. Los borradores no: nadie ha comprobado aún que sean ciertos. */
export const materialesDeTerminos = (terminos: Termino[]): Material[] =>
  terminos
    .filter((t) => t.estado === 'revisado' && t.definicion)
    .map(({ clave, termino, definicion, numerales }) => ({
      clase: 'termino',
      id: clave,
      trozo: 0,
      titulo: termino,
      texto: definicion,
      numero: numerales[0] ?? null,
    }));
