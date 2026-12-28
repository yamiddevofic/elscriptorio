import { llano } from '../dominio/palabras.ts';
import type { SucesoModelo } from './puerto.ts';

/** Con menos palabras suele ser un término («pecado original»), no una cita. */
const MINIMO_DE_CITA = 4;
/** Unas comillas abiertas durante más texto que esto se dan por olvidadas. */
const MAX_ABIERTA = 900;
const CIERRE: Record<string, string> = { '«': '»', '“': '”', '"': '"' };

/** Los libros de la Biblia como los escriben el Catecismo y los modelos, sin tildes ni espacios. */
const LIBROS = [
  'gn genesis',
  'ex exodo',
  'lv levitico',
  'nm numeros',
  'dt deuteronomio',
  'jos josue',
  'jc jueces',
  'rt rut',
  '1s 1sam 1samuel',
  '2s 2sam 2samuel',
  '1r 1re 1reyes',
  '2r 2re 2reyes',
  '1cro 1cronicas',
  '2cro 2cronicas',
  'esd esdras',
  'ne nehemias',
  'tb tobias',
  'jdt judit',
  'est ester',
  '1m 1mac 1macabeos',
  '2m 2mac 2macabeos',
  'jb job',
  'sal salmo salmos',
  'pr prov proverbios',
  'qo ecl eclesiastes qohelet',
  'ct cantar',
  'sb sab sabiduria',
  'si eclo eclesiastico siracida',
  'is isaias',
  'jr jer jeremias',
  'lm lamentaciones',
  'ba baruc',
  'ez ezequiel',
  'dn daniel',
  'os oseas',
  'jl joel',
  'am amos',
  'jon jonas',
  'mi miqueas',
  'na nahum',
  'ha habacuc',
  'so sofonias',
  'ag ageo',
  'za zacarias',
  'ml malaquias',
  'mt mateo',
  'mc marcos',
  'lc lucas',
  'jn juan',
  'hch hechos',
  'rm rom romanos',
  '1co 1cor 1corintios',
  '2co 2cor 2corintios',
  'ga gal galatas',
  'ef efesios',
  'flp filipenses',
  'col colosenses',
  '1ts 1tes 1tesalonicenses',
  '2ts 2tes 2tesalonicenses',
  '1tm 1tim 1timoteo',
  '2tm 2tim 2timoteo',
  'tt tito',
  'flm filemon',
  'hb heb hebreos',
  'st santiago',
  '1p 1pe 1pedro',
  '2p 2pe 2pedro',
  '1jn 1juan',
  '2jn 2juan',
  '3jn 3juan',
  'judas',
  'ap apocalipsis',
];
const LIBRO = new Map(
  LIBROS.flatMap((nombres, i) => nombres.split(' ').map((nombre) => [nombre, i] as const)),
);

/** «Jn 3, 16», «1 Co 13,12», «Mateo 16:18-19»: libro, capítulo y primer versículo. */
const VERSICULO =
  /((?:[1-3]\s?)?\p{Lu}\p{L}{1,14})\.?\s*(\d{1,3})\s*[,:]\s*(\d{1,3})(?:\s*[-–]\s*\d{1,3})?/gu;
/** Tras un libro pueden venir varios pasajes suyos: «Mt 5,3-12; 6,9.13». */
const PASAJES =
  /((?:[1-3]\s?)?\p{Lu}\p{L}{1,14})\.?\s*((?:\d{1,3}\s*[,:]\s*\d{1,3}(?:\.\d{1,3}|\s*[-–]\s*\d{1,3})*\s*;?\s*)+)/gu;
/** Lo que podría ser el comienzo de una referencia que aún no ha llegado entera, con su espacio. */
const A_MEDIAS =
  /\s*(?:\([^()]{0,120}|(?<![\p{L}\d])(?:[1-3]\s?)?\p{Lu}\p{L}{0,14}\.?\s*[\d\s,:\-–]{0,12}|(?<![\p{L}\d])[1-3]\s?)?$/u;

const libroDe = (nombre: string) => LIBRO.get(llano(nombre).replaceAll(' ', ''));

/** Los versículos que nombra un texto, uno por uno. */
function versiculosDe(texto: string): Set<string> {
  const hallados = new Set<string>();
  for (const [, nombre = '', lista = ''] of texto.matchAll(PASAJES)) {
    const libro = libroDe(nombre);
    if (libro === undefined) continue;
    for (const [, capitulo, versos = ''] of lista.matchAll(/(\d+)\s*[,:]\s*([\d\s.\-–]+)/g))
      for (const [, desde, hasta] of versos.matchAll(/(\d+)(?:\s*[-–]\s*(\d+))?/g))
        for (let v = Number(desde); v <= Number(hasta ?? desde); v++)
          hallados.add(`${libro} ${capitulo},${v}`);
  }
  return hallados;
}

/**
 * Lo que va entre comillas tiene que estar en los textos consultados, y los versículos también
 * (AGENTS.md §6). Si no, se quitan las comillas, que lo harían pasar por literal, o el número del
 * versículo. Pedírselo al modelo no basta: esto se cumple aunque desobedezca.
 */
export async function* conFidelidad(
  sucesos: AsyncIterable<SucesoModelo>,
  /** Se lee al llegar cada cita: el modelo puede consultar más textos por el camino. */
  consultados: () => string[],
): AsyncGenerator<SucesoModelo> {
  /** Lo que se retiene desde que se abren unas comillas hasta que se cierran. */
  let cola: SucesoModelo[] = [];
  let cierre = '';
  let largo = 0;
  let resto = '';

  const esLiteral = (cita: string) => {
    const trozos = cita
      .split(/\[?(?:\.{3}|…)\]?/)
      .map(llano)
      .filter(Boolean);
    if (trozos.join(' ').split(' ').length < MINIMO_DE_CITA) return true;
    // Quien cita suele saltarse las referencias que el texto lleva entre paréntesis.
    const textos = consultados()
      .flatMap((t) => [t, t.replace(/\([^()]*\)/g, ' ')])
      .map((t) => ` ${llano(t)} `);
    return textos.some((texto) => trozos.every((trozo) => texto.includes(` ${trozo} `)));
  };

  const conVersiculos = (texto: string) => {
    if (!/\d\s*[,:]\s*\d/.test(texto)) return texto;
    let conocidos: Set<string> | undefined;
    const consta = (nombre: string, capitulo: string, verso: string) => {
      const libro = libroDe(nombre);
      if (libro === undefined) return true;
      conocidos ??= versiculosDe(consultados().join('\n'));
      return conocidos.has(`${libro} ${capitulo},${verso}`);
    };
    return texto
      .replace(/\s*\(([^()]*)\)/g, (todo, dentro: string) =>
        [...dentro.matchAll(VERSICULO)].every(([, n = '', c = '', v = '']) => consta(n, c, v))
          ? todo
          : '',
      )
      .replace(VERSICULO, (todo, n: string, c: string, v: string) => (consta(n, c, v) ? todo : n));
  };

  /** Devuelve lo retenido; sin comillas si no era literal. */
  const soltar = (cerrada: boolean): SucesoModelo[] => {
    const sucesosRetenidos = cola;
    const cita = cola.map((s) => (s.tipo === 'texto' ? s.texto : '')).join('');
    cola = [];
    cierre = '';
    largo = 0;
    if (!cerrada || esLiteral(cita.slice(1, -1))) return sucesosRetenidos;
    const textos = sucesosRetenidos.filter((s) => s.tipo === 'texto');
    const primero = textos[0];
    const ultimo = textos.at(-1);
    return sucesosRetenidos.map((s) => {
      if (s.tipo !== 'texto') return s;
      const desde = s === primero ? 1 : 0;
      const hasta = s === ultimo ? -1 : undefined;
      return { tipo: 'texto', texto: s.texto.slice(desde, hasta) };
    });
  };

  function* pasar(texto: string): Generator<SucesoModelo> {
    let falta = conVersiculos(texto);
    while (falta) {
      if (!cierre) {
        const i = falta.search(/[«“"]/);
        if (i < 0) {
          yield { tipo: 'texto', texto: falta };
          return;
        }
        if (i > 0) yield { tipo: 'texto', texto: falta.slice(0, i) };
        cierre = CIERRE[falta[i] ?? ''] ?? '"';
        cola = [{ tipo: 'texto', texto: falta[i] ?? '' }];
        falta = falta.slice(i + 1);
        continue;
      }
      const fin = falta.indexOf(cierre);
      const trozo = fin < 0 ? falta : falta.slice(0, fin + 1);
      cola.push({ tipo: 'texto', texto: trozo });
      largo += trozo.length;
      falta = falta.slice(trozo.length);
      if (fin >= 0) yield* soltar(true);
      else if (largo > MAX_ABIERTA) yield* soltar(false);
    }
  }

  for await (const s of sucesos) {
    if (s.tipo === 'texto') {
      const texto = resto + s.texto;
      const espera = A_MEDIAS.exec(texto)?.index ?? texto.length;
      resto = texto.slice(espera);
      yield* pasar(texto.slice(0, espera));
      continue;
    }
    if (resto) {
      const texto = resto;
      resto = '';
      yield* pasar(texto);
    }
    if (s.tipo === 'borrador') {
      cola = [];
      cierre = '';
      largo = 0;
    } else if (cierre && s.tipo === 'cita') {
      cola.push(s);
      continue;
    } else if (cierre) yield* soltar(false);
    yield s;
  }
  if (resto) yield* pasar(resto);
  if (cierre) yield* soltar(false);
}
