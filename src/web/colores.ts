interface ColorSeccion {
  /** Para texto y trazos sobre fondo claro (contraste de 4,5 o más). */
  tinta: string;
  /** Para texto y trazos sobre fondo oscuro (contraste de 4,5 o más). */
  luz: string;
}

/**
 * Identidad visual de cada sección. Es una ayuda para orientarse:
 * no son colores litúrgicos ni pretenden un significado simbólico.
 */
const COLORES: Record<string, ColorSeccion> = {
  catecismo: { tinta: '#234a9f', luz: '#8ea6ff' },
  escritura: { tinta: '#9b2d30', luz: '#ff9093' },
  liturgia: { tinta: '#1b6b47', luz: '#5fcf9b' },
  santos: { tinta: '#7a5c1e', luz: '#e3b75a' },
  arte: { tinta: '#963060', luz: '#f08fba' },
  simbolos: { tinta: '#5b3a9c', luz: '#b79bff' },
  historia: { tinta: '#17626f', luz: '#62c4d8' },
};

const NEUTRO: ColorSeccion = { tinta: '#3a3f49', luz: '#c3c7d0' };

export const colorDe = (slug: string): ColorSeccion => COLORES[slug] ?? NEUTRO;

/** Color de la sección como valor de CSS: sigue al tema de la página. */
export function colorDeTema(slug: string): string {
  const { tinta, luz } = colorDe(slug);
  return `light-dark(${tinta}, ${luz})`;
}

export const SLUGS_CON_COLOR = Object.keys(COLORES);
