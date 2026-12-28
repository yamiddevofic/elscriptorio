import { type Numeral, TOTAL_NUMERALES } from '../dominio/catecismo.ts';

interface Fuente {
  tamano: number;
  serif: boolean;
  color: string;
}

interface Linea {
  izquierda: number;
  fuente: Fuente;
  negrita: boolean;
  texto: string;
}

const ENTIDADES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#34;': '"',
  '&#39;': "'",
};

const NOTA = '#666666';
const ROTULO = '#444444';
const TITULO = '#ed3321';
const TEXTO = '#000000';
const PARTES = ['PRIMERA PARTE', 'SEGUNDA PARTE', 'TERCERA PARTE', 'CUARTA PARTE'];
/** La primera línea de un párrafo entra al menos esto respecto del margen del texto. */
const MARGEN = 115;

const limpiar = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&(?:amp|lt|gt|quot|#34|#39);/g, (e) => ENTIDADES[e] ?? e)
    .replace(/[\s\u00a0]+/g, ' ');

const clave = (texto: string) => texto.toLocaleUpperCase('es').replace(/[^\p{L}\p{N}]/gu, '');

function* leerLineas(xml: string): Generator<Linea | 'pagina'> {
  const fuentes = new Map<string, Fuente>();
  const patron =
    /<page |<fontspec\s+id="(\d+)" size="(\d+)" family="([^"]+)" color="([^"]+)"|<text top="-?\d+" left="(-?\d+)" width="-?\d+" height="-?\d+" font="(\d+)">(.*?)<\/text>/g;
  for (const m of xml.matchAll(patron)) {
    if (m[1] !== undefined) {
      fuentes.set(m[1], {
        tamano: Number(m[2]),
        serif: m[3]?.includes('Serif') ?? false,
        color: m[4] ?? '',
      });
    } else if (m[6] !== undefined) {
      const fuente = fuentes.get(m[6]);
      if (!fuente) throw new Error(`El XML usa una fuente sin declarar: ${m[6]}.`);
      const interior = m[7] ?? '';
      yield {
        izquierda: Number(m[5]),
        fuente,
        negrita: interior.includes('<b>'),
        texto: limpiar(interior),
      };
    } else yield 'pagina';
  }
}

/** Une dos trozos de texto de líneas consecutivas o de la misma línea. */
function unir(previo: string, trozo: string): string {
  if (!previo) return trozo.trimStart();
  if (/[-–]$/.test(previo) && !/\s[-–]$/.test(previo)) return previo + trozo.trimStart();
  if (/^\s*[.,;:)»”’!?\]]/.test(trozo)) return previo.trimEnd() + trozo.trimStart();
  if (/[(«“‘¿¡[]$/.test(previo)) return previo + trozo.trimStart();
  return `${previo.trimEnd()} ${trozo.trimStart()}`;
}

/** Palabras que conservan la mayúscula inicial dentro de un título. */
const PROPIAS = new Set(
  `dios cristo christi capitis jesucristo jesús israel iglesia padre hijo señor maría virgen madre
  maestra espíritu santo santísima trinidad creador todopoderoso poncio pilato pueblo cuerpo templo
  bautismo eucaristía confirmación penitencia reconciliación unción orden matrimonio
  evangelio sagrada escritura antiguo testamento`.split(/\s+/),
);

/** Los títulos impresos en mayúsculas se leen mejor, y se vocalizan mejor, en tipo oración. */
export function aOracion(titulo: string): string {
  if (/\p{Ll}/u.test(titulo)) return titulo;
  const [, orden = '', resto = titulo] = titulo.match(/^([IVX]+\. )(.*)$/su) ?? [];
  const minusculas = resto.toLocaleLowerCase('es');
  const oracion = minusculas.replace(/\p{L}+/gu, (palabra, lugar: number) => {
    const abre = /(?:^|- )[“«¿¡]?$/u.test(minusculas.slice(0, lugar));
    if (!abre && !PROPIAS.has(palabra)) return palabra;
    return palabra.charAt(0).toLocaleUpperCase('es') + palabra.slice(1);
  });
  return orden + oracion;
}

/**
 * Un título de varias líneas y dos títulos seguidos se ven igual en la página. El índice del
 * libro los distingue: vale el tramo final más largo que sea una entrada suya.
 */
function resolverEpigrafe(lineas: string[], indice: Map<string, string>): string | null {
  for (let i = 0; i < lineas.length; i++) {
    const entrada = indice.get(clave(lineas.slice(i).reduce(unir)));
    if (entrada) return entrada;
  }
  return lineas.length > 0 ? aOracion(lineas.reduce(unir)) : null;
}

/**
 * Lee el XML de `pdftohtml` de la edición del Opus Dei (versión 2-8-2018). Cada función del
 * texto tiene ahí su propia tipografía: así se distinguen numerales, títulos y llamadas de nota
 * sin adivinar por el contenido.
 */
export function extraerNumerales(xml: string): Numeral[] {
  const numerales: Numeral[] = [];
  const indice = new Map<string, string>();
  let actual: { numeral: Numeral; parrafos: string[]; tamano: number } | null = null;
  let parte = 0;
  let titulo = 'Prólogo';
  let epigrafe: string[] = [];
  const epigrafes = new Map<number, string[]>();
  let previa: 'titulo' | 'epigrafe' | 'otra' = 'otra';
  let terminado = false;

  const cerrar = () => {
    if (!actual) return;
    // En el prólogo, los nombres de las cuatro partes van en cursiva, sin tipografía de título.
    const rotulo = actual.parrafos.at(-1);
    if (rotulo && /^(?:Primera|Segunda|Tercera|Cuarta) parte: /.test(rotulo)) {
      actual.parrafos.pop();
      epigrafe = [rotulo.trim()];
    }
    actual.numeral.texto = actual.parrafos.map((p) => p.trim()).join('\n');
    numerales.push(actual.numeral);
    actual = null;
  };

  for (const linea of leerLineas(xml)) {
    if (linea === 'pagina') {
      if (actual?.numeral.numero === TOTAL_NUMERALES) {
        cerrar();
        terminado = true;
      }
      continue;
    }
    const { fuente, negrita, izquierda } = linea;
    const texto = linea.texto.trim();

    if (terminado) {
      // El índice final trae los epígrafes en minúscula; en el cuerpo están en mayúsculas.
      const entrada = texto.replace(/^–\s*/, '');
      if (!fuente.serif && /\p{Ll}/u.test(entrada)) indice.set(clave(entrada), entrada);
      continue;
    }
    if (!texto || fuente.color === NOTA) continue;

    // Las remisiones a otros numerales van en palo seco negro, del tamaño del texto corrido.
    const remision = !fuente.serif && fuente.color === TEXTO && fuente.tamano >= 20;
    if (!fuente.serif && !remision) {
      const numero = /^\d{1,4}$/.test(texto) ? Number(texto) : Number.NaN;
      const esperado: number = (actual?.numeral.numero ?? numerales.at(-1)?.numero ?? 0) + 1;
      if (negrita && fuente.color === ROTULO && numero === esperado) {
        cerrar();
        actual = {
          numeral: { numero, parte, titulo, epigrafe: null, previo: null, texto: '', pagina: null },
          parrafos: [],
          tamano: fuente.tamano,
        };
        epigrafes.set(numero, epigrafe);
        previa = 'otra';
        continue;
      }
      // Antes del primer numeral solo hay portada e índice.
      if (!actual && numerales.length === 0) continue;
      cerrar();
      if (fuente.color === TITULO) {
        titulo = previa === 'titulo' ? unir(titulo, texto) : texto;
        epigrafe = [];
        previa = 'titulo';
      } else if (negrita && fuente.color !== ROTULO) {
        epigrafe = previa === 'epigrafe' ? [...epigrafe, texto] : [texto];
        previa = 'epigrafe';
      } else {
        const lugar = PARTES.findIndex((p) => texto.startsWith(p));
        if (lugar >= 0) parte = lugar + 1;
        previa = 'otra';
      }
      continue;
    }

    // Entre un título y el numeral siguiente puede haber un lema: no pertenece al anterior.
    if (!actual) continue;
    const ultimo = actual.parrafos.length - 1;
    const abre =
      ultimo < 0 ||
      fuente.tamano !== actual.tamano ||
      (fuente.tamano >= 22 && izquierda > MARGEN + 20 && izquierda < MARGEN + 60);
    if (abre) actual.parrafos.push(linea.texto.trimStart());
    else actual.parrafos[ultimo] = unir(actual.parrafos[ultimo] ?? '', linea.texto);
    actual.tamano = fuente.tamano;
  }
  cerrar();

  for (const n of numerales) {
    n.titulo = indice.get(clave(n.titulo)) ?? aOracion(n.titulo);
    n.epigrafe = resolverEpigrafe(epigrafes.get(n.numero) ?? [], indice);
  }
  return numerales;
}
