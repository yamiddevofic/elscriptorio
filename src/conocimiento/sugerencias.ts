import type { RepositorioCatecismo } from '../dominio/catecismo.ts';
import { tramo } from '../dominio/cita.ts';
import { raiz, terminos } from '../dominio/palabras.ts';
import type { RepositorioSecciones } from '../dominio/seccion.ts';
import { DOCUMENTOS } from './catalogo-fuentes.ts';
import { CATECISMOS_ANTIGUOS, rutaAntigua } from './catecismos-antiguos.ts';

/** Lo que se puede abrir en la biblioteca, con las palabras por las que se encuentra. */
const PUBLICACIONES = [
  ...DOCUMENTOS.map((d) => ({
    titulo: d.titulo,
    detalle: d.institucion,
    ruta: `/biblioteca/fuentes/${d.id}`,
    palabras: `${d.titulo} ${d.institucion} ${d.temas.join(' ')}`,
  })),
  ...CATECISMOS_ANTIGUOS.map((c) => ({
    titulo: c.titulo,
    detalle: `${c.autor} · Catecismo antiguo`,
    ruta: rutaAntigua(c.id),
    palabras: `${c.autor} catecismo antiguo`,
  })),
].map((p) => ({ ...p, conocidas: new Set(terminos(p.palabras, 100).map(raiz)) }));

export interface Sugerencia {
  tipo: 'seccion' | 'numeral' | 'documento';
  titulo: string;
  detalle: string;
  ruta: string;
}

const LARGO_COMIENZO = 90;
/** Un pasaje antiguo no tiene epígrafe: se reconoce por su primera línea. */
function comienzo(texto: string): string {
  const linea = texto.split('\n', 1)[0] ?? '';
  if (linea.length <= LARGO_COMIENZO) return linea;
  return `${linea.slice(0, linea.lastIndexOf(' ', LARGO_COMIENZO))}…`;
}

/** Autocompletado local sin llamadas a modelos ni acceso al cuaderno. */
export function sugerir(
  consulta: string,
  catecismo: Pick<RepositorioCatecismo, 'buscar'>,
  secciones: RepositorioSecciones,
): Sugerencia[] {
  if (consulta.trim().length < 2) return [];
  const palabras = terminos(consulta).map(raiz);
  const areas = secciones
    .todas()
    .map((s) => {
      const conocidas = new Set(
        terminos(`${s.nombre} ${s.resumen} ${s.temas.join(' ')}`, 200).map(raiz),
      );
      return { s, puntos: palabras.filter((p) => conocidas.has(p)).length };
    })
    .filter((s) => s.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, 2)
    .map(
      ({ s }): Sugerencia => ({
        tipo: 'seccion',
        titulo: s.nombre,
        detalle: 'Biblioteca',
        ruta: `/biblioteca/${s.slug}`,
      }),
    );
  const numerales = catecismo.buscar(consulta, 5).map(
    (n): Sugerencia => ({
      tipo: 'numeral',
      ...(n.antiguo
        ? { titulo: comienzo(n.texto), detalle: n.antiguo.libro, ruta: n.antiguo.ruta }
        : {
            titulo: n.epigrafe && n.epigrafe !== 'Resumen' ? n.epigrafe : n.titulo,
            detalle: `Catecismo · n. ${n.numero}`,
            ruta: `/catecismo/${tramo(n.numero, n.numero)}`,
          }),
    }),
  );
  const documentos = PUBLICACIONES.map((d) => ({
    d,
    puntos: palabras.filter((p) => d.conocidas.has(p)).length,
  }))
    .filter((d) => d.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, 2)
    .map(
      ({ d }): Sugerencia => ({
        tipo: 'documento',
        titulo: d.titulo,
        detalle: d.detalle,
        ruta: d.ruta,
      }),
    );
  return [...areas, ...documentos, ...numerales].slice(0, 6);
}
