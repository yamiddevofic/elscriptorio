import { INDICE } from '../indice.ts';
import { azar } from './azar.ts';

/** Medidas en unidades de la escena; el centro de la pantalla es (0, 0). */
export interface Rectangulo {
  izquierda: number;
  derecha: number;
  arriba: number;
  abajo: number;
}

export interface Vista {
  /** Mitad del ancho y del alto visibles. */
  ancho: number;
  alto: number;
  /** El título, el lema, la barra y lo que hay encima de ellos: ahí no se dibuja nada. */
  hueco: Rectangulo;
}

export interface Nodo {
  x: number;
  y: number;
  z: number;
  semilla: number;
  parte: number;
  /** El numeral con que empieza un capítulo, en los nodos que lo llevan. */
  numeral: number | null;
}

export interface Libro {
  /** Medidas de una hoja y altura a la que queda el centro del libro. */
  ancho: number;
  largo: number;
  y: number;
}

/** Cuánto se inclina el libro hacia quien lo mira, en radianes. */
export const INCLINACION = 0.66;

/** Lo que hay que dejar hasta el borde para que un numeral no salga cortado. */
const MEDIO_ROTULO = 0.3;

const TOTAL = 2865;
const CAPITULOS = INDICE.flatMap(({ parte, capitulos }) =>
  capitulos.map(({ desde }) => ({ parte, numeral: desde })),
);

export function colocarLibro({ ancho, alto, hueco }: Vista): Libro {
  // En teléfonos el libro deja espacio a ambos lados. La transición hacia el tamaño
  // de escritorio es gradual para evitar saltos al girar una tableta.
  const horizontal = Math.min(1, Math.max(0, (ancho / alto - 0.75) / 0.9));
  const hoja = Math.min(alto * 0.78, ancho * (0.64 - 0.16 * horizontal));
  const largo = hoja * 1.32;
  const visible = largo * Math.sin(INCLINACION);
  const compacta = Math.min(1, Math.max(0, (1.2 - ancho / alto) / 0.45));
  // En pantallas altas se ve más del libro, siempre por debajo de la búsqueda.
  const y = Math.min(
    -alto + visible * (0.3 + 0.45 * compacta) + 2 * alto * 0.15 * compacta,
    hueco.abajo - 0.7 - visible * 0.55,
  );
  return { ancho: hoja, largo, y };
}

const dentro = ({ izquierda, derecha, arriba, abajo }: Rectangulo, x: number, y: number) =>
  x > izquierda && x < derecha && y < arriba && y > abajo;

const ampliar = (r: Rectangulo, x: number, y: number): Rectangulo => ({
  izquierda: r.izquierda - x,
  derecha: r.derecha + x,
  arriba: r.arriba + y,
  abajo: r.abajo - y,
});

/** De 0 a 1, el giro por encima del libro: de su izquierda a su derecha, como el reloj. */
function recorrido(x: number, y: number, centro: { x: number; y: number }) {
  const vuelta = (Math.atan2(y - centro.y, x - centro.x) / (2 * Math.PI) + 1.25) % 1;
  return 1 - vuelta;
}

/**
 * Reparte los nodos alrededor del título, en el orden del Catecismo: cada uno toma el color
 * de la parte que le toca y algunos llevan el numeral con que empieza un capítulo.
 */
export function repartirNodos(vista: Vista, libro: Libro, cuantos: number): Nodo[] {
  const { ancho, alto, hueco } = vista;
  // La primera línea de la pantalla es de la navegación.
  const techo = alto * 0.78;
  const sortear = azar(1213);
  const vedado = ampliar(hueco, 0.42, 0.3);
  const suelo = libro.y + libro.largo * Math.sin(INCLINACION) * 0.5 + 0.12;
  // En el teléfono solo queda sitio encima del libro: los nodos van más juntos.
  const separacion = Math.min(Math.sqrt((4 * ancho * alto) / cuantos) * 0.62, ancho * 0.24);
  const nodos: Nodo[] = [];

  // Se reparte la mitad derecha y se refleja: el dibujo queda simétrico, como una vidriera.
  for (let intento = 0; intento < cuantos * 40 && nodos.length < cuantos; intento++) {
    const x = separacion / 2 + sortear() * (ancho * 1.04 - separacion / 2);
    const y = suelo + sortear() * (techo - suelo);
    // Junto al libro solo hay sitio a los lados.
    const sobreElLibro = Math.abs(x) < libro.ancho * 1.05 && y < suelo + 0.35;
    if (sobreElLibro || dentro(vedado, x, y)) continue;
    if (nodos.some((n) => Math.hypot(n.x - x, n.y - y) < separacion)) continue;
    const z = (sortear() - 0.5) * 1.6;
    for (const lado of [x, -x])
      nodos.push({ x: lado, y, z, semilla: sortear(), parte: 0, numeral: null });
  }

  const centro = { x: 0, y: suelo - 0.3 };
  nodos.sort((a, b) => recorrido(a.x, a.y, centro) - recorrido(b.x, b.y, centro));
  nodos.forEach((nodo, i) => {
    const lugar = ((i + 0.5) / nodos.length) * TOTAL;
    nodo.parte = CAPITULOS.findLast((c) => c.numeral <= lugar)?.parte ?? 1;
  });

  // Los numerales van siempre en el orden del libro, espaciados y sin salirse de la pantalla.
  const candidatos = nodos.filter((n) => Math.abs(n.x) < ancho - MEDIO_ROTULO);
  const rotulos = Math.min(CAPITULOS.length, 2 * Math.max(1, Math.floor(candidatos.length / 6)));
  for (let i = 0; i < rotulos; i++) {
    const nodo = candidatos[Math.floor(((i + 0.5) / rotulos) * candidatos.length)];
    const capitulo = CAPITULOS[Math.floor(((i + 0.5) / rotulos) * CAPITULOS.length)];
    if (!nodo || !capitulo) continue;
    nodo.numeral = capitulo.numeral;
    nodo.parte = capitulo.parte;
    nodo.z = 0;
  }
  return nodos;
}

/** Une cada nodo con los más cercanos, sin pasar por detrás del título ni cruzar la pantalla. */
export function enlazar(nodos: Nodo[], hueco: Rectangulo): [number, number][] {
  const enlaces = new Map<string, [number, number]>();
  const cruza = (a: Nodo, b: Nodo) =>
    [0.2, 0.35, 0.5, 0.65, 0.8].some((t) =>
      dentro(hueco, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t),
    );
  const vecinos = nodos.map((nodo, i) =>
    nodos
      .map((otro, j) => ({ otro, j, lejos: Math.hypot(nodo.x - otro.x, nodo.y - otro.y) }))
      .filter(({ j }) => j !== i)
      .sort((a, b) => a.lejos - b.lejos),
  );
  const cerca = vecinos.reduce((suma, [primero]) => suma + (primero?.lejos ?? 0), 0);
  const alcance = (cerca / Math.max(1, nodos.length)) * 2.2;
  nodos.forEach((nodo, i) => {
    const cercanos = (vecinos[i] ?? [])
      .filter(({ otro, lejos }) => lejos < alcance && !cruza(nodo, otro))
      .slice(0, 3);
    for (const { j } of cercanos) {
      const par: [number, number] = i < j ? [i, j] : [j, i];
      enlaces.set(par.join(), par);
    }
  });
  return [...enlaces.values()];
}
