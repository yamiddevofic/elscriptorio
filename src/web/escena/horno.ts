import { type BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * La luz de lo que hay contra el muro se calcula una vez y se guarda en cada vértice. Son cientos de
 * libros: iluminarlos en cada cuadro costaría la fluidez de lo que de verdad se mueve.
 */
export interface Lumbre {
  x: number;
  y: number;
  z: number;
}
type Trio = readonly [number, number, number];

const SOL: Trio = [-0.52, 0.5, 0.69];

/** Cuánta luz recibe un punto, en rojo, verde y azul. Sin lumbres es de día. */
export function luzEn(
  p: Trio,
  n: Trio,
  lumbres: readonly Lumbre[] | null,
): [number, number, number] {
  if (!lumbres) {
    const sol = Math.max(0, n[0] * SOL[0] + n[1] * SOL[1] + n[2] * SOL[2]);
    // Lo que mira hacia abajo solo recibe lo que devuelve la mesa.
    const luz = 0.34 + sol * 0.62 + Math.min(0, n[1]) * 0.2;
    return [luz, luz * 0.96, luz * 0.86];
  }
  let suma = 0;
  for (const l of lumbres) {
    const [x, y, z] = [l.x - p[0], l.y - p[1], l.z - p[2]];
    const d = Math.hypot(x, y, z) || 1;
    const mira = (x * n[0] + y * n[1] + z * n[2]) / d;
    suma += (0.22 + 0.78 * Math.max(0, mira)) / (1 + (d / 1.15) ** 2.3);
  }
  // Un resto de luna, para que lo oscuro no sea un agujero.
  const luna = 0.022 + 0.014 * Math.max(0, n[1]);
  return [luna + suma * 0.98, luna * 1.05 + suma * 0.46, luna * 1.3 + suma * 0.17];
}

export type Pieza = readonly [forma: BufferGeometry, tono: string];

/** Une piezas de distinto color en una sola malla, y le pone la luz del día o de las antorchas. */
export function unir(piezas: Pieza[]) {
  const tonos: number[] = [];
  const formas = piezas.map(([forma, tono]) => {
    const suelta = forma.index ? forma.toNonIndexed() : forma;
    if (suelta !== forma) forma.dispose();
    const { r, g, b } = new Color(tono).convertSRGBToLinear();
    for (let i = 0; i < suelta.getAttribute('position').count; i++) tonos.push(r, g, b);
    return suelta;
  });
  const forma = mergeGeometries(formas);
  for (const f of formas) f.dispose();
  const lugares = forma.getAttribute('position');
  const normales = forma.getAttribute('normal');
  const tintes = new Float32BufferAttribute(new Float32Array(tonos), 3);
  forma.setAttribute('color', tintes);
  return {
    forma,
    hornear(lumbres: readonly Lumbre[] | null) {
      for (let i = 0; i < lugares.count; i++) {
        const luz = luzEn(
          [lugares.getX(i), lugares.getY(i), lugares.getZ(i)],
          [normales.getX(i), normales.getY(i), normales.getZ(i)],
          lumbres,
        );
        tintes.setXYZ(
          i,
          (tonos[i * 3] ?? 0) * luz[0],
          (tonos[i * 3 + 1] ?? 0) * luz[1],
          (tonos[i * 3 + 2] ?? 0) * luz[2],
        );
      }
      tintes.needsUpdate = true;
    },
  };
}
