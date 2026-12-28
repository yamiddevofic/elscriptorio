import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { Puesto } from '../estante.ts';

/** Qué parte del libro es cada cara: el sombreador las pinta distinto. */
export const CARA = { lomo: 0, portada: 1, hojas: 2, tapa: 3 } as const;

const CARTON = 0.024;
/** Lo que sobresalen las tapas alrededor de las hojas. */
const CEJA = 0.045;
const PASOS_DEL_LOMO = 12;

type Punto = [number, number, number];

/** Un libro cerrado, de pie: el lomo mira a la cámara y las hojas quedan detrás. */
export function volumen({ grosor, alto, fondo }: Omit<Puesto, 'x' | 'inclinado'>): BufferGeometry {
  const puntos: number[] = [];
  const normales: number[] = [];
  const lugares: number[] = [];
  const caras: number[] = [];

  /** Cuatro esquinas, desde abajo a la izquierda y en sentido contrario al reloj. */
  const cara = (esquinas: [Punto, Punto, Punto, Punto], tipo: number, normal?: Punto[]) => {
    const [a, b, , d] = esquinas;
    const u = b.map((v, i) => v - (a[i] ?? 0)) as Punto;
    const w = d.map((v, i) => v - (a[i] ?? 0)) as Punto;
    const plana: Punto = [
      u[1] * w[2] - u[2] * w[1],
      u[2] * w[0] - u[0] * w[2],
      u[0] * w[1] - u[1] * w[0],
    ];
    const uv = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      puntos.push(...(esquinas[i] as Punto));
      normales.push(...(normal?.[i] ?? plana));
      lugares.push(...(uv[i] as [number, number]));
      caras.push(tipo);
    }
  };

  const caja = (
    [x0, x1]: [number, number],
    [y0, y1]: [number, number],
    [z0, z1]: [number, number],
    tipo: number,
    derecha: number = tipo,
  ) => {
    // El orden de la derecha deja el comienzo de la portada junto al lomo.
    cara(
      [
        [x1, y0, z1],
        [x1, y0, z0],
        [x1, y1, z0],
        [x1, y1, z1],
      ],
      derecha,
    );
    cara(
      [
        [x0, y0, z0],
        [x0, y0, z1],
        [x0, y1, z1],
        [x0, y1, z0],
      ],
      tipo,
    );
    cara(
      [
        [x0, y1, z1],
        [x1, y1, z1],
        [x1, y1, z0],
        [x0, y1, z0],
      ],
      tipo,
    );
    cara(
      [
        [x1, y0, z0],
        [x0, y0, z0],
        [x0, y1, z0],
        [x1, y1, z0],
      ],
      tipo,
    );
    cara(
      [
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      tipo,
    );
  };

  const mitad = grosor / 2;
  const curva = Math.min(0.06, grosor * 0.2);
  const z = (x: number) => -curva * (x / mitad) ** 2;
  const normalDelLomo = (x: number): Punto => [(2 * curva * x) / mitad ** 2, 0, 1];

  for (let i = 0; i < PASOS_DEL_LOMO; i++) {
    const [x0, x1] = [i, i + 1].map((p) => -mitad + (grosor * p) / PASOS_DEL_LOMO) as [
      number,
      number,
    ];
    const [n0, n1] = [normalDelLomo(x0), normalDelLomo(x1)];
    const antes = lugares.length;
    cara(
      [
        [x0, 0, z(x0)],
        [x1, 0, z(x1)],
        [x1, alto, z(x1)],
        [x0, alto, z(x0)],
      ],
      CARA.lomo,
      [n0, n1, n1, n0],
    );
    // Cada franja lleva su parte del rótulo.
    for (let k = antes; k < lugares.length; k += 2)
      lugares[k] = (i + (lugares[k] ?? 0)) / PASOS_DEL_LOMO;
    const canto = -curva - CARTON;
    cara(
      [
        [x0, alto, z(x0)],
        [x1, alto, z(x1)],
        [x1, alto, canto],
        [x0, alto, canto],
      ],
      CARA.tapa,
    );
  }

  const largo: [number, number] = [-fondo, -curva];
  caja([mitad - CARTON, mitad], [0, alto], largo, CARA.tapa, CARA.portada);
  caja([-mitad, -mitad + CARTON], [0, alto], largo, CARA.tapa);
  caja(
    [-mitad + CARTON, mitad - CARTON],
    [CEJA, alto - CEJA],
    [-fondo + CEJA, -curva - CARTON],
    CARA.hojas,
  );

  const geometria = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(puntos, 3))
    .setAttribute('normal', new Float32BufferAttribute(normales, 3))
    .setAttribute('uv', new Float32BufferAttribute(lugares, 2))
    .setAttribute('aCara', new Float32BufferAttribute(caras, 1));
  geometria.normalizeNormals();
  return geometria;
}
