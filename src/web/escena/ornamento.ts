import { azar } from './azar.ts';

/**
 * La iluminación de las páginas: hiedra a pluma con hojas de oro y de color, y letras capitales, como en
 * los libros de horas. Se dibuja al vuelo y no copia ningún manuscrito.
 */
type Pincel = CanvasRenderingContext2D;

export const TINTAS = { sepia: '#4a3220', rojo: '#a02a1c', azul: '#27479a', verde: '#2f6b4c' };

/** Pan de oro: brilla por arriba y se oscurece por abajo. */
function oro(pincel: Pincel, x: number, y: number, r: number) {
  const luz = pincel.createLinearGradient(x - r, y - r, x + r, y + r);
  luz.addColorStop(0, '#f6dc8a');
  luz.addColorStop(0.45, '#d3a03a');
  luz.addColorStop(1, '#94661c');
  return luz;
}

/** Una hoja de hiedra de tres puntas, girada hacia donde crece el tallo. */
function hoja(pincel: Pincel, x: number, y: number, giro: number, r: number, tono: string | null) {
  pincel.save();
  pincel.translate(x, y);
  pincel.rotate(giro);
  pincel.beginPath();
  pincel.moveTo(0, 0);
  pincel.quadraticCurveTo(r * 0.2, -r * 0.9, r * 0.75, -r * 0.85);
  pincel.quadraticCurveTo(r * 0.75, -r * 0.4, r * 0.95, -r * 0.3);
  pincel.lineTo(r * 1.65, 0);
  pincel.lineTo(r * 0.95, r * 0.3);
  pincel.quadraticCurveTo(r * 0.75, r * 0.4, r * 0.75, r * 0.85);
  pincel.quadraticCurveTo(r * 0.2, r * 0.9, 0, 0);
  pincel.fillStyle = tono ?? oro(pincel, r * 0.8, 0, r);
  pincel.fill();
  pincel.strokeStyle = TINTAS.sepia;
  pincel.lineWidth = 1.5;
  pincel.stroke();
  pincel.restore();
}

/** Un tallo que ondula entre dos puntos y va soltando zarcillos con su hoja, a un lado y a otro. */
export function hiedra(
  pincel: Pincel,
  [x0, y0]: readonly [number, number],
  [x1, y1]: readonly [number, number],
  { vuelo = 26, semilla = 1 } = {},
) {
  const dado = azar(semilla);
  const largo = Math.hypot(x1 - x0, y1 - y0);
  const [ux, uy] = [(x1 - x0) / largo, (y1 - y0) / largo];
  const ondas = Math.max(1, Math.round(largo / 190));
  const punto = (t: number) => {
    const lado = Math.sin(t * ondas * Math.PI * 2) * vuelo * 0.42;
    return [x0 + ux * t * largo - uy * lado, y0 + uy * t * largo + ux * lado] as const;
  };
  pincel.strokeStyle = TINTAS.sepia;
  pincel.lineWidth = 3;
  pincel.beginPath();
  for (let i = 0; i <= 90; i++) pincel.lineTo(...punto(i / 90));
  pincel.stroke();
  const cuantas = Math.round(largo / 46);
  for (let i = 0; i < cuantas; i++) {
    const t = (i + 0.5) / cuantas;
    const [x, y] = punto(t);
    const lado = i % 2 ? 1 : -1;
    const sale = vuelo * (0.95 + dado() * 0.5);
    const avanza = 16 + dado() * 14;
    const [px, py] = [x + ux * avanza - uy * lado * sale, y + uy * avanza + ux * lado * sale];
    pincel.strokeStyle = TINTAS.sepia;
    pincel.lineWidth = 1.6;
    pincel.beginPath();
    pincel.moveTo(x, y);
    pincel.quadraticCurveTo(x + ux * avanza * 1.5, y + uy * avanza * 1.5, px, py);
    pincel.stroke();
    const giro = Math.atan2(uy * 0.6 + ux * lado, ux * 0.6 - uy * lado);
    const tono = [null, null, TINTAS.azul, null, TINTAS.rojo][i % 5] ?? null;
    if (i % 3 === 2) {
      // Un botón de oro con sus tres rayos.
      pincel.fillStyle = oro(pincel, px, py, 6);
      pincel.beginPath();
      pincel.arc(px, py, 6, 0, 6.3);
      pincel.fill();
      pincel.lineWidth = 1.2;
      pincel.stroke();
      for (const abre of [-0.5, 0, 0.5]) {
        pincel.beginPath();
        pincel.moveTo(px + Math.cos(giro + abre) * 8, py + Math.sin(giro + abre) * 8);
        pincel.lineTo(px + Math.cos(giro + abre) * 17, py + Math.sin(giro + abre) * 17);
        pincel.stroke();
      }
    } else hoja(pincel, px, py, giro, 10 + dado() * 3, tono);
  }
}

/** La barra de oro y color que recorre un margen, con la hiedra naciendo de ella. */
export function orla(pincel: Pincel, x: number, arriba: number, abajo: number, tono: string) {
  pincel.fillStyle = oro(pincel, x, (arriba + abajo) / 2, (abajo - arriba) / 2);
  pincel.fillRect(x - 7, arriba, 6, abajo - arriba);
  pincel.fillStyle = tono;
  pincel.fillRect(x + 1, arriba, 6, abajo - arriba);
  pincel.strokeStyle = TINTAS.sepia;
  pincel.lineWidth = 1.4;
  pincel.strokeRect(x - 7, arriba, 14, abajo - arriba);
  for (const y of [arriba, abajo])
    hoja(pincel, x, y, y === arriba ? -Math.PI / 2 : Math.PI / 2, 14, tono);
}

/** La pauta que el copista traza antes de escribir. */
export function pauta(pincel: Pincel, x0: number, x1: number, renglones: number[], alto: number) {
  pincel.strokeStyle = 'rgb(140 82 44 / 26%)';
  pincel.lineWidth = 1.6;
  pincel.beginPath();
  for (const x of [x0, x1]) {
    pincel.moveTo(x, 40);
    pincel.lineTo(x, alto - 40);
  }
  for (const y of renglones) {
    pincel.moveTo(x0, y);
    pincel.lineTo(x1, y);
  }
  pincel.stroke();
}

/** Una capital sobre su recuadro, con filigrana a pluma alrededor. Devuelve lo que ocupa a lo ancho. */
export function capital(
  pincel: Pincel,
  letra: string,
  x: number,
  y: number,
  lado: number,
  tono: string,
  fuente: string,
) {
  pincel.save();
  pincel.fillStyle = tono;
  pincel.fillRect(x, y, lado, lado);
  pincel.strokeStyle = oro(pincel, x + lado / 2, y + lado / 2, lado / 2);
  pincel.lineWidth = lado * 0.05;
  pincel.strokeRect(x, y, lado, lado);
  pincel.strokeStyle = TINTAS.sepia;
  pincel.lineWidth = 1.4;
  pincel.strokeRect(x - lado * 0.03, y - lado * 0.03, lado * 1.06, lado * 1.06);
  // Roleos blancos, muy finos, detrás de la letra.
  pincel.strokeStyle = 'rgb(255 246 224 / 50%)';
  pincel.lineWidth = lado * 0.016;
  for (const [cx, cy, abre] of [
    [0.27, 0.27, 0],
    [0.73, 0.27, 1.6],
    [0.27, 0.73, 4.7],
    [0.73, 0.73, 3.1],
  ] as const) {
    pincel.beginPath();
    for (let a = 0; a < 9; a += 0.3) {
      const r = lado * 0.2 * (1 - a / 11);
      pincel.lineTo(x + lado * cx + Math.cos(a + abre) * r, y + lado * cy + Math.sin(a + abre) * r);
    }
    pincel.stroke();
  }
  pincel.font = `600 ${lado * 0.86}px ${fuente}`;
  pincel.textAlign = 'center';
  pincel.textBaseline = 'alphabetic';
  const { actualBoundingBoxAscent: sube, actualBoundingBoxDescent: baja } =
    pincel.measureText(letra);
  const pie = y + (lado + sube - baja) / 2;
  pincel.strokeStyle = 'rgb(58 34 14 / 65%)';
  pincel.lineWidth = lado * 0.035;
  pincel.lineJoin = 'round';
  pincel.strokeText(letra, x + lado / 2, pie);
  pincel.fillStyle = oro(pincel, x + lado / 2, y + lado / 2, lado / 2);
  pincel.fillText(letra, x + lado / 2, pie);
  pincel.restore();
  return lado;
}

/** Una cruz latina de brazos que se ensanchan, en oro con el borde de color. */
export function cruz(pincel: Pincel, x: number, y: number, alto: number, tono: string) {
  const [medio, punta] = [alto * 0.042, alto * 0.085];
  const cruce = y + alto * 0.33;
  const brazo = alto * 0.3;
  pincel.beginPath();
  for (const [px, py] of [
    [-punta, y],
    [punta, y],
    [medio, cruce - medio],
    [brazo, cruce - punta],
    [brazo, cruce + punta],
    [medio, cruce + medio],
    [punta, y + alto],
    [-punta, y + alto],
    [-medio, cruce + medio],
    [-brazo, cruce + punta],
    [-brazo, cruce - punta],
    [-medio, cruce - medio],
  ] as const)
    pincel.lineTo(x + px, py);
  pincel.closePath();
  pincel.fillStyle = oro(pincel, x, y + alto / 2, alto / 2);
  pincel.fill();
  pincel.strokeStyle = tono;
  pincel.lineWidth = alto * 0.024;
  pincel.lineJoin = 'round';
  pincel.stroke();
}
