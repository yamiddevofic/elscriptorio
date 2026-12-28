import type { Obra, Puesto } from '../estante.ts';
import { LECTURA, lienzoDe, texturaDe } from './tinta.ts';

/** Puntos de la imagen por cada unidad de la escena. */
const DETALLE = 330;
const CUERPO_MINIMO = 21;

type Pincel = CanvasRenderingContext2D;

const poner = (pincel: Pincel, cuerpo: number, peso = 500) => {
  pincel.font = `${peso} ${cuerpo}px ${LECTURA}`;
};

/** Parte un rótulo en renglones que caben en ese ancho. */
function renglones(pincel: Pincel, texto: string, ancho: number): string[] {
  const lineas: string[] = [];
  for (const palabra of texto.split(' ')) {
    const actual = lineas.at(-1);
    const junta = `${actual} ${palabra}`;
    if (actual !== undefined && pincel.measureText(junta).width <= ancho)
      lineas[lineas.length - 1] = junta;
    else lineas.push(palabra);
  }
  return lineas;
}

/** El cuerpo de letra más grande con el que el texto cabe en esos renglones. */
function ajustar(pincel: Pincel, texto: string, ancho: number, maximo: number, filas: number) {
  let cuerpo = maximo;
  for (; cuerpo > CUERPO_MINIMO; cuerpo -= 1) {
    poner(pincel, cuerpo);
    const lineas = renglones(pincel, texto, ancho);
    const caben = lineas.every((l) => pincel.measureText(l).width <= ancho);
    if (caben && lineas.length <= filas) return { cuerpo, lineas };
  }
  poner(pincel, cuerpo);
  return { cuerpo, lineas: renglones(pincel, texto, ancho).slice(0, filas) };
}

function cruz(pincel: Pincel, x: number, y: number, alto: number) {
  const trazo = Math.max(2, alto * 0.07);
  pincel.fillRect(x - trazo / 2, y, trazo, alto);
  pincel.fillRect(x - alto * 0.3, y + alto * 0.3, alto * 0.6, trazo);
}

/** En un lomo cabe el nombre, no el subtítulo. */
const nombreCorto = (titulo: string) => titulo.split(',')[0] ?? titulo;

function rotularLomo(pincel: Pincel, obra: Obra, ancho: number, alto: number) {
  pincel.textAlign = 'center';
  pincel.textBaseline = 'middle';
  if (obra.lomo) {
    const [autor, anio] = obra.lomo;
    ajustar(pincel, autor, ancho * 0.8, 44, 1);
    pincel.fillText(autor, ancho / 2, alto * 0.3);
    poner(pincel, 25);
    pincel.fillText(anio, ancho / 2, alto * 0.7);
    return;
  }
  const filete = 2.5;
  for (const y of [0.055, 0.945]) pincel.fillRect(0, alto * y, ancho, filete);
  // De abajo arriba, como es costumbre en los lomos en español.
  const largo = alto * 0.8;
  const texto = nombreCorto(obra.titulo);
  const uno = ajustar(pincel, texto, largo, Math.min(46, ancho * 0.5), 1);
  const dos = ajustar(pincel, texto, largo, Math.min(46, ancho * 0.33), 2);
  const { cuerpo, lineas } = uno.cuerpo > dos.cuerpo * 0.85 ? uno : dos;
  poner(pincel, cuerpo);
  pincel.save();
  pincel.translate(ancho / 2, alto / 2);
  pincel.rotate(-Math.PI / 2);
  lineas.forEach((linea, i) => {
    pincel.fillText(linea, 0, (i - (lineas.length - 1) / 2) * cuerpo * 1.15 + cuerpo * 0.04);
  });
  pincel.restore();
}

function rotularPortada(pincel: Pincel, obra: Obra, x: number, ancho: number, alto: number) {
  const margen = ancho * 0.1;
  const izquierda = x + margen * 1.3;
  const util = ancho - margen * 2.3;
  const centro = izquierda + util / 2;
  pincel.lineWidth = 2.5;
  pincel.strokeStyle = pincel.fillStyle;
  pincel.strokeRect(izquierda, margen, util, alto - margen * 2);
  cruz(pincel, centro, alto * 0.15, alto * 0.09);
  pincel.textAlign = 'center';
  pincel.textBaseline = 'middle';
  const { cuerpo, lineas } = ajustar(pincel, obra.titulo, util * 0.84, 46, 5);
  lineas.forEach((linea, i) => {
    const y = alto * 0.48 + (i - (lineas.length - 1) / 2) * cuerpo * 1.22;
    pincel.fillText(linea, centro, y);
  });
}

/** Lo impreso en el lomo y en la portada, en una sola imagen: dónde hay tinta, sin color. */
export function imprimirCubierta(obra: Obra, { grosor, alto, fondo }: Puesto) {
  const [lomo, portada, altura] = [grosor, fondo, alto].map((m) => Math.round(m * DETALLE)) as [
    number,
    number,
    number,
  ];
  const { lienzo, pincel } = lienzoDe(lomo + portada, altura);
  pincel.fillStyle = '#f00';
  rotularLomo(pincel, obra, lomo, altura);
  rotularPortada(pincel, obra, lomo, portada, altura);
  return { textura: texturaDe(lienzo), corte: lomo / (lomo + portada) };
}
