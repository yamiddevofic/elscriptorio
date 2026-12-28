/** Coordenadas de una selección dentro de la transcripción inmutable de Astete. */
export interface RangoAstete {
  seccion: string;
  desdeBloque: number;
  desde: number;
  hastaBloque: number;
  hasta: number;
}

export interface AnotacionAstete extends RangoAstete {
  id: number;
  cita: string;
  texto: string;
  creado: string;
  actualizado: string;
}

export const SECCIONES_ASTETE = [
  'oraciones',
  'cristiano',
  'credo',
  'oracion',
  'mandamientos',
  'iglesia',
  'sacramentos',
  'virtudes',
  'dones',
  'novisimos',
] as const;

export type SeccionAstete = (typeof SECCIONES_ASTETE)[number];

export const esSeccionAstete = (valor: string): valor is SeccionAstete =>
  SECCIONES_ASTETE.some((seccion) => seccion === valor);

/** Cierra las coordenadas antes de persistirlas o usarlas para construir un Range del DOM. */
export function rangoAsteteValido(rango: RangoAstete): boolean {
  const indices = [rango.desdeBloque, rango.desde, rango.hastaBloque, rango.hasta];
  return (
    esSeccionAstete(rango.seccion) &&
    indices.every((valor) => Number.isSafeInteger(valor) && valor >= 0 && valor <= 20_000) &&
    rango.hastaBloque >= rango.desdeBloque &&
    rango.hastaBloque - rango.desdeBloque <= 100 &&
    (rango.hastaBloque > rango.desdeBloque || rango.hasta > rango.desde)
  );
}

export const mismaSeleccionAstete = (a: RangoAstete, b: RangoAstete) =>
  a.seccion === b.seccion &&
  a.desdeBloque === b.desdeBloque &&
  a.desde === b.desde &&
  a.hastaBloque === b.hastaBloque &&
  a.hasta === b.hasta;
