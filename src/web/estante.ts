import { DOCUMENTOS, type DocumentoOficial } from '../conocimiento/catalogo-fuentes.ts';
import { CATECISMOS_ANTIGUOS, rutaAntigua } from '../conocimiento/catecismos-antiguos.ts';
import type { SeccionVista } from './consultas.ts';
import { azar } from './escena/azar.ts';

/** Una obra de la Biblioteca, en la lista y en el estante. */
export interface Obra {
  id: string;
  titulo: string;
  detalle: string;
  ruta: string;
  /** La colección que le da color. */
  coleccion: string;
  /** Las colecciones en preparación aún no tienen contenido: su libro solo está dibujado. */
  clase: 'antiguo' | 'documento' | 'coleccion';
  /** Lo que lleva el lomo de un libro antiguo, en vez del título. */
  lomo?: [string, string];
}

/** El primero que coincida con los temas de un documento decide su color. */
const COLECCION_DE_TEMA: [tema: string, coleccion: string][] = [
  ['arte sacro', 'arte'],
  ['símbolos cristianos', 'simbolos'],
  ['Biblia', 'escritura'],
  ['historia de la Iglesia', 'historia'],
  ['Iglesia', 'historia'],
  ['santos', 'santos'],
  ['liturgia', 'liturgia'],
];
export const coleccionDe = ({ temas }: DocumentoOficial) =>
  COLECCION_DE_TEMA.find(([tema]) => temas.includes(tema))?.[1] ?? 'historia';

export const ANTIGUOS: Obra[] = CATECISMOS_ANTIGUOS.map((c) => ({
  id: c.id,
  titulo: c.titulo,
  detalle: `${c.autor}. ${c.edicion}`,
  ruta: rutaAntigua(c.id),
  coleccion: 'antiguo',
  clase: 'antiguo',
  lomo: [c.autor.split(' ').at(-1) ?? c.autor, String(c.anio)],
}));

export const OFICIALES: Obra[] = DOCUMENTOS.map((d) => ({
  id: d.id,
  titulo: d.titulo,
  detalle: d.institucion,
  ruta: `/biblioteca/fuentes/${d.id}`,
  coleccion: coleccionDe(d),
  clase: 'documento',
}));

export const enPreparacion = (secciones: SeccionVista[]): Obra[] =>
  secciones.map(({ slug, nombre }) => ({
    id: slug,
    titulo: nombre,
    detalle: 'Colección en preparación',
    ruta: `/biblioteca/${slug}`,
    coleccion: slug,
    clase: 'coleccion',
  }));

/** Un libro en el estante, en unidades de la escena. `x` es el centro de su lomo. */
export interface Puesto {
  x: number;
  grosor: number;
  alto: number;
  fondo: number;
  /** Cuánto se recuesta sobre el de su izquierda, en radianes. */
  inclinado: number;
}

const HOLGURA = 0.012;
const RECUESTO = 0.13;
/** Entre los libros que ya se pueden leer y los que están en preparación. */
const SEPARACION = 0.3;

/** Reparte los libros de izquierda a derecha. Siempre igual: un estante no cambia al recargar. */
export function colocarEnEstante(obras: Obra[]): { puestos: Puesto[]; ancho: number } {
  const sortear = azar(1545);
  const puestos: Puesto[] = [];
  let borde = 0;
  let vecino = 0;
  obras.forEach((obra, i) => {
    const [a, b, c] = [sortear(), sortear(), sortear()];
    const medida = {
      antiguo: { grosor: 0.36, alto: 1.62, fondo: 1.12 },
      documento: { grosor: 0.21 + a * 0.15, alto: 1.78 + b * 0.4, fondo: 1.3 + c * 0.12 },
      // Una serie: todos los tomos iguales.
      coleccion: { grosor: 0.25, alto: 1.9, fondo: 1.32 },
    }[obra.clase];
    const { grosor, alto } = medida;
    const siguiente = obras[i + 1];
    // El último antes de un hueco se recuesta, como en cualquier estante a medio llenar.
    const cierra = siguiente !== undefined && siguiente.clase !== obra.clase;
    const inclinado = cierra && obra.clase === 'documento' && i > 0 ? RECUESTO : 0;
    const ancho = grosor * Math.cos(inclinado);
    const x = borde + Math.min(alto, vecino) * Math.sin(inclinado) + ancho / 2;
    puestos.push({ ...medida, x, inclinado });
    borde = x + ancho / 2 + (cierra && inclinado ? SEPARACION : HOLGURA);
    vecino = alto;
  });
  const ancho = Math.max(0, borde - HOLGURA);
  return { puestos: puestos.map((p) => ({ ...p, x: p.x - ancho / 2 })), ancho };
}

/** Qué libro hay en ese punto del frente del estante. */
export function libroEn(puestos: Puesto[], x: number, y: number): number | null {
  const i = puestos.findIndex((p) => {
    const eje = p.x - y * Math.tan(p.inclinado);
    return y >= 0 && y <= p.alto && Math.abs(x - eje) <= p.grosor / 2 + HOLGURA;
  });
  return i < 0 ? null : i;
}
