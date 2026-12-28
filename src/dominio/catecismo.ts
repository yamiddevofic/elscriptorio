/** Dónde está un pasaje de un catecismo antiguo, que no es un numeral del actual (ADR-013). */
export interface LugarAntiguo {
  /** Autor y año: «Gaspar Astete, 1787». */
  libro: string;
  /** Dónde se lee en su contexto, dentro de la aplicación. */
  ruta: string;
}

/** Un numeral del Catecismo: la unidad mínima que se busca, se cita y se enlaza. */
export interface Numeral {
  numero: number;
  /** 0 es el prólogo; de 1 a 4, las cuatro partes. */
  parte: number;
  /** Artículo o capítulo en el que está. */
  titulo: string;
  /** Epígrafe más cercano, si lo hay. */
  epigrafe: string | null;
  /** Texto sin número que lo antecede; las líneas que empiezan por «# » son títulos. */
  previo: string | null;
  texto: string;
  /** Página de la edición oficial donde está. */
  pagina: string | null;
  /** Cita breve que acompaña a una respuesta cuando no se puede mostrar el texto entero (ADR-012). */
  fragmento?: string;
  /** Presente si es un pasaje de un catecismo antiguo; entonces `numero` es solo su orden. */
  antiguo?: LugarAntiguo;
}

/** Qué se puede entregar de una fuente (ADR-006). */
export type Derechos = 'completo' | 'extracto' | 'referencia' | 'privado';

export interface Fuente {
  slug: string;
  titulo: string;
  edicion: string;
  institucion: string;
  autoridad: string;
  derechos: Derechos;
  url: string;
  huella: string;
}

export const TOTAL_NUMERALES = 2865;

/** Epígrafe de los numerales con que el propio Catecismo resume cada artículo. */
export const RESUMEN = 'Resumen';

/** El lugar en la lista es el valor de `parte`. */
export const PARTES = [
  'Prólogo',
  'La profesión de la fe',
  'La celebración del misterio cristiano',
  'La vida en Cristo',
  'La oración cristiana',
];

export interface RepositorioCatecismo {
  fuente(): Fuente | undefined;
  total(): number;
  numeral(numero: number): Numeral | undefined;
  rango(desde: number, hasta: number): Numeral[];
  /** Los más pertinentes primero. */
  buscar(consulta: string, limite: number): Numeral[];
}

/** El texto de una fuente privada solo se muestra en el equipo del responsable. */
export const puedeMostrarTexto = (derechos: Derechos, modoLocal: boolean): boolean =>
  derechos === 'completo' || (derechos === 'privado' && modoLocal);
