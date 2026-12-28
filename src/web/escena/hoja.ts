import { BufferAttribute, BufferGeometry } from 'three';
import { enElAire } from './fisica.ts';
import { LIBRO } from './mirada.ts';

/** Curva de la hoja en reposo: se levanta junto al lomo y se tiende hacia el borde. */
const LOMO = 0.92;
const BORDE = -0.11;
const TENDIDA = 0.4;
const COLUMNAS = 22;
const FILAS = 7;

const suave = (t: number) => t * t * (3 - 2 * t);
const reposo = (u: number) => LOMO + (BORDE - LOMO) * suave(Math.min(u / TENDIDA, 1));

/** Cómo está una hoja en un momento dado. */
export interface Postura {
  /** De 0, tendida a la derecha, a 1, a la izquierda. */
  giro: number;
  /** Cuánto se comba: en positivo el borde va por delante; en negativo, el aire lo retrasa. */
  curva?: number;
  /** Cuánto se despega la esquina de abajo, de 0 a 1. */
  esquina?: number;
}

/** Hacia dónde mira el papel en cada punto. La hoja no puede atravesar los dos lados del libro. */
function angulo(u: number, v: number, { giro, curva = 0, esquina = 0 }: Postura) {
  const a = reposo(u);
  const tendida = a + (Math.PI - 2 * a) * enElAire(giro, curva, u, v);
  const despega = Math.max(0, u + v * 0.85 - 1.12) * 1.9 * esquina;
  return tendida + (giro < 0.5 ? despega : -despega);
}

/**
 * Una hoja sujeta por el lomo. La forma
 * se calcula aquí y no en la tarjeta: son pocos puntos, y así la luz y la sombra le caen de verdad.
 */
export function crearHoja(vuelo = 1) {
  const puntos = (COLUMNAS + 1) * (FILAS + 1);
  const lugares = new BufferAttribute(new Float32Array(puntos * 3), 3);
  const normales = new BufferAttribute(new Float32Array(puntos * 3), 3);
  const recto = new Float32Array(puntos * 2);
  const verso = new Float32Array(puntos * 2);
  const indices: number[] = [];
  for (let f = 0; f <= FILAS; f++)
    for (let c = 0; c <= COLUMNAS; c++) {
      const i = f * (COLUMNAS + 1) + c;
      const u = c / COLUMNAS;
      const arriba = 1 - f / FILAS;
      recto.set([u, arriba], i * 2);
      // La cara de atrás se lee con el lomo a la derecha.
      verso.set([1 - u, arriba], i * 2);
      if (f === FILAS || c === COLUMNAS) continue;
      const debajo = i + COLUMNAS + 1;
      indices.push(i, debajo, i + 1, i + 1, debajo, debajo + 1);
    }
  const caras = [recto, verso].map((uv) => {
    const forma = new BufferGeometry();
    forma.setIndex(indices);
    forma.setAttribute('position', lugares);
    forma.setAttribute('normal', normales);
    forma.setAttribute('uv', new BufferAttribute(uv, 2));
    return forma;
  });

  const poner = (postura: Postura, altura = 0) => {
    const ancho = LIBRO.ancho * vuelo;
    const largo = LIBRO.largo * vuelo;
    for (let f = 0; f <= FILAS; f++) {
      const v = f / FILAS;
      let x = 0;
      let y = 0;
      for (let c = 0; c <= COLUMNAS; c++) {
        const u = c / COLUMNAS;
        if (c > 0) {
          const a = angulo(u - 0.5 / COLUMNAS, v, postura);
          x += (Math.cos(a) * ancho) / COLUMNAS;
          y += (Math.sin(a) * ancho) / COLUMNAS;
        }
        const i = f * (COLUMNAS + 1) + c;
        const a = angulo(u, v, postura);
        lugares.setXYZ(i, x, y + altura, (v - 0.5) * largo);
        normales.setXYZ(i, -Math.sin(a), Math.cos(a), 0);
      }
    }
    lugares.needsUpdate = true;
    normales.needsUpdate = true;
    for (const forma of caras) {
      forma.computeBoundingSphere();
      forma.computeBoundingBox();
    }
  };
  poner({ giro: 0 });
  const [frente, dorso] = caras as [BufferGeometry, BufferGeometry];
  return { frente, dorso, poner };
}

export type Hoja = ReturnType<typeof crearHoja>;

/** El canto de las hojas de un lado: lo que se ve del bloque por delante, por detrás y por fuera. */
export function crearCanto(lado: 1 | -1, base: number) {
  const { ancho, largo } = LIBRO;
  const perfil: [number, number][] = [[0, 0]];
  let x = 0;
  let y = 0;
  for (let c = 1; c <= COLUMNAS; c++) {
    const a = reposo((c - 0.5) / COLUMNAS);
    x += (Math.cos(a) * ancho) / COLUMNAS;
    y += (Math.sin(a) * ancho) / COLUMNAS;
    perfil.push([x, y]);
  }
  const lugares: number[] = [];
  const normales: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const cara = (
    puntos: [number, number, number][],
    normal: [number, number, number],
    uv: [number, number][],
  ) => {
    const i = lugares.length / 3;
    for (const [n, p] of puntos.entries()) {
      lugares.push(p[0] * lado, p[1], p[2]);
      normales.push(normal[0] * lado, normal[1], normal[2]);
      uvs.push(...(uv[n] ?? [0, 0]));
    }
    indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  };
  for (const z of [largo / 2, -largo / 2])
    for (let c = 0; c < COLUMNAS; c++) {
      const [x0, y0] = perfil[c] as [number, number];
      const [x1, y1] = perfil[c + 1] as [number, number];
      cara(
        [
          [x0, base, z],
          [x1, base, z],
          [x0, y0, z],
          [x1, y1, z],
        ],
        [0, 0, Math.sign(z)],
        [
          [x0, 0],
          [x1, 0],
          [x0, 1],
          [x1, 1],
        ],
      );
    }
  const [bx, by] = perfil.at(-1) as [number, number];
  cara(
    [
      [bx, base, largo / 2],
      [bx, base, -largo / 2],
      [bx, by, largo / 2],
      [bx, by, -largo / 2],
    ],
    [1, 0, 0],
    [
      [0, 0],
      [largo, 0],
      [0, 1],
      [largo, 1],
    ],
  );
  const forma = new BufferGeometry();
  forma.setIndex(indices);
  forma.setAttribute('position', new BufferAttribute(new Float32Array(lugares), 3));
  forma.setAttribute('normal', new BufferAttribute(new Float32Array(normales), 3));
  forma.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  return forma;
}
