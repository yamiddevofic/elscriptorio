import {
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type Object3D,
  PlaneGeometry,
  SpotLight,
  type Texture,
} from 'three';
import { azar } from './azar.ts';
import { crearPolvo } from './fisica.ts';
import {
  cantos,
  color,
  luzDeVela,
  luzDeVentana,
  madera,
  mancha,
  PASO_DE_MADERA,
  pluma,
} from './materia.ts';
import { LIBRO } from './mirada.ts';
import {
  crearAtril,
  crearCinta,
  crearHojaSuelta,
  crearLibros,
  crearNavaja,
  crearNube,
  crearPluma,
  crearTintero,
  crearVela,
  formaDeHoja,
  HOJA_SUELTA,
  manuscrito,
  PLUMA,
} from './objetos.ts';
import { crearMuro, type Luz, MURO } from './piedra.ts';
import { cargarLetras } from './tinta.ts';

/** Lo que se puede tocar además del libro. */
export type Cosa = 'vela' | 'libros' | 'cuaderno';

const LARGO_MESA = 60;
const ANCHO_MESA = 34;
const MOTAS = 70;
const AIRE_DE_LA_SALA = { min: [-3.8, 0.1, -1.4], max: [3.8, 3.4, 2.6] } as const;

/** Dónde está cada cosa: en una pantalla ancha, a los lados; en el teléfono, delante del libro. */
const LUGARES = {
  ancha: {
    vela: [-2.7, -0.75],
    libros: [3.15, -0.6, -0.24],
    tintero: [2.45, 0.95, 0],
    luz: { sube: 0.85, fuerza: 1, hacia: [1.5, 1.05] },
    navaja: [-2.05, 1.72, 0.5],
    hojas: [
      [-2.85, 1.1, 0.3],
      [-2.5, 1.5, -0.08],
      [3.35, 2, -0.35],
    ],
  },
  alta: {
    vela: [-1.25, 1.95],
    libros: null,
    // La pluma, hacia fuera: hacia dentro taparía el índice.
    tintero: [1.05, 1.85, 2.7],
    // El candelero es bajo y está delante del libro: la luz sube para alcanzar las dos páginas.
    luz: { sube: 2.3, fuerza: 1.75, hacia: [1.1, -1.1] },
    navaja: null,
    hojas: [
      [-0.1, 2.5, 0.16],
      [0.35, 2.75, -0.2],
    ],
  },
} as const;

const AMBIENTE = {
  dia: {
    cielo: ['#f7f4ef', '#bfa07c', 1.3],
    general: ['#fff6e8', 0.4, [-5, 7, 3.4]],
    foco: ['#ffeecb', 2.3, 0.44, 0.5],
    madera: '#f4e8d8',
    sombra: 0.42,
  },
  noche: {
    // Poca luna por la ventana, para que lo oscuro sea azul y no negro.
    cielo: ['#6a6872', '#24180e', 0.56],
    general: ['#b9bfd6', 0.18, [-5, 7, 3.4]],
    foco: ['#ffc389', 9.5, 1.12, 0.75],
    madera: '#c2a07e',
    sombra: 0.7,
  },
} as const;

type Punto = [number, number, number];

/** El lugar: la mesa larga, el muro, la luz y lo que hay alrededor del libro. */
export async function crearMesa(detalle: number, alCambiar: () => void) {
  const grupo = new Group();
  const [veta] = await Promise.all([madera(detalle), cargarLetras()]);
  const piedra = await crearMuro(detalle);
  veta.repeat.set(ANCHO_MESA / PASO_DE_MADERA.ancho, LARGO_MESA / PASO_DE_MADERA.largo);
  // Llena casi toda la pantalla: la luz más barata es la que deja mover el resto con soltura.
  const tabla = new MeshLambertMaterial({ map: veta });
  const mesa = new Mesh(new PlaneGeometry(ANCHO_MESA, LARGO_MESA), tabla);
  mesa.rotation.x = -Math.PI / 2;
  mesa.receiveShadow = true;

  const vetaChica = veta.clone();
  vetaChica.repeat.set(0.4, 0.3);
  const atril = crearAtril(new MeshLambertMaterial({ map: vetaChica, color: color('#a87c58') }));

  const lisa = new MeshBasicMaterial();
  const muro = new Mesh(new PlaneGeometry(MURO.ancho * 3, MURO.alto), lisa);
  const muros = new Map<string, Texture>();

  const canto = cantos();
  const libros = crearLibros(canto);
  const vela = crearVela();
  const vuelo = pluma();
  const tintero = crearTintero(vuelo);
  const navaja = crearNavaja();
  const cintas = [crearCinta('#a3241b', 0.06, 1.55), crearCinta('#b3873a', -0.06, 1.25)];
  const escritos = [manuscrito(4), manuscrito(5)] as const;
  const hojas = [0, 1, 2].map((i) => crearHojaSuelta(i % 2 ? escritos[1] : escritos[0]));
  const cielo = new HemisphereLight();
  const general = new DirectionalLight();
  const foco = new SpotLight();
  foco.castShadow = true;
  foco.shadow.mapSize.set(1024, 1024);
  foco.shadow.camera.near = 0.4;
  foco.shadow.camera.far = 22;
  foco.shadow.bias = -0.0008;
  foco.shadow.radius = 5;
  const luces = { dia: luzDeVentana(), noche: luzDeVela() };

  const polvo = crearPolvo(MOTAS, azar(41), {
    min: [...AIRE_DE_LA_SALA.min],
    max: [...AIRE_DE_LA_SALA.max],
  });
  const motas = crearNube(polvo.lugares, '#fff0cf', 0.05, true);

  /** Donde algo se apoya no llega la luz: sin esa sombra parece que flota. */
  const sombra = new MeshBasicMaterial({
    map: mancha('#1a0f05'),
    transparent: true,
    depthWrite: false,
  });
  const formaDeSombra = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const apoyada = (ancho: number, largo: number, x = 0, z = 0, alto = 0.004) => {
    const suya = new Mesh(formaDeSombra, sombra);
    suya.scale.set(ancho, 1, largo);
    suya.position.set(x, alto, z);
    return suya;
  };
  vela.grupo.add(apoyada(1.25, 1.25));
  tintero.grupo.add(apoyada(0.95, 0.95));
  navaja.add(apoyada(1.5, 0.34));
  libros.grupo.add(apoyada(2.1, 1.75));
  atril.add(apoyada(LIBRO.ancho * 3, LIBRO.largo * 1.5, 0, 0.1));

  grupo.add(
    mesa,
    atril,
    muro,
    libros.grupo,
    vela.grupo,
    tintero.grupo,
    navaja,
    ...cintas.map((c) => c.malla),
    ...hojas.map((h) => h.malla),
    cielo,
    general,
    foco,
    foco.target,
    motas.puntos,
  );

  /** Lo que se deja sobre la mesa a lo largo de la página, y sus sombras. */
  const reparto = new Group();
  grupo.add(reparto);
  const { forma: formaSuelta } = formaDeHoja();
  const aves: Mesh[] = [];

  let noche = false;
  let estrena = true;
  let fondo = 0;
  let cerrada = false;
  let turno = 0;
  let lugares: (typeof LUGARES)[keyof typeof LUGARES] = LUGARES.ancha;
  const cosas: Record<Cosa, Object3D> = {
    vela: vela.grupo,
    libros: libros.grupo,
    cuaderno: tintero.grupo,
  };

  /** De noche la luz sale de la llama, un poco por encima para que las sombras no sean infinitas. */
  const alumbrarDesdeLaLlama = (crece: number, reloj: number) => {
    const { x, y, z } = vela.llama();
    foco.position.set(
      x + Math.sin(reloj * 7.3) * 0.018,
      y + lugares.luz.sube + Math.sin(reloj * 11.9) * 0.022,
      z + 0.12 + Math.cos(reloj * 9.1) * 0.018,
    );
    foco.target.position.set(x + lugares.luz.hacia[0], 0, z + lugares.luz.hacia[1]);
    foco.intensity = AMBIENTE.noche.foco[1] * lugares.luz.fuerza * crece;
  };

  const enElHaz = (i: number) => {
    const [x, y, z] = [0, 1, 2].map((e) => polvo.lugares[i * 3 + e] ?? 0) as Punto;
    if (noche) {
      const l = vela.llama();
      const d = Math.hypot(x - l.x, y - l.y, z - l.z);
      return 0.6 / (1 + d * d * 0.55);
    }
    // El sol entra al sesgo por la ventana: fuera de ese camino el polvo no se ve.
    const t = y / 7.6;
    const [cx, cz] = [0.5 - 6.9 * t, 0.5 + 4.7 * t];
    const d = Math.hypot((x - cx) * 0.7, z - cz);
    return 0.9 * Math.max(0, 1 - (d / 1.5) ** 2);
  };

  /** El muro se ilumina una vez para el día y otra por cada lugar donde quede la vela. */
  const luzDelMuro = (deNoche: boolean): Luz | null => {
    if (!deNoche) return null;
    const l = vela.llama();
    const [x, y, lejos] = [l.x, l.y, l.z - fondo].map((n) => Math.round(n * 4) / 4) as Punto;
    return { x, y, lejos };
  };
  const claveDeMuro = (deNoche: boolean) => JSON.stringify(luzDelMuro(deNoche));
  const vestirMuro = (mapa: Texture) => {
    if (lisa.map === mapa) return;
    lisa.needsUpdate = !lisa.map;
    lisa.map = mapa;
    alCambiar();
  };
  let pedido: Promise<void> = Promise.resolve();
  const pedirMuro = (deNoche: boolean) => {
    const clave = claveDeMuro(deNoche);
    pedido = pedido.then(async () => {
      // Mientras esperaba su turno pudo cambiar el tamaño de la ventana, y con él el lugar de la vela.
      if (cerrada || clave !== claveDeMuro(deNoche)) return;
      const mapa = muros.get(clave) ?? (await piedra.alumbrar(luzDelMuro(deNoche)));
      muros.set(clave, mapa);
      if (clave === claveDeMuro(noche)) vestirMuro(mapa);
      for (const [vieja, suyo] of muros)
        if (suyo !== lisa.map && ![claveDeMuro(true), claveDeMuro(false)].includes(vieja)) {
          suyo.dispose();
          muros.delete(vieja);
        }
    });
    return pedido;
  };

  const respirar = (paso: number, reloj: number, energia: number): boolean => {
    const crece = vela.mover(paso, reloj);
    if (noche) alumbrarDesdeLaLlama(crece, reloj);
    polvo.mover(paso * (1 + energia), reloj);
    motas.aclarar(enElHaz);
    // Con la llama tiemblan las sombras. De tres en tres cuadros se nota igual y cuesta mucho menos.
    turno = (turno + 1) % 3;
    let movido = noche && turno === 0;
    for (const algo of [libros, tintero, ...cintas, ...hojas]) movido = algo.mover(paso) || movido;
    return movido;
  };

  return {
    grupo,
    cosas,
    ambientar(deNoche: boolean) {
      const cambia = estrena || noche !== deNoche;
      noche = deNoche;
      const a = AMBIENTE[noche ? 'noche' : 'dia'];
      cielo.color.copy(color(a.cielo[0]));
      cielo.groundColor.copy(color(a.cielo[1]));
      cielo.intensity = a.cielo[2];
      general.color.copy(color(a.general[0]));
      general.intensity = a.general[1];
      general.position.set(...a.general[2]);
      foco.color.copy(color(a.foco[0]));
      foco.intensity = a.foco[1];
      foco.angle = a.foco[2];
      foco.penumbra = a.foco[3];
      foco.decay = noche ? 1.15 : 0;
      // La llama está cerca y roza las hojas: sin este margen se darían sombra a sí mismas.
      foco.shadow.normalBias = noche ? 0.045 : 0.02;
      foco.map = luces[noche ? 'noche' : 'dia'];
      if (noche) alumbrarDesdeLaLlama(vela.mover(0, 6), 6);
      else {
        foco.position.set(-6.4, 7.6, 5.2);
        foco.target.position.set(0.5, 0.2, 0.5);
      }
      tabla.color.copy(color(a.madera));
      sombra.opacity = a.sombra;
      const mapa = muros.get(claveDeMuro(noche));
      if (mapa) vestirMuro(mapa);
      else pedirMuro(noche);
      if (cambia) vela.prender(noche);
      estrena = false;
    },
    /** Dispone las cosas según la forma de la pantalla y dónde acaba la mesa. */
    disponer(estrecha: boolean, nuevoFondo: number) {
      fondo = nuevoFondo;
      lugares = LUGARES[estrecha ? 'alta' : 'ancha'];
      const l = lugares;
      mesa.position.z = fondo + LARGO_MESA / 2;
      muro.position.set(0, MURO.alto / 2, fondo);
      vela.grupo.position.set(l.vela[0], 0, Math.max(fondo + 0.6, l.vela[1]));
      vela.disponer(!estrecha);
      libros.grupo.visible = !!l.libros;
      if (l.libros) {
        libros.grupo.position.set(l.libros[0], 0, Math.max(fondo + 0.7, l.libros[1]));
        libros.grupo.rotation.y = l.libros[2];
      }
      tintero.grupo.position.set(l.tintero[0], 0, l.tintero[1]);
      tintero.grupo.rotation.y = l.tintero[2];
      tintero.grupo.scale.setScalar(estrecha ? 0.75 : 1);
      navaja.visible = !!l.navaja;
      if (l.navaja) {
        navaja.position.set(l.navaja[0], 0.03, l.navaja[1]);
        navaja.rotation.y = l.navaja[2];
      }
      hojas.forEach(({ malla }, i) => {
        const lugar = l.hojas[i];
        malla.visible = !!lugar;
        if (!lugar) return;
        malla.position.set(lugar[0], i * 0.012, lugar[1]);
        malla.rotation.y = lugar[2];
      });
    },
    /** Deja una hoja debajo de cada pliego de la página, y una pluma donde haya sitio. */
    repartir(
      debajo: { x: number; z: number; ancho: number; largo: number }[],
      plumas: { x: number; z: number; giro: number }[],
    ) {
      reparto.clear();
      debajo.forEach(({ x, z, ancho, largo }, i) => {
        const hoja = new Mesh(formaSuelta, hojas[i % 2]?.malla.material);
        const giro = (i % 2 ? -1 : 1) * (0.035 + (i % 3) * 0.012);
        hoja.scale.set((ancho * 1.012) / HOJA_SUELTA.ancho, 1, (largo * 1.012) / HOJA_SUELTA.largo);
        hoja.position.set(x, 0, z);
        hoja.rotation.y = giro;
        const suya = apoyada(ancho * 1.24, largo * 1.2, x + 0.08, z + 0.05);
        suya.rotation.y = giro;
        reparto.add(suya, hoja);
      });
      for (const [i, { x, z, giro }] of plumas.entries()) {
        aves[i] ??= crearPluma(vuelo);
        const ave = aves[i];
        ave.rotation.set(-Math.PI / 2 + 0.12, 0, giro);
        ave.position.set(
          x + (Math.cos(giro) * PLUMA.largo) / 2,
          0.06,
          z - (Math.sin(giro) * PLUMA.largo) / 2,
        );
        const suya = apoyada(1.9, 0.42, x + 0.09, z + 0.07, 0.005);
        suya.rotation.y = giro;
        reparto.add(suya, ave);
      }
    },
    senalar(cosa: Cosa | null) {
      vela.senalar(cosa === 'vela');
      libros.senalar(cosa === 'libros');
      tintero.senalar(cosa === 'cuaderno');
    },
    /** Algo pasa por ahí a esa velocidad y mueve el aire. */
    soplar(de: Punto, velocidad: Punto) {
      const fuerza = Math.hypot(...velocidad);
      if (fuerza < 0.3) return;
      const cerca = (o: Object3D, alto: number, radio: number) =>
        Math.max(
          0,
          1 - Math.hypot(o.position.x - de[0], alto - de[1], o.position.z - de[2]) / radio,
        );
      polvo.empujar(de, velocidad, 1.5);
      const enLaLlama = cerca(vela.grupo, vela.llama().y, 2.9);
      if (enLaLlama) vela.soplar(velocidad[0] * enLaLlama * 0.06, fuerza * enLaLlama);
      const enLaPluma = cerca(tintero.grupo, 0.7, 1.7);
      if (enLaPluma) tintero.soplar(velocidad[0] * enLaPluma * 0.07);
      for (const hoja of hojas) {
        const suya = cerca(hoja.malla, 0, 2);
        if (suya) hoja.soplar(fuerza * suya * 0.035);
      }
      for (const cinta of cintas) {
        cinta.soplar(de, velocidad, 1.1);
        if (Math.hypot(de[0], de[1] - 0.2, de[2] - 1.4) < 1.6) cinta.despertar();
      }
    },
    /** Lo que se mueve solo o por el aire. Dice si hay que rehacer las sombras. */
    respirar,
    /** Lejos del libro la mesa no recibe ninguna sombra: buscarla en cada punto sería perder el tiempo. */
    alejar(si: boolean) {
      mesa.receiveShadow = !si;
    },
    /** Termina cuando el muro que toca ahora ya se ve. */
    lista: () => pedido,
    /** Prepara el muro de la otra luz, para que encender o apagar la vela sea inmediato. */
    adelantar: () => pedirMuro(!noche),
    /** Todo en su sitio, como si llevara horas así. */
    asentar() {
      for (let i = 0; i < 60; i++) respirar(0.1, 6, 0);
    },
    cerrar() {
      cerrada = true;
      libros.cerrar();
      for (const t of [
        luces.dia,
        luces.noche,
        ...escritos,
        ...muros.values(),
        canto,
        vuelo,
        veta,
        vetaChica,
      ])
        t.dispose();
    },
  };
}

export type Mesa = Awaited<ReturnType<typeof crearMesa>>;
