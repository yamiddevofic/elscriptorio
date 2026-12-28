import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter } from 'three';

/**
 * El prólogo de san Juan en latín, que es lo que se lee en los manuscritos de la mesa.
 * Jn 1, 1-9, Nova Vulgata: https://www.vatican.va/archive/bible/nova_vulgata/documents/nova-vulgata_nt_evang-ioannem_lt.html
 */
export const PAGINAS = [
  'In principio erat Verbum, et Verbum erat apud Deum, et Deus erat Verbum. Hoc erat in principio apud Deum. Omnia per ipsum facta sunt, et sine ipso factum est nihil, quod factum est; in ipso vita erat, et vita erat lux hominum, et lux in tenebris lucet, et tenebrae eam non comprehenderunt.',
  'Fuit homo missus a Deo, cui nomen erat Ioannes; hic venit in testimonium, ut testimonium perhiberet de lumine, ut omnes crederent per illum. Non erat ille lux, sed ut testimonium perhiberet de lumine. Erat lux vera, quae illuminat omnem hominem, veniens in mundum.',
] as const;

/** Las letras del texto, en su orden y sin espacios ni puntuación. */
export const LETRAS_DEL_LIBRO = PAGINAS.join('').replace(/\P{L}/gu, '');

export const LECTURA = '"Literata Variable", Georgia, serif';

/** Lo que se dibuja en un lienzo no espera a las letras: hay que tenerlas antes. */
export const cargarLetras = () =>
  Promise.all(
    [`400 46px`, `500 66px`, `italic 400 25px`].map((letra) =>
      document.fonts.load(`${letra} ${LECTURA}`),
    ),
  );

export function lienzoDe(ancho: number, alto: number) {
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const pincel = lienzo.getContext('2d');
  if (!pincel) throw new Error('El navegador no permite dibujar en un lienzo.');
  pincel.fillStyle = '#000';
  pincel.fillRect(0, 0, ancho, alto);
  return { lienzo, pincel };
}

export function texturaDe(lienzo: HTMLCanvasElement) {
  const textura = new CanvasTexture(lienzo);
  textura.flipY = false;
  textura.minFilter = LinearMipmapLinearFilter;
  textura.magFilter = LinearFilter;
  textura.anisotropy = 8;
  return textura;
}

export interface Muestrario {
  textura: CanvasTexture;
  columnas: number;
  filas: number;
  lugar: (signo: string) => number;
}

/** Reúne varios rótulos en una sola imagen para dibujarlos todos de una vez. */
function muestrario(signos: string[], fuente: string, ancho: number, alto: number): Muestrario {
  const columnas = 8;
  const filas = Math.ceil(signos.length / columnas);
  const { lienzo, pincel } = lienzoDe(columnas * ancho, filas * alto);
  pincel.fillStyle = '#f00';
  pincel.font = fuente;
  pincel.textAlign = 'center';
  pincel.textBaseline = 'alphabetic';
  signos.forEach((signo, i) => {
    const x = ((i % columnas) + 0.5) * ancho;
    pincel.fillText(signo, x, (Math.floor(i / columnas) + 0.7) * alto);
  });
  const lugares = new Map(signos.map((signo, i) => [signo, i]));
  return {
    textura: texturaDe(lienzo),
    columnas,
    filas,
    lugar: (signo) => lugares.get(signo) ?? 0,
  };
}

export const muestrarioDeLetras = (signos: string[]) =>
  muestrario([...new Set(signos)], `500 64px ${LECTURA}`, 96, 96);
