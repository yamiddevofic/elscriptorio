/** Cuánto se ha compuesto el grabado: de 0, cuando asoma por abajo, a 1, a la altura de los ojos. */
export const avanceDelGrabado = (arriba: number, ventana: number) =>
  Math.min(1, Math.max(0, (ventana * 1.02 - arriba) / (ventana * 0.72)));
