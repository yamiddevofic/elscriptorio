import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter } from 'three';

/**
 * El prólogo de san Juan en latín, que es lo que se lee en las dos páginas del libro.
 * Jn 1, 1-9, Nova Vulgata: https://www.vatican.va/archive/bible/nova_vulgata/documents/nova-vulgata_nt_evang-ioannem_lt.html
 */
const PAGINAS = [
  'In principio erat Verbum, et Verbum erat apud Deum, et Deus erat Verbum. Hoc erat in principio apud Deum. Omnia per ipsum facta sunt, et sine ipso factum est nihil, quod factum est; in ipso vita erat, et vita erat lux hominum, et lux in tenebris lucet, et tenebrae eam non comprehenderunt.',
  'Fuit homo missus a Deo, cui nomen erat Ioannes; hic venit in testimonium, ut testimonium perhiberet de lumine, ut omnes crederent per illum. Non erat ille lux, sed ut testimonium perhiberet de lumine. Erat lux vera, quae illuminat omnem hominem, veniens in mundum.',
] as const;

/** Las letras del texto, en su orden y sin espacios ni puntuación. */
export const LETRAS_DEL_LIBRO = PAGINAS.join('').replace(/\P{L}/gu, '');

export const LECTURA = '"Literata Variable", Georgia, serif';
const INTERFAZ = '"Schibsted Grotesk Variable", system-ui, sans-serif';

const HOJA = { ancho: 1024, alto: 1352, margen: 116, cuerpo: 66, linea: 96 };

/** Una letra impresa: de qué página, en qué punto (de 0 a 1, desde el lomo) y cuál es. */
export interface Letra {
  pagina: 0 | 1;
  u: number;
  v: number;
  signo: string;
}

export const cargarLetras = () =>
  Promise.all([
    document.fonts.load(`500 ${HOJA.cuerpo}px ${LECTURA}`),
    document.fonts.load(`600 40px ${INTERFAZ}`),
  ]);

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

/** Las dos páginas en una imagen: en rojo, dónde hay tinta; en verde, dónde va el color. */
export function imprimirPaginas() {
  const { ancho, alto, margen, cuerpo, linea } = HOJA;
  const { lienzo, pincel } = lienzoDe(ancho * 2, alto);
  const letras: Letra[] = [];

  PAGINAS.forEach((texto, i) => {
    const pagina = i as 0 | 1;
    const izquierda = pagina * ancho + margen;
    const util = ancho - 2 * margen;
    const capital = texto.charAt(0);

    pincel.fillStyle = '#0f0';
    pincel.font = `500 ${linea * 3.35}px ${LECTURA}`;
    const anchoCapital = pincel.measureText(capital).width + 34;
    pincel.fillText(capital, izquierda - 6, margen + linea * 2.62);

    pincel.fillStyle = '#f00';
    pincel.font = `500 ${cuerpo}px ${LECTURA}`;
    const espacio = pincel.measureText(' ').width;
    const palabras = texto.slice(1).split(' ');
    let renglon = 0;
    while (palabras.length > 0) {
      const sangria = renglon < 3 ? anchoCapital : 0;
      const cabe = util - sangria;
      const puestas: { palabra: string; mide: number }[] = [];
      let suma = 0;
      while (palabras[0] !== undefined) {
        const mide = pincel.measureText(palabras[0]).width;
        if (puestas.length > 0 && suma + mide + espacio * puestas.length > cabe) break;
        puestas.push({ palabra: palabras.shift() ?? '', mide });
        suma += mide;
      }
      // Se justifica como en un libro; el último renglón queda suelto.
      const hueco =
        palabras.length > 0 && puestas.length > 1 ? (cabe - suma) / (puestas.length - 1) : espacio;
      let x = izquierda + sangria;
      const y = margen + linea * (renglon + 0.72);
      for (const { palabra, mide } of puestas) {
        pincel.fillText(palabra, x, y);
        for (let n = 0; n < palabra.length; n++) {
          const signo = palabra.charAt(n);
          if (!/\p{L}/u.test(signo)) continue;
          const centro = x + pincel.measureText(palabra.slice(0, n + 1)).width;
          const medio = centro - pincel.measureText(signo).width / 2;
          const enPagina = (medio - pagina * ancho) / ancho;
          letras.push({
            pagina,
            u: pagina === 0 ? 1 - enPagina : enPagina,
            v: (y - cuerpo * 0.3) / alto,
            signo,
          });
        }
        x += mide + hueco;
      }
      renglon++;
    }
  });
  return { textura: texturaDe(lienzo), letras };
}

/** Alto de la celda de una letra respecto al ancho de la página: así salen del tamaño impreso. */
export const CELDA_EN_PAGINA = (HOJA.cuerpo * 1.5) / HOJA.ancho;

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

export const muestrarioDeNumerales = (numerales: number[]) =>
  muestrario(numerales.map(String), `600 50px ${INTERFAZ}`, 144, 72);
