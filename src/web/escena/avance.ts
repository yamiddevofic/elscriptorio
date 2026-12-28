/** Cuánto ha avanzado cada escena con el scroll, siempre de 0 a 1. */
const entre0y1 = (n: number) => Math.min(1, Math.max(0, n));

/** Lo que se ha bajado de la primera pantalla, según dónde queda su borde de arriba. */
export const bajadaDeLaPortada = (arriba: number, alto: number) => entre0y1(-arriba / alto);

/** De 0, cuando el grabado asoma por abajo, a 1, cuando ya está a la altura de los ojos. */
export const avanceDelGrabado = (arriba: number, ventana: number) =>
  entre0y1((ventana * 1.02 - arriba) / (ventana * 0.72));
