/** Una imagen que acompaña a un apunte. Sus datos se piden aparte. */
export interface Imagen {
  id: number;
  ancho: number;
  alto: number;
  /** Lo que se ve en ella, para quien no puede verla. Vacía si no se escribió. */
  descripcion: string;
}

export interface NuevaImagen extends Omit<Imagen, 'id'> {
  tipo: TipoDeImagen;
  datos: Uint8Array;
}

export type TipoDeImagen = 'image/webp' | 'image/jpeg' | 'image/png';

export const MAX_BYTES_IMAGEN = 1_500_000;
export const MAX_IMAGENES = 6;
export const MAX_DESCRIPCION = 300;
/** Lado mayor al que se reducen: basta para leer una página fotografiada. */
export const LADO_IMAGEN = 1600;
/** Con cuentas, el disco es de todos: lo que puede ocupar cada una. */
export const MAX_BYTES_CUENTA = 100_000_000;

export const rutaImagen = (id: number) => `/cuaderno/imagenes/${id}`;

const FIRMAS: [TipoDeImagen, (b: Uint8Array) => boolean][] = [
  ['image/png', (b) => empieza(b, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
  ['image/jpeg', (b) => empieza(b, 0, [0xff, 0xd8, 0xff])],
  [
    'image/webp',
    (b) => empieza(b, 0, [0x52, 0x49, 0x46, 0x46]) && empieza(b, 8, [0x57, 0x45, 0x42, 0x50]),
  ],
];
const empieza = (bytes: Uint8Array, desde: number, firma: number[]) =>
  firma.every((byte, i) => bytes[desde + i] === byte);

/**
 * De qué tipo es, por su contenido y no por lo que diga quien la envía. Un SVG no se admite: puede
 * llevar programas dentro.
 */
export const tipoDeImagen = (bytes: Uint8Array): TipoDeImagen | null =>
  FIRMAS.find(([, coincide]) => coincide(bytes))?.[0] ?? null;
