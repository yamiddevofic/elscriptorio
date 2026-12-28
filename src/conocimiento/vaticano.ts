/** Lee las páginas del Catecismo en vatican.va: la edición oficial en español. */
export interface Parrafo {
  /** Todo el párrafo va en negrita: es un título, no texto. */
  titulo: boolean;
  texto: string;
}

export interface NumeralOficial {
  numero: number;
  /** Textos sin número al comienzo de la página, antes de su primer numeral. */
  antes: string[];
  pagina: string;
  parrafos: string[];
  /** Lo que la página pone entre este numeral y el siguiente: títulos y textos sin número. */
  despues: Parrafo[];
}

const ENTIDADES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  nbsp: ' ',
  apos: "'",
  laquo: '«',
  raquo: '»',
  ldquo: '“',
  rdquo: '”',
  lsquo: '‘',
  rsquo: '’',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  iexcl: '¡',
  iquest: '¿',
  deg: '°',
  ordm: 'º',
  ordf: 'ª',
  middot: '·',
  bull: '•',
  sect: '§',
  dagger: '†',
  aelig: 'æ',
  AElig: 'Æ',
  oelig: 'œ',
  szlig: 'ß',
  shy: '',
  acute: '´',
  prime: '′',
  Prime: '″',
  times: '×',
  copy: '©',
};
const ACENTOS: Record<string, string> = {
  acute: '\u0301',
  grave: '\u0300',
  uml: '\u0308',
  circ: '\u0302',
  tilde: '\u0303',
  cedil: '\u0327',
  ring: '\u030a',
};

export function descifrar(html: string): string {
  return html.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (todo, dec, hex, nombre) => {
    if (dec) return String.fromCodePoint(Number(dec));
    if (hex) return String.fromCodePoint(Number.parseInt(hex, 16));
    if (nombre in ENTIDADES) return ENTIDADES[nombre] ?? todo;
    const [, letra, acento] =
      nombre.match(/^([a-z])(acute|grave|uml|circ|tilde|cedil|ring)$/i) ?? [];
    if (letra && acento) return (letra + ACENTOS[acento]).normalize('NFC');
    throw new Error(`Entidad desconocida en la página: ${todo}`);
  });
}

/** Señales de uso privado: no aparecen en ningún texto. */
const ABRE = '\ue000';
const CIERRA = '\ue001';

/** Los párrafos de la página, con la negrita señalada para distinguir números y títulos. */
function* leerParrafos(html: string): Generator<string> {
  const cuerpo = html
    .replace(/<(script|style|title|head)\b.*?<\/\1>|<!--.*?-->/gis, '')
    .replace(/[\s\u00a0]+|&nbsp;/g, ' ')
    .replace(
      /<br\s*\/?>|<\/?(?:p|td|tr|table|div|li|ul|ol|blockquote|h\d|hr|center)\b[^>]*>/gi,
      '\n',
    )
    .replace(/<(?:b|strong)\b[^>]*>/gi, ABRE)
    .replace(/<\/(?:b|strong)>/gi, CIERRA)
    .replace(/<[^>]+>/g, '');
  let abierta = false;
  for (const linea of descifrar(cuerpo).split('\n')) {
    // La negrita puede abarcar varios párrafos.
    const texto: string = (abierta ? ABRE : '') + linea;
    abierta = texto.lastIndexOf(ABRE) > texto.lastIndexOf(CIERRA);
    if (texto.replace(/[\ue000\ue001\s]/g, '')) yield texto;
  }
}

const sinNegrita = (texto: string) =>
  texto
    .replace(/[\ue000\ue001]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:)»”])/g, '$1')
    .replace(/([(«“¿¡])\s+/g, '$1')
    .replace(/([,;])(?=\p{L})/gu, '$1 ')
    .trim();
const esTitulo = (texto: string) =>
  /\p{L}/u.test(texto) && !/[\p{L}\p{N}]/u.test(texto.replace(/\ue000[^\ue001]*(?:\ue001|$)/g, ''));

export function leerPagina(html: string, pagina: string): NumeralOficial[] {
  const numerales: NumeralOficial[] = [];
  const antes: string[] = [];
  for (const parrafo of leerParrafos(html)) {
    const ultimo = numerales.at(-1);
    const [, cifra, resto = ''] =
      parrafo.match(/^\s*\ue000\s*(\d{1,4})(?:[\s.]*\ue001[\s.]*|[\s.]+)(.*)$/su) ??
      parrafo.match(/^\s*(\d{1,4})\.?\s+(\D.*)$/su) ??
      [];
    const numero = Number(cifra);
    if (cifra && (ultimo ? numero === ultimo.numero + 1 : parrafo.includes(ABRE))) {
      const texto = sinNegrita(resto);
      numerales.push({
        numero,
        pagina,
        antes: ultimo ? [] : antes,
        parrafos: texto ? [texto] : [],
        despues: [],
      });
    } else if (ultimo) {
      const texto = sinNegrita(parrafo);
      const titulo = esTitulo(parrafo);
      if (titulo || ultimo.despues.length > 0) ultimo.despues.push({ titulo, texto });
      else ultimo.parrafos.push(texto);
    } else if (!esTitulo(parrafo)) antes.push(sinNegrita(parrafo));
  }
  return numerales;
}

/** Las páginas del libro, en el orden de su índice. */
export const paginasDelIndice = (html: string): string[] => [
  ...new Set(
    [...html.matchAll(/href="((?:p\d\w*|prologue)_sp\.html)/g)].flatMap(
      ([, pagina]) => pagina ?? [],
    ),
  ),
];

/**
 * El Credo y los Diez Mandamientos vienen en una tabla con una versión por columna. Leída por
 * filas mezclaría las versiones: se devuelve cada columna entera, con su título.
 */
export function leerColumnas(html: string, titulo: string): string[] {
  const tabla = [...html.matchAll(/<table\b(?:(?!<table\b).)*?<\/table>/gis)].find(([t]) =>
    descifrar(t).includes(titulo),
  )?.[0];
  if (!tabla) throw new Error(`No aparece la tabla «${titulo}».`);
  const columnas: string[][] = [];
  for (const [fila] of tabla.matchAll(/<tr\b.*?<\/tr>/gis)) {
    const celdas = [...fila.matchAll(/<td\b.*?<\/td>/gis)].map(([celda]) =>
      sinNegrita([...leerParrafos(celda)].join(' ')),
    );
    if (celdas.length < 2) continue;
    celdas.forEach((texto, i) => {
      columnas[i] ??= [];
      if (texto) columnas[i].push(texto);
    });
  }
  return columnas.flatMap(([nombre, ...textos]) => (nombre ? [`# ${nombre}`, ...textos] : []));
}
