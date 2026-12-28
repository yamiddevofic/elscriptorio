import { MirroredRepeatWrapping, type Texture } from 'three';
import { azar } from './azar.ts';
import { crearRuido, lienzo, respiro, textura } from './materia.ts';

/** Lo que mide el dibujo del muro, en medidas de la escena. A los lados se repite en espejo. */
export const MURO = { ancho: 16, alto: 5.4 };
const PUNTOS = { x: 1536, y: 518 };
const HILADA = 0.52;
const JUNTA = 0.011;
/** Una arquería ciega a cada lado: en medio queda el muro liso, que es donde se lee. */
const ARCOS = [4.05, 5.75, 7.45].flatMap((centro) => [
  { centro, medio: 0.85 },
  { centro: -centro, medio: 0.85 },
]);
/** Donde la columna acaba y empieza a curvarse el arco. */
const IMPOSTA = 1.08;
const FUSTE = 0.075;
/** Hasta dónde llega la moldura desde su eje. */
const VUELO = 0.24;

const suave = (a: number, b: number, n: number) => {
  const t = Math.min(1, Math.max(0, (n - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Cuánto sobresale la moldura a cierta distancia de su eje. Es la misma en la columna y en el arco. */
function moldura(d: number, y: number) {
  const capitel =
    suave(IMPOSTA - 0.24, IMPOSTA - 0.03, y) * (1 - suave(IMPOSTA + 0.05, IMPOSTA + 0.08, y));
  const basa = 1 - suave(0.14, 0.3, y);
  const radio = FUSTE + capitel * 0.085 + basa * 0.07;
  const bocel = d < radio ? Math.sqrt(radio * radio - d * d) : 0;
  const abaco =
    0.15 *
    suave(IMPOSTA - 0.045, IMPOSTA - 0.025, y) *
    (1 - suave(IMPOSTA + 0.045, IMPOSTA + 0.065, y)) *
    (1 - suave(0.185, 0.205, d));
  const listel = 0.035 * (1 - suave(0.012, 0.035, Math.abs(d - 0.155)));
  const caveto = -0.03 * (1 - suave(0.12, VUELO, d));
  return Math.max(bocel, abaco, listel) + caveto;
}

/** Dónde cae el sol que cruza una ventana de dos arcos, de 0 a 1. Entra al sesgo. */
function alSol(x: number, y: number) {
  const suya = y + (x - 2.75) * 0.3;
  const en = (desde: number) => {
    const u = (x - desde) / 0.72;
    const arriba = 2.5 - 0.62 * Math.abs(2 * u - 1) ** 1.7;
    return (
      suave(-0.05, 0.05, u) *
      (1 - suave(0.95, 1.05, u)) *
      suave(0.32, 0.4, suya) *
      (1 - suave(arriba - 0.05, arriba + 0.05, suya))
    );
  };
  return en(2.75) + en(3.62);
}

/** Dónde está la vela respecto al muro. */
export interface Luz {
  x: number;
  y: number;
  lejos: number;
}

/**
 * Un muro de sillares con arcos ojivales ciegos. Se calcula su relieve una vez, y la luz del día o de la
 * vela se le aplica después: por eso sombras y bordes coinciden con lo que alumbra la mesa.
 */
export async function crearMuro(detalle: number) {
  const ancho = Math.round(PUNTOS.x * detalle);
  const alto = Math.round(PUNTOS.y * detalle);
  const relieve = new Float32Array(ancho * alto);
  const tono = new Float32Array(ancho * alto);
  const ruido = crearRuido(13);
  const dado = azar(5);
  const hiladas = Array.from({ length: Math.ceil(MURO.alto / HILADA) }, () => {
    const cortes = [-MURO.ancho / 2 - dado() * 0.8];
    while ((cortes.at(-1) ?? 0) < MURO.ancho / 2)
      cortes.push((cortes.at(-1) ?? 0) + 0.85 + dado() * 0.7);
    return cortes.map((x) => ({
      x,
      tono: 0.93 + dado() * 0.12,
      // Ningún sillar queda perfectamente a plomo.
      vuelca: [(dado() - 0.5) * 0.05, (dado() - 0.5) * 0.06] as const,
      sale: dado() * 0.012,
    }));
  });
  for (let fila = 0; fila < alto; fila++) {
    if (fila % 48 === 0) await respiro();
    const y = (1 - (fila + 0.5) / alto) * MURO.alto;
    const enHilada = y % HILADA;
    const hilada = hiladas[Math.floor(y / HILADA)] ?? [];
    let n = 0;
    for (let col = 0; col < ancho; col++) {
      const x = ((col + 0.5) / ancho - 0.5) * MURO.ancho;
      while ((hilada[n + 1]?.x ?? Number.POSITIVE_INFINITY) <= x) n++;
      const sillar = hilada[n];
      const siguiente = hilada[n + 1];
      if (!sillar || !siguiente) continue;
      let d = 9;
      let dentro = false;
      for (const { centro, medio } of ARCOS) {
        const lejos = Math.abs(x - centro);
        if (lejos > medio + 0.4) continue;
        const eje =
          y <= IMPOSTA
            ? lejos - medio
            : Math.sqrt((lejos + medio) ** 2 + (y - IMPOSTA) ** 2) - 2 * medio;
        if (Math.abs(eje) < Math.abs(d)) {
          d = eje;
          dentro = eje < 0;
        }
      }
      d = Math.abs(d);
      const mella = ruido(x * 4, y * 4) * 0.012;
      const borde =
        Math.min(x - sillar.x, siguiente.x - x, enHilada, HILADA - enHilada) - mella * 0.7;
      const hueco = 1 - suave(JUNTA * 0.4, JUNTA * 2.2, borde);
      const grano = ruido(x * 24, y * 24) * 0.0055 + ruido(x * 66, y * 66) * 0.002;
      let h =
        sillar.sale +
        (x - sillar.x) * sillar.vuelca[0] * 0.3 +
        enHilada * sillar.vuelca[1] * 0.4 +
        grano +
        mella -
        hueco * 0.02;
      if (dentro) h -= 0.04;
      let t = sillar.tono * (0.94 + ruido(x * 1.4, y * 1.7) * 0.1) * (1 - hueco * 0.12);
      if (d < VUELO) {
        const m = moldura(d, y);
        const funde = 1 - suave(VUELO * 0.72, VUELO, d);
        h += (0.02 + m + grano * 0.4 - h) * funde;
        // La luz no llega al fondo de las molduras.
        t += (1 - 0.16 * (1 - suave(0, 0.05, Math.abs(d - 0.11))) - t) * funde;
      }
      const i = fila * ancho + col;
      relieve[i] = h;
      tono[i] = t;
    }
  }

  /** El muro tal como lo ve la luz: la de la ventana, o la vela que está a esa altura y distancia. */
  const alumbrar = async (vela: Luz | null): Promise<Texture> => {
    const { nodo, pincel } = lienzo(ancho, alto);
    const imagen = pincel.createImageData(ancho, alto);
    const porPunto = MURO.ancho / ancho;
    for (let fila = 0; fila < alto; fila++) {
      if (fila % 48 === 0) await respiro();
      for (let col = 0; col < ancho; col++) {
        const i = fila * ancho + col;
        const h = relieve[i] ?? 0;
        const dx =
          ((relieve[col ? i - 1 : i] ?? h) - (relieve[col < ancho - 1 ? i + 1 : i] ?? h)) /
          (2 * porPunto);
        const dy =
          ((relieve[fila < alto - 1 ? i + ancho : i] ?? h) - (relieve[fila ? i - ancho : i] ?? h)) /
          (2 * porPunto);
        const largo = 1 / Math.sqrt(dx * dx + dy * dy + 1);
        const x = ((col + 0.5) / ancho - 0.5) * MURO.ancho;
        const y = (1 - (fila + 0.5) / alto) * MURO.alto;
        const t = tono[i] ?? 1;
        let [r, g, b] = [0, 0, 0];
        if (vela) {
          const [lx, ly, lz] = [vela.x - x, vela.y - y, vela.lejos - h];
          const d = Math.sqrt(lx * lx + ly * ly + lz * lz);
          const luz = (Math.max(0, dx * lx + dy * ly + lz) * largo) / d / (1 + (d / 1.25) ** 2.4);
          // Por la ventana entra un poco de luna.
          const luna = Math.max(0, (-0.5 * dx + 0.55 * dy + 0.67) * largo);
          r = t * (14 + luna * 13 + luz * 236);
          g = t * (12 + luna * 15 + luz * 156);
          b = t * (12 + luna * 17 + luz * 80);
        } else {
          const sol = Math.max(0, (-0.52 * dx + 0.5 * dy + 0.69) * largo) / 0.69;
          const luz =
            t *
            (0.76 + 0.24 * Math.min(1.2, sol)) *
            (0.955 + 0.075 * alSol(x, y)) *
            (1.02 - 0.05 * (x / MURO.ancho + 0.5));
          r = 253 * luz;
          g = 245 * luz;
          b = 220 * luz;
        }
        // Donde el muro toca la mesa llega menos luz.
        const pie = 0.72 + 0.28 * suave(0, 0.5, y);
        imagen.data[i * 4] = r * pie;
        imagen.data[i * 4 + 1] = g * pie;
        imagen.data[i * 4 + 2] = b * pie;
        imagen.data[i * 4 + 3] = 255;
      }
    }
    pincel.putImageData(imagen, 0, 0);
    const mapa = textura(nodo);
    mapa.wrapS = MirroredRepeatWrapping;
    mapa.repeat.x = 3;
    // El tramo de en medio, que es el que se ve, tiene que ser uno de los que no van en espejo.
    mapa.offset.x = 1;
    return mapa;
  };
  return { alumbrar };
}
