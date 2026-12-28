import type { Texture } from 'three';
import type { LibroDeLaMesa, Pliego } from '../pliegos.ts';
import { papel, textura } from './materia.ts';
import { cargarLetras, LECTURA, PAGINAS } from './tinta.ts';

const HOJA = { ancho: 1024, alto: 1453, margen: 118 };
/** Tinta de imprenta y los colores de cada parte, como en el resto de la aplicación en claro. */
const TINTA = '#2b2119';
const APAGADA = '#6b5b45';
const DE_PARTE = ['#7a2f1c', '#2b50d8', '#0a7554', '#b5264f', '#8a5300'];

/** Dónde quedó un renglón, de 0 a 1 desde la esquina de arriba a la izquierda. */
export interface Renglon {
  arriba: number;
  abajo: number;
  entrada: number;
}

export interface Pagina {
  textura: Texture;
  renglones: Renglon[];
}

type Pincel = CanvasRenderingContext2D;

const letra = (pincel: Pincel, peso: number, cuerpo: number) => {
  pincel.font = `${peso} ${cuerpo}px ${LECTURA}`;
};

/** Reparte un texto en renglones que quepan en ese ancho. */
function repartir(pincel: Pincel, texto: string, ancho: number): string[] {
  const renglones: string[] = [''];
  for (const palabra of texto.split(' ')) {
    const actual = renglones.at(-1) ?? '';
    const junto = actual ? `${actual} ${palabra}` : palabra;
    if (actual && pincel.measureText(junto).width > ancho) renglones.push(palabra);
    else renglones[renglones.length - 1] = junto;
  }
  return renglones;
}

/** Estrecha los renglones mientras no salga uno más: así ninguno se queda con una palabra suelta. */
function equilibrar(pincel: Pincel, texto: string, ancho: number): string[] {
  let mejor = repartir(pincel, texto, ancho);
  for (let a = ancho * 0.94; a > ancho * 0.4 && mejor.length > 1; a *= 0.94) {
    const otra = repartir(pincel, texto, a);
    if (otra.length > mejor.length) break;
    mejor = otra;
  }
  return mejor;
}

/** Un filete con un rombo en medio: separa sin llenar la página de adornos. */
function filete(pincel: Pincel, y: number, tono: string, ancho = 190) {
  const centro = HOJA.ancho / 2;
  pincel.strokeStyle = tono;
  pincel.fillStyle = tono;
  pincel.lineWidth = 3;
  pincel.beginPath();
  for (const lado of [-1, 1]) {
    pincel.moveTo(centro + lado * 22, y);
    pincel.lineTo(centro + lado * ancho, y);
  }
  pincel.stroke();
  pincel.beginPath();
  pincel.moveTo(centro, y - 10);
  pincel.lineTo(centro + 10, y);
  pincel.lineTo(centro, y + 10);
  pincel.lineTo(centro - 10, y);
  pincel.fill();
}

function cruz(pincel: Pincel, y: number, tono: string) {
  const centro = HOJA.ancho / 2;
  pincel.fillStyle = tono;
  pincel.fillRect(centro - 9, y, 18, 190);
  pincel.fillRect(centro - 56, y + 52, 112, 18);
}

function portadilla(pincel: Pincel, pliego: Pliego) {
  const { ancho } = HOJA;
  const tono = DE_PARTE[pliego.parte] ?? TINTA;
  const sinRotulo = !pliego.rotulo;
  if (sinRotulo) cruz(pincel, 250, tono);
  pincel.textAlign = 'center';
  letra(pincel, 500, 88);
  const lineas = equilibrar(pincel, pliego.titulo, ancho - 2 * HOJA.margen);
  let y = sinRotulo ? 620 : 560;
  if (pliego.rotulo) {
    letra(pincel, 500, 46);
    pincel.fillStyle = tono;
    pincel.fillText(pliego.rotulo, ancho / 2, y - 130);
    letra(pincel, 500, 88);
  }
  pincel.fillStyle = TINTA;
  for (const linea of lineas) {
    pincel.fillText(linea, ancho / 2, y);
    y += 108;
  }
  filete(pincel, y + 10, tono);
}

function indice(pincel: Pincel, pliego: Pliego): Renglon[] {
  const { ancho, alto, margen } = HOJA;
  const util = ancho - 2 * margen;
  const tono = DE_PARTE[pliego.parte] ?? TINTA;
  pincel.textAlign = 'left';
  const lineasDe = pliego.entradas.map(({ titulo }) => {
    letra(pincel, 500, 62);
    return equilibrar(pincel, titulo, util);
  });
  const altoDe = (i: number) =>
    (lineasDe[i]?.length ?? 1) * 74 + (pliego.entradas[i]?.detalle ? 56 : 0);
  const suma = lineasDe.reduce((total, _, i) => total + altoDe(i), 0);
  const aire = Math.min(86, (alto - 2 * margen - suma) / Math.max(1, lineasDe.length));
  let y = (alto - suma - aire * (lineasDe.length - 1)) / 2;
  return pliego.entradas.map(({ detalle }, i) => {
    const arriba = y;
    letra(pincel, 500, 62);
    pincel.fillStyle = TINTA;
    for (const linea of lineasDe[i] ?? []) {
      pincel.fillText(linea, margen, y + 58);
      y += 74;
    }
    if (detalle) {
      letra(pincel, 500, 44);
      pincel.fillStyle = pliego.parte ? tono : APAGADA;
      pincel.fillText(detalle, margen, y + 38);
      y += 56;
    }
    const renglon = {
      arriba: (arriba - aire / 2) / alto,
      abajo: (y + aire / 2) / alto,
      entrada: i,
    };
    y += aire;
    return renglon;
  });
}

/** Una página de texto corrido, para las que solo se ven pasar: el prólogo de san Juan. */
function corrida(pincel: Pincel) {
  const { ancho, alto, margen } = HOJA;
  pincel.fillStyle = TINTA;
  letra(pincel, 400, 46);
  const lineas = repartir(pincel, PAGINAS.join(' '), ancho - 2 * margen);
  for (let i = 0; margen + (i + 1) * 68 < alto - margen; i++)
    pincel.fillText(lineas[i % lineas.length] ?? '', margen, margen + (i + 1) * 68);
}

/** Imprime cada página la primera vez que se ve y la guarda: abrir el libro no espera a todas. */
export async function abrirImprenta(libro: LibroDeLaMesa, detalle: number) {
  await cargarLetras();
  const hechas = new Map<string, Pagina>();
  const imprimir = (clave: string, dibujar: (pincel: Pincel) => Renglon[] | undefined): Pagina => {
    const guardada = hechas.get(clave);
    if (guardada) return guardada;
    const { nodo, pincel } = papel(
      Math.round(HOJA.ancho * detalle),
      Math.round(HOJA.alto * detalle),
      hechas.size + 3,
    );
    pincel.scale(detalle, detalle);
    const renglones = dibujar(pincel) ?? [];
    const pagina = { textura: textura(nodo), renglones };
    hechas.set(clave, pagina);
    return pagina;
  };
  return {
    izquierda: (n: number) =>
      imprimir(`i${n}`, (p) => {
        const pliego = libro.pliegos[n];
        if (pliego) portadilla(p, pliego);
        return undefined;
      }),
    derecha: (n: number) =>
      imprimir(`d${n}`, (p) => {
        const pliego = libro.pliegos[n];
        return pliego ? indice(p, pliego) : undefined;
      }),
    corrida: () =>
      imprimir('corrida', (p) => {
        corrida(p);
        return undefined;
      }),
    blanca: () => imprimir('blanca', () => undefined),
    cerrar() {
      for (const { textura: t } of hechas.values()) t.dispose();
      hechas.clear();
    },
  };
}

export type Imprenta = Awaited<ReturnType<typeof abrirImprenta>>;
