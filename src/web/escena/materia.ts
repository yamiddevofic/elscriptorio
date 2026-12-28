import {
  CanvasTexture,
  Color,
  LinearMipmapLinearFilter,
  MirroredRepeatWrapping,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';
import { azar } from './azar.ts';

/** Los colores se escriben como se ven; la luz se calcula sobre su valor lineal. */
export const color = (de: string) => new Color(de).convertSRGBToLinear();

export function lienzo(ancho: number, alto: number) {
  const nodo = document.createElement('canvas');
  nodo.width = ancho;
  nodo.height = alto;
  const pincel = nodo.getContext('2d');
  if (!pincel) throw new Error('El navegador no permite dibujar en un lienzo.');
  return { nodo, pincel };
}

export function textura(nodo: HTMLCanvasElement) {
  const t = new CanvasTexture(nodo);
  t.colorSpace = SRGBColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 8;
  return t;
}

/** Ruido suave con semilla, para que la misma mesa tenga siempre las mismas vetas. */
function crearRuido(semilla: number) {
  const LADO = 64;
  const dado = azar(semilla);
  const red = Float32Array.from({ length: LADO * LADO }, dado);
  const en = (x: number, y: number) => red[(y & (LADO - 1)) * LADO + (x & (LADO - 1))] ?? 0;
  return (x: number, y: number) => {
    const [x0, y0] = [Math.floor(x), Math.floor(y)];
    const [dx, dy] = [x - x0, y - y0];
    const [sx, sy] = [dx * dx * (3 - 2 * dx), dy * dy * (3 - 2 * dy)];
    const arriba = en(x0, y0) + (en(x0 + 1, y0) - en(x0, y0)) * sx;
    const abajo = en(x0, y0 + 1) + (en(x0 + 1, y0 + 1) - en(x0, y0 + 1)) * sx;
    return arriba + (abajo - arriba) * sy;
  };
}

/** Deja que la página atienda a quien la usa entre un trozo de dibujo y el siguiente. */
const respiro = () => new Promise<void>((seguir) => setTimeout(seguir));

const TABLAS = 4;

/** Madera de roble en tablas a lo largo de la mesa: vetas, nudos y juntas. */
export async function madera(detalle: number) {
  const ancho = Math.round(1024 * detalle);
  const alto = Math.round(1536 * detalle);
  const { nodo, pincel } = lienzo(ancho, alto);
  const ruido = crearRuido(7);
  const dado = azar(21);
  const tablas = Array.from({ length: TABLAS }, () => ({
    tono: 0.86 + dado() * 0.24,
    salto: dado() * 50,
    centro: 0.2 + dado() * 0.6,
    calor: dado() * 0.08,
  }));
  const FRANJA = 96;
  for (let y0 = 0; y0 < alto; y0 += FRANJA) {
    const filas = Math.min(FRANJA, alto - y0);
    const imagen = pincel.createImageData(ancho, filas);
    for (let fila = 0; fila < filas; fila++) {
      const v = (y0 + fila) / alto;
      for (let x = 0; x < ancho; x++) {
        const lugar = (x / ancho) * TABLAS;
        const n = Math.floor(lugar);
        const u = lugar - n;
        const tabla = tablas[n] ?? { tono: 1, salto: 0, centro: 0.5, calor: 0 };
        // Los anillos del tronco, cortados a lo largo: se abren hacia los lados de la tabla.
        const onda = ruido(u * 2.2 + tabla.salto, v * 2.4 + tabla.salto) - 0.5;
        const anillos = Math.abs(u - tabla.centro) * 9 + onda * 3.4;
        const veta = 0.5 + 0.5 * Math.sin(anillos * 6.283);
        const fibra = ruido(u * 90 + tabla.salto, v * 7) * 0.6 + ruido(u * 210, v * 16) * 0.4;
        const mancha = ruido(u * 3 + 9 + tabla.salto, v * 5);
        const junta = Math.min(u, 1 - u) * (ancho / TABLAS);
        const sombra = junta < 1.6 ? 0.45 : junta < 4 ? 0.84 : 1;
        const luz = tabla.tono * (0.7 + veta * veta * 0.13 + fibra * 0.2 + mancha * 0.12) * sombra;
        const i = (fila * ancho + x) * 4;
        imagen.data[i] = 206 * luz * (1 + tabla.calor);
        imagen.data[i + 1] = 158 * luz;
        imagen.data[i + 2] = 106 * luz * (1 - tabla.calor);
        imagen.data[i + 3] = 255;
      }
    }
    pincel.putImageData(imagen, 0, y0);
    await respiro();
  }
  const t = textura(nodo);
  t.wrapS = RepeatWrapping;
  // En espejo, el final de una tabla casa con el comienzo de la siguiente.
  t.wrapT = MirroredRepeatWrapping;
  return t;
}

/** Medidas de la madera sobre la mesa: cuánto ocupa el dibujo antes de repetirse. */
export const PASO_DE_MADERA = { ancho: 4.4, largo: 7 };

/** Papel con fibras apenas visibles, sobre el que se imprime. */
export function papel(ancho: number, alto: number, semilla = 3) {
  const { nodo, pincel } = lienzo(ancho, alto);
  pincel.fillStyle = '#f6efdf';
  pincel.fillRect(0, 0, ancho, alto);
  const dado = azar(semilla);
  for (let i = 0; i < 900; i++) {
    const claro = dado() > 0.5;
    pincel.strokeStyle = claro ? 'rgb(255 252 244 / 45%)' : 'rgb(150 120 76 / 7%)';
    pincel.lineWidth = 0.6 + dado() * 1.4;
    const [x, y, giro] = [dado() * ancho, dado() * alto, dado() * 6.28];
    const largo = 6 + dado() * 30;
    pincel.beginPath();
    pincel.moveTo(x, y);
    pincel.quadraticCurveTo(
      x + Math.cos(giro) * largo * 0.5 + dado() * 6,
      y + Math.sin(giro) * largo * 0.5,
      x + Math.cos(giro) * largo,
      y + Math.sin(giro) * largo,
    );
    pincel.stroke();
  }
  // El tiempo oscurece los bordes.
  for (const [x0, y0, x1, y1] of [
    [0, 0, ancho * 0.06, 0],
    [ancho, 0, ancho * 0.94, 0],
    [0, 0, 0, alto * 0.045],
    [0, alto, 0, alto * 0.955],
  ] as const) {
    const borde = pincel.createLinearGradient(x0, y0, x1, y1);
    borde.addColorStop(0, 'rgb(150 112 60 / 14%)');
    borde.addColorStop(1, 'rgb(150 112 60 / 0%)');
    pincel.fillStyle = borde;
    pincel.fillRect(0, 0, ancho, alto);
  }
  return { nodo, pincel };
}

/** El canto de un bloque de hojas. */
export function cantos() {
  const { nodo, pincel } = lienzo(8, 128);
  const dado = azar(11);
  for (let y = 0; y < 128; y += 2) {
    const tono = 214 + Math.round(dado() * 32);
    pincel.fillStyle = `rgb(${tono} ${tono - 14} ${tono - 42})`;
    pincel.fillRect(0, y, 8, 2);
  }
  const t = textura(nodo);
  t.wrapS = RepeatWrapping;
  return t;
}

/**
 * La luz que entra por una ventana de arco: con parteluz de día. De noche, la de una vela, que solo
 * se apaga hacia los bordes.
 */
export function luzDeVentana() {
  const { nodo, pincel } = lienzo(256, 256);
  pincel.fillStyle = '#3d3d3d';
  pincel.fillRect(0, 0, 256, 256);
  pincel.filter = 'blur(5px)';
  pincel.fillStyle = '#fff';
  for (const x of [38, 134]) {
    pincel.beginPath();
    pincel.moveTo(x, 226);
    pincel.lineTo(x, 92);
    pincel.quadraticCurveTo(x + 4, 44, x + 42, 22);
    pincel.quadraticCurveTo(x + 80, 44, x + 84, 92);
    pincel.lineTo(x + 84, 226);
    pincel.closePath();
    pincel.fill();
  }
  pincel.fillStyle = '#3d3d3d';
  for (const y of [96, 160]) pincel.fillRect(30, y, 200, 6);
  return textura(nodo);
}

export function luzDeVela() {
  const { nodo, pincel } = lienzo(128, 128);
  const foco = pincel.createRadialGradient(64, 64, 4, 64, 64, 64);
  foco.addColorStop(0, '#fff');
  foco.addColorStop(0.55, '#a8a8a8');
  foco.addColorStop(1, '#000');
  pincel.fillStyle = foco;
  pincel.fillRect(0, 0, 128, 128);
  return textura(nodo);
}

/** Una mancha que se deshace hacia fuera: sombras de contacto, motas y el halo de la llama. */
export function mancha(de: string) {
  const { nodo, pincel } = lienzo(64, 64);
  const foco = pincel.createRadialGradient(32, 32, 0, 32, 32, 32);
  foco.addColorStop(0, de);
  foco.addColorStop(0.35, `color-mix(in srgb, ${de} 45%, transparent)`);
  foco.addColorStop(1, 'transparent');
  pincel.fillStyle = foco;
  pincel.fillRect(0, 0, 64, 64);
  return textura(nodo);
}

/** La pared del fondo. Sobre ella se lee el título: por eso es casi lisa y del color de la página. */
export function pared(de: string, noche: boolean, vela: number) {
  const { nodo, pincel } = lienzo(1024, 512);
  pincel.fillStyle = de;
  pincel.fillRect(0, 0, 1024, 512);
  const dado = azar(5);
  // Sillares grandes, apenas insinuados.
  pincel.strokeStyle = noche ? 'rgb(255 220 170 / 3%)' : 'rgb(120 92 50 / 6%)';
  pincel.lineWidth = 2;
  for (let fila = 0; fila < 9; fila++) {
    const y = 512 - fila * 58;
    pincel.beginPath();
    pincel.moveTo(0, y);
    pincel.lineTo(1024, y);
    for (let x = (fila % 2) * 44 + dado() * 14; x < 1024; x += 84 + dado() * 16) {
      pincel.moveTo(x, y);
      pincel.lineTo(x, y - 58);
    }
    pincel.stroke();
  }
  const luz = noche
    ? pincel.createRadialGradient(vela, 440, 6, vela, 440, 210)
    : pincel.createLinearGradient(0, 0, 1024, 0);
  if (noche) {
    luz.addColorStop(0, 'rgb(255 176 88 / 42%)');
    luz.addColorStop(0.35, 'rgb(255 160 74 / 13%)');
    luz.addColorStop(1, 'rgb(255 150 60 / 0%)');
  } else {
    luz.addColorStop(0, 'rgb(255 255 255 / 45%)');
    luz.addColorStop(0.55, 'rgb(255 255 255 / 0%)');
    luz.addColorStop(1, 'rgb(150 118 70 / 10%)');
  }
  pincel.fillStyle = luz;
  pincel.fillRect(0, 0, 1024, 512);
  // Donde la pared toca la mesa hay menos luz.
  const pie = pincel.createLinearGradient(0, 512, 0, 462);
  pie.addColorStop(0, noche ? 'rgb(0 0 0 / 45%)' : 'rgb(96 66 30 / 20%)');
  pie.addColorStop(1, 'transparent');
  pincel.fillStyle = pie;
  pincel.fillRect(0, 462, 1024, 50);
  return textura(nodo);
}

/** Una pluma de ave, con sus barbas y un par de cortes. */
export function pluma() {
  const { nodo, pincel } = lienzo(512, 128);
  const dado = azar(17);
  const eje = (t: number) => 64 + Math.sin(t * 2.4) * 9;
  for (const lado of [-1, 1]) {
    for (let i = 0; i < 420; i++) {
      const t = i / 420;
      const ancho = 46 * Math.sin(Math.min(1, t * 1.25 + 0.06) * Math.PI) ** 0.62;
      if (t > 0.86 || (dado() < 0.05 && t > 0.2)) continue;
      const tono = 226 + Math.round(dado() * 29);
      pincel.strokeStyle = `rgb(${tono} ${tono - 5} ${tono - 16})`;
      pincel.lineWidth = 1.5;
      const x = 10 + t * 440;
      pincel.beginPath();
      pincel.moveTo(x + 24, eje(t));
      pincel.quadraticCurveTo(
        x + 8,
        eje(t) + lado * ancho * 0.6,
        x - 14,
        eje(t) + lado * ancho * (0.9 + dado() * 0.1),
      );
      pincel.stroke();
    }
  }
  pincel.strokeStyle = '#b89a68';
  pincel.lineWidth = 3.4;
  pincel.beginPath();
  for (let i = 0; i <= 60; i++) pincel.lineTo(14 + (i / 60) * 494, eje(Math.min(1, i / 52)));
  pincel.stroke();
  return textura(nodo);
}
