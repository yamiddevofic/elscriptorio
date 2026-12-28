import type { PerspectiveCamera } from 'three';

/** El libro abierto sobre el atril, en medidas de la escena. La mesa está a la altura cero. */
export const LIBRO = { ancho: 1.55, largo: 2.2, alto: 0.46, inclinacion: 0.4 };

export const APERTURA = 34;
/** Desde dónde se mira el libro al llegar: sentado a la mesa. */
const PICADO = 0.62;
/** Lo que mide un píxel de la página cuando la mesa se mira desde arriba. */
export const POR_PIXEL = 0.0072;
/** A qué altura de la mesa queda el centro de la pantalla al terminar la portada. */
const TRAS_EL_LIBRO = 4.9;
/** La portada se deja atrás un poco antes de haberla bajado entera. */
const HASTA_ARRIBA = 0.92;
const AIRE = 26;

export interface Medidas {
  ancho: number;
  alto: number;
  /** Dónde terminan el título y la barra, en píxeles. */
  claro: number;
  /** Dónde empiezan los botones de abajo. */
  pie: number;
}

export interface Encuadre {
  distancia: number;
  /** Píxeles que se corre la imagen para que el libro quede bajo la barra. */
  corrido: number;
  /** Dónde acaba la mesa y empieza la pared. */
  fondo: number;
  /** El libro en la pantalla. */
  caja: { izquierda: number; derecha: number; arriba: number; abajo: number };
}

const entre = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const suave = (t: number) => t * t * (3 - 2 * t);

const TAN = Math.tan((APERTURA * Math.PI) / 360);

/** En qué píxel cae un punto, mirando el centro del libro desde esa distancia y sin correr nada. */
function enPantalla(
  [x, y, z]: [number, number, number],
  distancia: number,
  { ancho, alto }: Medidas,
) {
  const [seno, coseno] = [Math.sin(PICADO), Math.cos(PICADO)];
  const dy = y - LIBRO.alto;
  const hondo = distancia - (dy * seno + z * coseno);
  const escala = alto / (2 * TAN * hondo);
  return { x: ancho / 2 + x * escala, y: alto / 2 - (dy * coseno - z * seno) * escala };
}

/** Las esquinas del libro, ya inclinado sobre el atril. */
function cajaDelLibro(distancia: number, medidas: Medidas) {
  const { ancho, largo, alto, inclinacion } = LIBRO;
  const [seno, coseno] = [Math.sin(inclinacion), Math.cos(inclinacion)];
  const puntos = [-1, 1].flatMap((lado) =>
    [-1, 1].map((fondo) => {
      const z = (fondo * largo * 1.06) / 2;
      const grueso = 0.2;
      return enPantalla(
        [lado * ancho * 1.03, alto - z * seno + grueso * coseno, z * coseno + grueso * seno],
        distancia,
        medidas,
      );
    }),
  );
  return {
    izquierda: Math.min(...puntos.map((p) => p.x)),
    derecha: Math.max(...puntos.map((p) => p.x)),
    arriba: Math.min(...puntos.map((p) => p.y)),
    abajo: Math.max(...puntos.map((p) => p.y)),
  };
}

/** Coloca el libro en el hueco que dejan el título y los botones, tan grande como quepa. */
export function encuadrar(medidas: Medidas): Encuadre {
  const { ancho, claro, pie } = medidas;
  const hueco = {
    ancho: ancho * (ancho < 700 ? 0.94 : 0.66),
    alto: Math.max(150, pie - claro - AIRE),
  };
  let distancia = 8;
  // Al acercarse crece también la perspectiva: en pocas vueltas da con el tamaño justo.
  for (let i = 0; i < 6; i++) {
    const { izquierda, derecha, arriba, abajo } = cajaDelLibro(distancia, medidas);
    distancia *= Math.max((derecha - izquierda) / hueco.ancho, (abajo - arriba) / hueco.alto);
    distancia = entre(distancia, 4.2, 40);
  }
  const caja = cajaDelLibro(distancia, medidas);
  // Si sobra alto, el libro sube hacia la barra: es lo que se mira después de ella.
  const sobra = Math.max(0, hueco.alto - (caja.abajo - caja.arriba));
  const corrido = caja.arriba - (claro + AIRE + sobra * 0.3);
  // La mesa termina justo debajo de lo que se lee sobre la pared, pero siempre detrás del libro.
  let fondo = -1.5;
  while (fondo > -7 && enPantalla([0, 0, fondo], distancia, medidas).y - corrido > claro + AIRE)
    fondo -= 0.1;
  return {
    distancia,
    corrido,
    fondo,
    caja: { ...caja, arriba: caja.arriba - corrido, abajo: caja.abajo - corrido },
  };
}

/** Cuánto se ha dejado atrás la portada, de 0 a 1. */
export const bajada = (scroll: number, alto: number) => entre(scroll / (alto * HASTA_ARRIBA), 0, 1);

/** Qué punto de la mesa está en el centro de la pantalla cuando ya se mira desde arriba. */
export const sobreLaMesa = (scroll: number, alto: number) =>
  TRAS_EL_LIBRO + (scroll - alto) * POR_PIXEL;

/** Cuánto hay que alejarse para que un píxel de la página mida siempre lo mismo en la mesa. */
const alturaDesdeArriba = (alto: number) => (alto * POR_PIXEL) / (2 * TAN);

export interface Balanceo {
  x: number;
  y: number;
}

/**
 * Pone la cámara. Arriba se mira el libro sentado; al bajar, la vista se levanta hasta quedar sobre la
 * mesa, que desde ahí avanza exactamente lo mismo que la página: por eso las hojas parecen apoyadas.
 * `entrada` lleva de donde se esté a dentro de la página derecha.
 */
export function mirar(
  camara: PerspectiveCamera,
  encuadre: Encuadre,
  { ancho, alto }: Pick<Medidas, 'ancho' | 'alto'>,
  scroll: number,
  balanceo: Balanceo,
  entrada = 0,
) {
  const t = suave(bajada(scroll, alto));
  const dentro = suave(entrada);
  const mezcla = (a: number, b: number, c: number) =>
    a + (b - a) * t + (c - (a + (b - a) * t)) * dentro;
  const { inclinacion } = LIBRO;
  const picado = mezcla(PICADO, Math.PI / 2, Math.PI / 2 - inclinacion);
  const distancia = mezcla(encuadre.distancia, alturaDesdeArriba(alto), 0.55);
  const libre = (1 - t) * (1 - dentro);
  const giro = balanceo.x * libre;
  const p = picado + balanceo.y * libre;
  const foco = {
    x: mezcla(0, 0, LIBRO.ancho * 0.52),
    y: mezcla(LIBRO.alto, 0, LIBRO.alto + 0.2),
    z: mezcla(0, sobreLaMesa(scroll, alto), 0),
  };
  const llano = Math.cos(p) * distancia;
  camara.rotation.set(-p, giro, 0, 'YXZ');
  camara.position.set(
    foco.x + Math.sin(giro) * llano,
    foco.y + Math.sin(p) * distancia,
    foco.z + Math.cos(giro) * llano,
  );
  camara.aspect = ancho / alto;
  const corrido = encuadre.corrido * libre;
  if (corrido) camara.setViewOffset(ancho, alto, 0, corrido, ancho, alto);
  else camara.clearViewOffset();
  camara.updateProjectionMatrix();
}
