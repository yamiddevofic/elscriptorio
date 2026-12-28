import type { Numeral } from '../dominio/catecismo.ts';
import { llano } from '../dominio/palabras.ts';
import { ERRATAS, ERRATAS_PREVIAS } from './erratas.ts';
import { aOracion } from './extraer.ts';
import { leerColumnas, leerPagina, type NumeralOficial } from './vaticano.ts';

/** Las referencias van entre paréntesis en la página oficial y al pie en la edición impresa. */
export const sinReferencias = (texto: string): string => {
  let previo = '';
  let actual = texto;
  while (actual !== previo) {
    previo = actual;
    actual = actual.replace(/\([^()]*\)|\[[^[\]]*\]/g, ' ');
  }
  return actual;
};

const palabrasDe = (texto: string) => llano(sinReferencias(texto)).split(' ');

/** Cuántas palabras están en un texto y no en el otro, sin contar referencias, tildes ni signos. */
export function diferencias(uno: string, otro: string): number {
  const cuenta = new Map<string, number>();
  for (const p of palabrasDe(uno)) cuenta.set(p, (cuenta.get(p) ?? 0) + 1);
  for (const p of palabrasDe(otro)) cuenta.set(p, (cuenta.get(p) ?? 0) - 1);
  return [...cuenta.values()].reduce((suma, n) => suma + Math.abs(n), 0);
}

/** Tablas que solo tienen sentido leídas por columnas, y el numeral al que preceden. */
const TABLAS: Record<number, { titulo: string; contiene: string }> = {
  185: { titulo: 'El Credo', contiene: 'Símbolo de los Apóstoles' },
  2052: { titulo: 'Los Diez Mandamientos', contiene: 'Fórmula catequética' },
};

const RUBRICA = /^(?:(?:PRIMERA|SEGUNDA|TERCERA|CUARTA) (?:PARTE|SECCIÓN)|CAPÍTULO|ARTÍCULO)\b/;

function corregir(texto: string, erratas: typeof ERRATAS, numero: number): string {
  const errata = erratas[numero];
  if (!errata) return texto;
  if (texto.split(errata[0]).length !== 2) {
    throw new Error(`Cambió el numeral ${numero} en vatican.va: revisa erratas.ts.`);
  }
  return texto.replace(errata[0], errata[1]);
}

/** La página no siempre marca los títulos en negrita: también se reconocen por el índice impreso. */
export function reconocerTitulos(lugares: Pick<Numeral, 'titulo' | 'epigrafe'>[]) {
  const titulos = new Set(lugares.flatMap((n) => [llano(n.titulo), llano(n.epigrafe ?? '')]));
  return (texto: string): boolean => {
    const sinOrden = texto.replace(/^[IVX]+\.?\s+/, '');
    return (
      RUBRICA.test(texto) ||
      (/\p{Lu}/u.test(texto) && !/\p{Ll}/u.test(texto)) ||
      /^[IVX]+\.? \p{Lu}[^.]*$/u.test(texto) ||
      titulos.has(llano(texto)) ||
      titulos.has(llano(sinOrden))
    );
  };
}

/** El texto del numeral, sin los títulos de lo que sigue. */
export function textoOficial(
  { parrafos }: Pick<NumeralOficial, 'parrafos'>,
  esTitulo: (texto: string) => boolean,
): string {
  let fin = parrafos.length;
  while (fin > 1 && esTitulo(parrafos[fin - 1] ?? '')) fin -= 1;
  return parrafos.slice(0, fin).join('\n');
}

/**
 * Une dos lecturas independientes del Catecismo: de la edición impresa toma la estructura (partes,
 * títulos y epígrafes) y de vatican.va, el texto. Lo que no lleva número va con el numeral al que
 * antecede.
 */
export function componerCatecismo(
  impresos: Numeral[],
  paginas: { nombre: string; html: string }[],
): { numerales: Numeral[]; variantes: number[] } {
  const oficiales = new Map<number, NumeralOficial>();
  for (const { nombre, html } of paginas)
    for (const n of leerPagina(html, nombre)) oficiales.set(n.numero, n);

  const esTitulo = reconocerTitulos(impresos);

  const previoDe = (numero: number): string | null => {
    const anterior = oficiales.get(numero - 1)?.despues ?? [];
    const tabla = TABLAS[numero];
    if (tabla) {
      const pagina = paginas.find((p) => p.nombre === oficiales.get(numero - 1)?.pagina);
      if (!pagina) throw new Error(`Falta la página de «${tabla.titulo}».`);
      const nota = anterior.findLast((p) => p.texto.startsWith('*'))?.texto ?? [];
      return [`# ${tabla.titulo}`, ...leerColumnas(pagina.html, tabla.contiene)]
        .concat(nota)
        .join('\n');
    }
    const lineas = [
      ...anterior.map((p) => ({ ...p, titulo: p.titulo || esTitulo(p.texto) })),
      // Los títulos que abren la página son los del capítulo: ya están en la estructura.
      ...(oficiales.get(numero)?.antes ?? [])
        .filter((texto) => !esTitulo(texto))
        .map((texto) => ({ texto, titulo: false })),
    ].filter((p) => /\p{L}/u.test(p.texto));
    const primero = lineas.findIndex((p) => !p.titulo);
    if (primero < 0) return null;
    // Se conserva el título que encabeza el texto; los demás ya están en la estructura.
    const ultimo = lineas.findLastIndex((p) => !p.titulo);
    return lineas
      .slice(Math.max(0, primero - 1), ultimo + 1)
      .map((p) => (p.titulo ? `# ${aOracion(p.texto)}` : p.texto))
      .join('\n');
  };

  const variantes: number[] = [];
  const numerales = impresos.map((impreso) => {
    const { numero } = impreso;
    const oficial = oficiales.get(numero);
    if (!oficial) throw new Error(`El numeral ${numero} no aparece en vatican.va.`);
    const texto = corregir(textoOficial(oficial, esTitulo), ERRATAS, numero);
    const previo = previoDe(numero);
    if (diferencias(impreso.texto, texto) > 0) variantes.push(numero);
    return {
      ...impreso,
      texto,
      previo: previo && corregir(previo, ERRATAS_PREVIAS, numero),
      pagina: oficial.pagina,
    };
  });
  return { numerales, variantes };
}
