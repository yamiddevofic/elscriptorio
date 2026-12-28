import { type BufferGeometry, PlaneGeometry, type Texture, Vector3 } from 'three';
import { azar } from './azar.ts';
import type { Pieza } from './horno.ts';
import { lienzo, textura } from './materia.ts';

/** Una hoja de hiedra en claro: el verde lo pone cada una. */
export function hojaDeHiedra(): Texture {
  const { nodo, pincel } = lienzo(128, 128);
  pincel.translate(64, 64);
  pincel.beginPath();
  pincel.moveTo(0, 56);
  pincel.bezierCurveTo(-10, 40, -30, 44, -44, 34);
  pincel.quadraticCurveTo(-34, 20, -36, 10);
  pincel.quadraticCurveTo(-54, 6, -60, -8);
  pincel.quadraticCurveTo(-42, -12, -30, -22);
  pincel.quadraticCurveTo(-16, -34, 0, -60);
  pincel.quadraticCurveTo(16, -34, 30, -22);
  pincel.quadraticCurveTo(42, -12, 60, -8);
  pincel.quadraticCurveTo(54, 6, 36, 10);
  pincel.quadraticCurveTo(34, 20, 44, 34);
  pincel.bezierCurveTo(30, 44, 10, 40, 0, 56);
  const luz = pincel.createLinearGradient(-50, -40, 50, 50);
  luz.addColorStop(0, '#ffffff');
  luz.addColorStop(1, '#a9b39c');
  pincel.fillStyle = luz;
  pincel.fill();
  pincel.strokeStyle = 'rgb(255 255 240 / 75%)';
  pincel.lineWidth = 2.4;
  for (const [x, y] of [
    [0, -52],
    [-50, -8],
    [50, -8],
    [-36, 30],
    [36, 30],
  ] as const) {
    pincel.beginPath();
    pincel.moveTo(0, 40);
    pincel.quadraticCurveTo(x * 0.3, 12, x, y);
    pincel.stroke();
  }
  return textura(nodo);
}

const VERDES = ['#4d6b34', '#5d7a3c', '#3f5a30', '#6f8646', '#48663a'];

/** Hojas a lo largo de un tallo que cuelga por esos puntos. */
export function enredadera(
  puntos: readonly (readonly [number, number, number])[],
  cuantas: number,
  { semilla, tamano = 0.17, vuelo = 0.1 }: { semilla: number; tamano?: number; vuelo?: number },
): Pieza[] {
  const dado = azar(semilla);
  const nudos = puntos.map((p) => new Vector3(...p));
  const tramos = nudos.length - 1;
  return Array.from({ length: cuantas }, (_, i): Pieza => {
    const t = ((i + dado()) / cuantas) * tramos;
    const n = Math.min(tramos - 1, Math.floor(t));
    const [a, b] = [nudos[n], nudos[n + 1]];
    const donde = new Vector3();
    if (a && b) donde.lerpVectors(a, b, t - n);
    const lado = tamano * (0.55 + dado() * 0.65);
    const hoja: BufferGeometry = new PlaneGeometry(lado, lado)
      // Cuelga de su rabillo y mira hacia la luz, cada una a su manera.
      .translate(0, -lado * 0.45, 0)
      .rotateZ((dado() - 0.5) * 2.2)
      .rotateX(-0.25 - dado() * 0.75)
      .rotateY((dado() - 0.5) * 1.5)
      .translate(
        donde.x + (dado() - 0.5) * vuelo * 2,
        donde.y + (dado() - 0.5) * vuelo,
        donde.z + dado() * vuelo,
      );
    return [hoja, VERDES[Math.floor(dado() * VERDES.length)] ?? '#4d6b34'];
  });
}

/** Una mata que brota de una maceta y rebosa. */
export function mata(
  [x, y, z]: readonly [number, number, number],
  semilla: number,
  tamano = 1,
): Pieza[] {
  const dado = azar(semilla);
  return Array.from({ length: 11 }, (_, i) => {
    const giro = (i / 11) * 6.283 + dado() * 0.5;
    const [cx, cz] = [Math.cos(giro), Math.sin(giro) * 0.75];
    const abre = (0.16 + dado() * 0.26) * tamano;
    const sube = (0.2 + dado() * 0.34) * tamano;
    return enredadera(
      [
        [x, y, z],
        [x + cx * abre * 0.5, y + sube, z + cz * abre * 0.5],
        [x + cx * abre, y + sube * 1.05, z + cz * abre],
        [x + cx * abre * 1.5, y + sube * 0.45, z + cz * abre * 1.4],
      ],
      9,
      { semilla: semilla * 31 + i, tamano: 0.15 * tamano, vuelo: 0.05 },
    );
  }).flat();
}
