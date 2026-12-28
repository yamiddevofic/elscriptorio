import { type Numeral, TOTAL_NUMERALES } from './catecismo.ts';

export const DIRECCION_OFICIAL = 'https://www.vatican.va/archive/catechism_sp';

/** Dónde leer el numeral en la edición oficial. */
export const paginaOficial = (pagina: string | null): string =>
  `${DIRECCION_OFICIAL}/${pagina ?? 'index_sp.html'}`;

export const tramo = (desde: number, hasta = desde): string =>
  desde === hasta ? `${desde}` : `${desde}-${hasta}`;

export const referencia = (desde: number, hasta = desde): string =>
  `Catecismo de la Iglesia Católica, ${tramo(desde, hasta)}`;

/** Lee «1213» o «1213-1216»; nulo si no es un tramo del Catecismo. */
export function leerTramo(texto: string): { desde: number; hasta: number } | null {
  const [, a, b] = texto.match(/^(\d{1,4})(?:[-–](\d{1,4}))?$/) ?? [];
  const desde = Number(a);
  const hasta = Number(b ?? a);
  return a && desde >= 1 && hasta >= desde && hasta <= TOTAL_NUMERALES ? { desde, hasta } : null;
}

/** El numeral con el texto sin número que lo antecede, tal como lo lee la IA. */
export const textoCompleto = ({ previo, texto }: Pick<Numeral, 'previo' | 'texto'>): string =>
  previo ? `${previo.replace(/^# /gm, '')}\n${texto}` : texto;
