import { ColorManagement, WebGLRenderer } from 'three';

export const DENSIDAD_MINIMA = 0.6;
const CUADROS_SIN_TARJETA = 20;

/** Prepara el lienzo para dibujar con WebGL. Devuelve nulo donde no lo hay. */
export function abrirPintor(lienzo: HTMLCanvasElement) {
  // Se pide antes que Three.js para no llenar la consola de errores donde no hay WebGL.
  const ajustes: WebGLContextAttributes = { alpha: true, antialias: true };
  const conTarjeta = lienzo.getContext('webgl2', {
    ...ajustes,
    failIfMajorPerformanceCaveat: true,
  });
  const contexto = conTarjeta ?? lienzo.getContext('webgl2', ajustes);
  if (!contexto) return null;
  // Los colores salen de la hoja de estilos y se muestran tal cual, sin convertirlos.
  ColorManagement.enabled = false;
  return {
    pintor: new WebGLRenderer({ canvas: lienzo, context: contexto, alpha: true }),
    // Sin tarjeta gráfica dibuja el procesador: menos detalle y menos cuadros, para no frenar la página.
    densidad: conTarjeta ? Math.min(window.devicePixelRatio, 2) : DENSIDAD_MINIMA,
    cadencia: conTarjeta ? 0 : 1000 / CUADROS_SIN_TARJETA,
  };
}
