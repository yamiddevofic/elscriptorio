/**
 * Cómo se mueven las cosas de la mesa: su peso, el aire y lo que las sujeta. Sin Three.js, para poder
 * probarlo. En medidas de la escena y segundos.
 */
const entre = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
export const entre0y1 = (n: number) => entre(n, 0, 1);

/** Más de esto en un paso y los muelles se disparan: se reparte en varios. */
const PASO = 1 / 90;
export function enPasos(dt: number, hacer: (paso: number) => void) {
  const veces = Math.max(1, Math.ceil(Math.min(dt, 0.1) / PASO));
  for (let i = 0; i < veces; i++) hacer(Math.min(dt, 0.1) / veces);
}

/** Algo sujeto que se aparta, vuelve y oscila hasta quedarse quieto. */
export function crearResorte(rigidez: number, freno: number, inicio = 0) {
  let valor = inicio;
  let velocidad = 0;
  let meta = inicio;
  return {
    valor: () => valor,
    quieto: () => Math.abs(valor - meta) < 1e-3 && Math.abs(velocidad) < 1e-2,
    ir(a: number) {
      meta = a;
    },
    empujar(impulso: number) {
      velocidad += impulso;
    },
    mover(dt: number) {
      enPasos(dt, (paso) => {
        velocidad += ((meta - valor) * rigidez - velocidad * freno) * paso;
        valor += velocidad * paso;
      });
      return valor;
    },
  };
}

export type Resorte = ReturnType<typeof crearResorte>;

/** Lo deprisa que una mano levanta una hoja, en vueltas de lado a lado por segundo. */
const LEVANTAR = 1.9;
/** Hasta aquí la acompaña la mano; pasada la vertical, cae por su peso. */
const DE_PIE = 0.55;
const PESO = 7;
const AIRE = 2;
/** Al llegar, el aire que queda debajo la frena. */
const COLCHON = { desde: 0.22, fuerza: 7 };

/**
 * Una hoja sujeta por el lomo, de 0 (tendida a la derecha) a 1 (a la izquierda). `curva` dice cuánto se
 * comba: con la mano, la esquina va por delante; al caer, el aire la retrasa.
 */
export function crearVuelo() {
  let giro = 0;
  let velocidad = 0;
  let curva = 0;
  let mano = 0;
  /** De qué lado la cogieron: 1 si estaba a la derecha. */
  let tiron: 1 | -1 = 1;
  let meta: 0 | 1 | null = null;
  return {
    giro: () => giro,
    curva: () => curva,
    velocidad: () => velocidad,
    enLaMano: () => meta === null,
    coger(lado: 0 | 1) {
      giro = lado;
      mano = lado;
      velocidad = 0;
      curva = 0;
      tiron = lado === 0 ? 1 : -1;
      meta = null;
    },
    llevar(a: number) {
      mano = entre0y1(a);
    },
    soltar(a: 0 | 1) {
      meta = a;
    },
    /** Avanza y dice si ya ha caído. */
    mover(dt: number): boolean {
      enPasos(dt, (paso) => {
        let comba = tiron * 0.9;
        if (meta === null) velocidad += ((mano - giro) * 420 - velocidad * 34) * paso;
        else {
          const sentido = meta === 1 ? 1 : -1;
          if (meta === 1 ? giro < DE_PIE : giro > 1 - DE_PIE) {
            velocidad += (sentido * LEVANTAR - velocidad) * 14 * paso;
            comba = sentido * 0.9;
          } else {
            const falta = Math.abs(meta - giro);
            const colchon = 1 + COLCHON.fuerza * entre0y1(1 - falta / COLCHON.desde);
            const peso = -Math.cos(Math.PI * giro) * PESO;
            velocidad += (peso - velocidad * Math.abs(velocidad) * AIRE * colchon) * paso;
            comba = -sentido * 0.8 * Math.min(1, Math.abs(velocidad) / LEVANTAR);
          }
        }
        curva += (comba - curva) * Math.min(1, 9 * paso);
        giro = entre0y1(giro + velocidad * paso);
      });
      if (meta === null || giro !== meta) return false;
      velocidad = 0;
      return true;
    },
  };
}

export type Vuelo = ReturnType<typeof crearVuelo>;

/**
 * Cuánto ha pasado cada punto de la hoja, de 0 a 1: `u` va del lomo al borde y `v`, de arriba abajo. El
 * borde se comba más que el lomo, y la esquina de abajo, de donde se tira, más que la de arriba.
 */
export const enElAire = (giro: number, curva: number, u: number, v = 0.45) =>
  entre0y1(giro + curva * Math.sin(Math.PI * giro) * (0.34 * (u - 0.3) + 0.16 * u * (v - 0.45)));

/** Por dónde va la hoja para que el punto que se cogió quede bajo el dedo. De -1 a 1 desde el lomo. */
export const giroBajoElDedo = (x: number, cogida: number) =>
  Math.acos(entre(x / Math.max(0.25, cogida), -1, 1)) / Math.PI;

type Punto = [x: number, y: number, z: number];

interface DatosDeTira {
  ancla: Punto;
  /** Hacia dónde sale al colocarla, antes de caer. */
  hacia: Punto;
  nodos: number;
  largo: number;
  gravedad: Punto;
  /** Devuelve el punto a la superficie más cercana si se metió dentro de algo. */
  apoyar: (p: Punto) => boolean;
}

/** Una cinta colgada de un extremo: cada tramo conserva su largo, y se apoya en lo que encuentra. */
export function crearTira({ ancla, hacia, nodos, largo, gravedad, apoyar }: DatosDeTira) {
  const tramo = largo / (nodos - 1);
  const puntos = Array.from(
    { length: nodos },
    (_, i): Punto => [
      ancla[0] + hacia[0] * tramo * i,
      ancla[1] + hacia[1] * tramo * i,
      ancla[2] + hacia[2] * tramo * i,
    ],
  );
  const antes = puntos.map((p): Punto => [...p]);
  /** Separa dos puntos hasta la distancia dada; el que está sujeto no se mueve. */
  const ajustar = (
    i: number,
    j: number,
    largoDeAhi: number,
    fuerza: number,
    soloSeparar = false,
  ) => {
    const [a, b] = [puntos[i] as Punto, puntos[j] as Punto];
    const d: Punto = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const hay = Math.hypot(...d) || 1e-6;
    if (soloSeparar && hay >= largoDeAhi) return;
    const sobra = ((hay - largoDeAhi) / hay) * fuerza;
    const suya = i === 0 ? 0 : 0.5;
    for (const e of [0, 1, 2] as const) {
      a[e] += d[e] * sobra * suya;
      b[e] -= d[e] * sobra * (1 - suya);
    }
  };
  let movida = 0;
  const paso = (dt: number, viento: number) => {
    movida = 0;
    for (let i = 1; i < nodos; i++) {
      const [p, a] = [puntos[i] as Punto, antes[i] as Punto];
      for (const e of [0, 1, 2] as const) {
        const v = (p[e] - a[e]) * 0.985;
        a[e] = p[e];
        p[e] += v + (gravedad[e] + (e === 0 ? (viento * i) / nodos : 0)) * dt * dt;
      }
    }
    for (let vuelta = 0; vuelta < 7; vuelta++) {
      for (let i = 1; i < nodos; i++) ajustar(i - 1, i, tramo, 1);
      // La seda no se dobla en ángulo.
      for (let i = 2; i < nodos; i++) ajustar(i - 2, i, tramo * 1.75, 0.35, true);
    }
    for (let i = 1; i < nodos; i++) {
      const [p, a] = [puntos[i] as Punto, antes[i] as Punto];
      // Lo que toca algo roza con ello.
      if (apoyar(p)) for (const e of [0, 1, 2] as const) a[e] += (p[e] - a[e]) * 0.55;
      movida = Math.max(movida, Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) / dt);
    }
  };
  const tira = {
    puntos: puntos as readonly Readonly<Punto>[],
    quieta: () => movida < 0.02,
    /** La mano, al pasar cerca, se lleva lo que encuentra. */
    empujar(de: Punto, velocidad: Punto, radio: number) {
      for (let i = 1; i < nodos; i++) {
        const [p, a] = [puntos[i] as Punto, antes[i] as Punto];
        const cerca = 1 - Math.hypot(p[0] - de[0], p[1] - de[1], p[2] - de[2]) / radio;
        if (cerca > 0) for (const e of [0, 1, 2] as const) a[e] -= velocidad[e] * cerca * PASO;
      }
    },
    mover: (dt: number, viento = 0) => enPasos(dt, (p) => paso(p, viento)),
  };
  // Se deja caer antes de que nadie la vea.
  for (let i = 0; i < 240; i++) paso(PASO, 0);
  return tira;
}

export type Tira = ReturnType<typeof crearTira>;

/** Motas en el aire: flotan, suben con el calor y las arrastra lo que pasa a su lado. */
export function crearPolvo(cuantas: number, dado: () => number, caja: { min: Punto; max: Punto }) {
  const lugares = new Float32Array(cuantas * 3);
  const velocidades = new Float32Array(cuantas * 3);
  const fases = Float32Array.from({ length: cuantas }, () => dado() * 6.28);
  const lado = (e: 0 | 1 | 2) => caja.max[e] - caja.min[e];
  for (let i = 0; i < cuantas; i++)
    for (const e of [0, 1, 2] as const) lugares[i * 3 + e] = caja.min[e] + dado() * lado(e);
  return {
    lugares,
    empujar(de: Punto, velocidad: Punto, radio: number) {
      for (let i = 0; i < cuantas; i++) {
        const d = Math.hypot(...([0, 1, 2] as const).map((e) => (lugares[i * 3 + e] ?? 0) - de[e]));
        const cerca = 1 - d / radio;
        if (cerca <= 0) continue;
        for (const e of [0, 1, 2] as const)
          velocidades[i * 3 + e] = (velocidades[i * 3 + e] ?? 0) + velocidad[e] * cerca * 0.4;
      }
    },
    mover(dt: number, reloj: number) {
      const freno = Math.exp(-dt * 1.6);
      for (let i = 0; i < cuantas; i++) {
        const fase = fases[i] ?? 0;
        const deriva: Punto = [
          Math.sin(reloj * 0.31 + fase) * 0.035,
          0.022 + Math.sin(reloj * 0.23 + fase * 2) * 0.02,
          Math.cos(reloj * 0.27 + fase * 3) * 0.03,
        ];
        for (const e of [0, 1, 2] as const) {
          const n = i * 3 + e;
          velocidades[n] = (velocidades[n] ?? 0) * freno;
          const va = (lugares[n] ?? 0) + ((velocidades[n] ?? 0) + deriva[e]) * dt;
          // Lo que sale por un lado entra por el otro: siempre hay las mismas.
          lugares[n] = va > caja.max[e] ? va - lado(e) : va < caja.min[e] ? va + lado(e) : va;
        }
      }
    },
  };
}
