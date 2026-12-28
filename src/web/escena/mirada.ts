import type { PerspectiveCamera } from 'three';

/** El libro abierto sobre el atril, en medidas de la escena. La mesa está a la altura cero. */
export const LIBRO = { ancho: 1.55, largo: 2.2, alto: 0.46, inclinacion: 0.4 };

export const APERTURA = 34;
/** Lo que mide un píxel de la página cuando la mesa se mira desde arriba. */
export const POR_PIXEL = 0.0072;
/** A qué altura de la mesa queda el centro de la pantalla al terminar la portada. */
const TRAS_EL_LIBRO = 4.9;
/** La portada se deja atrás un poco antes de haberla bajado entera. */
const HASTA_ARRIBA = 0.92;
const AIRE = 22;

/** Desde dónde se mira: al llegar, sentado a la mesa, o inclinado sobre el libro. */
export type Vista = 'sala' | 'mesa' | 'libro';
/** Cuánto se mira hacia abajo en cada una, en radianes. */
const PICADO: Record<Vista, number> = {
  sala: 0.62,
  mesa: 0.6,
  libro: Math.PI / 2 - LIBRO.inclinacion - 0.09,
};

export interface Medidas {
  ancho: number;
  alto: number;
  /** Dónde terminan el título y la barra, en píxeles. */
  claro: number;
  /** Dónde empiezan los botones de abajo. */
  pie: number;
  /** Dónde termina la cabecera. */
  techo?: number;
}

type Punto = [number, number, number];

/** Lo que hace falta para poner la cámara en una vista, y dónde queda el libro en la pantalla. */
export interface Encuadre {
  picado: number;
  foco: Punto;
  distancia: number;
  /** Píxeles que se corre la imagen para que el libro quede en su hueco. */
  corrido: number;
  caja: { izquierda: number; derecha: number; arriba: number; abajo: number };
}

const entre = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const suave = (t: number) => t * t * (3 - 2 * t);

const TAN = Math.tan((APERTURA * Math.PI) / 360);
/** Hasta este ancho, en píxeles, se está ante un teléfono. */
const ESTRECHA = 700;

type Mirada = Pick<Encuadre, 'picado' | 'foco' | 'distancia'>;

/** En qué píxel cae un punto con esa mirada, sin correr nada. */
function enPantalla([x, y, z]: Punto, m: Mirada, { ancho, alto }: Medidas) {
  const [seno, coseno] = [Math.sin(m.picado), Math.cos(m.picado)];
  const [dx, dy, dz] = [x - m.foco[0], y - m.foco[1], z - m.foco[2]];
  const hondo = m.distancia - (dy * seno + dz * coseno);
  const escala = alto / (2 * TAN * hondo);
  return { x: ancho / 2 + dx * escala, y: alto / 2 - (dy * coseno - dz * seno) * escala };
}

/** Las esquinas del libro, ya inclinado sobre el atril; o solo las de la página derecha. */
function cajaDelLibro(m: Mirada, medidas: Medidas, unaPagina: boolean) {
  const { ancho, largo, alto, inclinacion } = LIBRO;
  const [seno, coseno] = [Math.sin(inclinacion), Math.cos(inclinacion)];
  const puntos = (unaPagina ? [0, 1] : [-1.08, 1.08]).flatMap((lado) =>
    [-1, 1].map((fondo) => {
      const z = (fondo * largo * (unaPagina ? 1.02 : 1.1)) / 2;
      const grueso = 0.2;
      return enPantalla(
        [lado * ancho, alto - z * seno + grueso * coseno, z * coseno + grueso * seno],
        m,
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

/** El sitio que el libro puede ocupar en cada vista, y cuánto de lo que sobra queda encima. */
function huecoDe(vista: Vista, { ancho, alto, claro, pie, techo = 0 }: Medidas) {
  const estrecha = ancho < ESTRECHA;
  if (vista === 'sala')
    return {
      ancho: ancho * (estrecha ? 0.94 : 0.66),
      arriba: claro + AIRE,
      abajo: pie,
      sobra: 0.3,
    };
  // Sobre la mesa el libro crece, pero se sigue viendo lo que lo rodea. En el teléfono, sus tapas se salen.
  if (vista === 'mesa')
    return {
      ancho: ancho * (estrecha ? 1.14 : 0.66),
      arriba: Math.max(techo + AIRE, alto * (estrecha ? 0.34 : 0.27)),
      abajo: pie - (estrecha ? alto * 0.1 : 0),
      sobra: estrecha ? 0.6 : 0.4,
    };
  return { ancho: ancho * 0.92, arriba: techo + 10, abajo: pie, sobra: 0.5 };
}

/** Coloca el libro en el hueco que dejan el título y los botones, tan grande como quepa. */
export function encuadrar(medidas: Medidas, vista: Vista = 'sala'): Encuadre {
  const hueco = huecoDe(vista, medidas);
  const unaPagina = vista === 'libro' && medidas.ancho < ESTRECHA;
  const alto = Math.max(150, hueco.abajo - hueco.arriba);
  const foco: Punto = [unaPagina ? LIBRO.ancho / 2 : 0, LIBRO.alto, 0];
  const mirada: Mirada = { picado: PICADO[vista], foco, distancia: 8 };
  // Al acercarse crece también la perspectiva: en pocas vueltas da con el tamaño justo.
  for (let i = 0; i < 8; i++) {
    const { izquierda, derecha, arriba, abajo } = cajaDelLibro(mirada, medidas, unaPagina);
    mirada.distancia = entre(
      mirada.distancia * Math.max((derecha - izquierda) / hueco.ancho, (abajo - arriba) / alto),
      2.4,
      40,
    );
  }
  const caja = cajaDelLibro(mirada, medidas, unaPagina);
  const sobra = Math.max(0, alto - (caja.abajo - caja.arriba));
  const corrido = caja.arriba - (hueco.arriba + sobra * hueco.sobra);
  return {
    ...mirada,
    corrido,
    caja: { ...caja, arriba: caja.arriba - corrido, abajo: caja.abajo - corrido },
  };
}

/** Dónde acaba la mesa: justo debajo de lo que se lee sobre la pared, pero siempre detrás del libro. */
export function fondoDeLaMesa(encuadre: Encuadre, medidas: Medidas): number {
  let fondo = -1.9;
  while (
    fondo > -7 &&
    enPantalla([0, 0, fondo], encuadre, medidas).y - encuadre.corrido > medidas.claro + AIRE
  )
    fondo -= 0.1;
  return fondo;
}

/** Qué punto del muro se ve en un píxel. */
export function sobreElMuro(
  px: number,
  py: number,
  fondo: number,
  { picado, foco, distancia, corrido }: Encuadre,
  { ancho, alto }: Medidas,
) {
  const [seno, coseno] = [Math.sin(picado), Math.cos(picado)];
  const paso = (2 * TAN) / alto;
  const [u, v] = [(px - ancho / 2) * paso, (alto / 2 - (py + corrido)) * paso];
  const lejos = (fondo - foco[2] - coseno * distancia) / (-coseno - v * seno);
  return { x: foco[0] + u * lejos, y: foco[1] + seno * distancia + (-seno + v * coseno) * lejos };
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

/** Cómo se ve cada vista en esta pantalla, y cuánto se está en cada una: lo demás es la sala. */
export interface Lugar {
  vistas: Record<Vista, Encuadre>;
  mesa: number;
  libro: number;
}

/**
 * Pone la cámara. Arriba se mira el libro sentado, más o menos cerca; al bajar, la vista se levanta hasta
 * quedar sobre la mesa, que desde ahí avanza exactamente lo mismo que la página: por eso las hojas
 * parecen apoyadas. `entrada` lleva de donde se esté a dentro de la página derecha.
 */
export function mirar(
  camara: PerspectiveCamera,
  { vistas: { sala, mesa, libro }, ...cuanto }: Lugar,
  { ancho, alto }: Pick<Medidas, 'ancho' | 'alto'>,
  scroll: number,
  balanceo: Balanceo,
  entrada = 0,
) {
  const t = suave(bajada(scroll, alto));
  const dentro = suave(entrada);
  const entreVistas = (de: (e: Encuadre) => number) => {
    const cerca = de(sala) + (de(mesa) - de(sala)) * cuanto.mesa;
    return cerca + (de(libro) - cerca) * cuanto.libro;
  };
  const mezcla = (de: (e: Encuadre) => number, b: number, c: number) => {
    const a = entreVistas(de);
    return a + (b - a) * t + (c - (a + (b - a) * t)) * dentro;
  };
  const { inclinacion } = LIBRO;
  const picado = mezcla((e) => e.picado, Math.PI / 2, Math.PI / 2 - inclinacion);
  const distancia = mezcla((e) => e.distancia, alturaDesdeArriba(alto), 0.55);
  const libre = (1 - t) * (1 - dentro);
  // Leyendo de cerca, un vaivén como el de lejos marearía.
  const suelto = libre * (1 - cuanto.libro * 0.75);
  const giro = balanceo.x * suelto;
  const p = Math.max(0.16, picado + balanceo.y * suelto);
  const foco = {
    x: mezcla((e) => e.foco[0], 0, LIBRO.ancho * 0.52),
    y: mezcla((e) => e.foco[1], 0, LIBRO.alto + 0.2),
    z: mezcla((e) => e.foco[2], sobreLaMesa(scroll, alto), 0),
  };
  const llano = Math.cos(p) * distancia;
  camara.rotation.set(-p, giro, 0, 'YXZ');
  camara.position.set(
    foco.x + Math.sin(giro) * llano,
    foco.y + Math.sin(p) * distancia,
    foco.z + Math.cos(giro) * llano,
  );
  camara.aspect = ancho / alto;
  const corrido = entreVistas((e) => e.corrido) * libre;
  if (corrido) camara.setViewOffset(ancho, alto, 0, corrido, ancho, alto);
  else camara.clearViewOffset();
  camara.updateProjectionMatrix();
}
