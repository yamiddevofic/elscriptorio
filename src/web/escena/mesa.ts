import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Shape,
  SpotLight,
  Sprite,
  SpriteMaterial,
  type Texture,
  Vector2,
} from 'three';
import { azar } from './azar.ts';
import {
  color,
  luzDeVela,
  luzDeVentana,
  madera,
  mancha,
  PASO_DE_MADERA,
  papel,
  pared,
  pluma,
  textura,
} from './materia.ts';
import { LIBRO } from './mirada.ts';
import { cargarLetras, LECTURA, PAGINAS } from './tinta.ts';

/** Lo que se puede tocar además del libro. */
export type Cosa = 'vela' | 'libros' | 'cuaderno';

const LARGO_MESA = 60;
const ANCHO_MESA = 34;
const PARED = { ancho: 40, alto: 15 };
const MOTAS = 54;

/** Dónde está cada cosa: en una pantalla ancha, a los lados; en el teléfono, delante del libro. */
const LUGARES = {
  ancha: {
    vela: [-2.85, -0.6, 0],
    libros: [3.05, -0.55, -0.24],
    tintero: [2.3, 0.85, 0],
    hojas: [
      [-2.75, 1.25, 0.3],
      [-2.35, 1.55, -0.08],
      [3.25, 1.95, -0.35],
    ],
  },
  alta: {
    vela: [-1.2, 1.95, 0],
    libros: null,
    tintero: [1.12, 1.75, 0],
    hojas: [
      [-0.1, 2.5, 0.16],
      [0.35, 2.75, -0.2],
    ],
  },
} as const;

const AMBIENTE = {
  dia: {
    pared: '#f3ecde',
    cielo: ['#f7f4ef', '#c7ab8b', 1.35],
    general: ['#fff6e8', 0.35],
    foco: ['#ffeecb', 2.3, [-6.4, 7.6, 5.2], 0.44, 0.5],
    madera: '#f0e2cf',
  },
  noche: {
    pared: '#15120e',
    cielo: ['#7d6a56', '#1c130b', 0.62],
    general: ['#ffd9ae', 0.34],
    foco: ['#ffc58a', 3, [-2.4, 3.6, 1.5], 0.95, 1],
    madera: '#8d6b4c',
  },
} as const;

/** Un manuscrito de verdad, y no garabatos: el prólogo de san Juan en latín. */
function manuscrito(semilla: number) {
  const { nodo, pincel } = papel(512, 700, semilla);
  pincel.fillStyle = '#8f2d1d';
  pincel.font = `500 92px ${LECTURA}`;
  const texto = PAGINAS[semilla % PAGINAS.length] ?? PAGINAS[0];
  pincel.fillText(texto.charAt(0), 58, 138);
  pincel.fillStyle = '#4a3826';
  pincel.font = `italic 400 25px ${LECTURA}`;
  const palabras = texto.slice(1).split(' ');
  for (let y = 88, i = 0; y < 636; y += 38) {
    const sangria = y < 150 ? 140 : 58;
    let linea = '';
    while (pincel.measureText(`${linea} ${palabras[i % palabras.length]}`).width < 452 - sangria)
      linea = `${linea} ${palabras[i++ % palabras.length]}`.trim();
    pincel.fillText(linea, sangria, y);
  }
  return textura(nodo);
}

/** Una hoja suelta, con una esquina que no termina de asentarse. */
function formaDeHoja(ancho: number, largo: number) {
  const forma = new PlaneGeometry(ancho, largo, 10, 12);
  forma.rotateX(-Math.PI / 2);
  const p = forma.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [u, v] = [p.getX(i) / ancho + 0.5, p.getZ(i) / largo + 0.5];
    const esquina = Math.max(0, u + v - 1.35);
    p.setY(i, 0.012 + esquina * esquina * 0.5 + Math.sin(u * 5 + v * 3) * 0.006);
  }
  forma.computeVertexNormals();
  return forma;
}

function crearLibros(cuero: string[], canto: MeshStandardMaterial) {
  const grupo = new Group();
  const dado = azar(31);
  let y = 0;
  for (const tono of cuero) {
    const [ancho, grueso, fondo] = [1.18 + dado() * 0.28, 0.2 + dado() * 0.1, 0.86 + dado() * 0.14];
    const piel = new MeshStandardMaterial({ color: color(tono), roughness: 0.58 });
    const libro = new Group();
    const pieza = (w: number, h: number, l: number, m: MeshStandardMaterial, x = 0, alto = 0) => {
      const malla = new Mesh(new BoxGeometry(w, h, l), m);
      malla.position.set(x, alto, 0);
      malla.castShadow = true;
      malla.receiveShadow = true;
      libro.add(malla);
    };
    pieza(ancho, 0.026, fondo, piel, 0, grueso / 2);
    pieza(ancho, 0.026, fondo, piel, 0, -grueso / 2);
    // El lomo mira a quien está sentado a la mesa.
    const lomo = new Mesh(new BoxGeometry(ancho, grueso, 0.03), piel);
    lomo.position.z = fondo / 2;
    lomo.castShadow = true;
    libro.add(lomo);
    for (const x of [-0.36, -0.2, 0.2, 0.36]) {
      const nervio = new Mesh(new BoxGeometry(0.03, grueso * 1.02, 0.05), piel);
      nervio.position.set(x * ancho, 0, fondo / 2 + 0.004);
      libro.add(nervio);
    }
    pieza(ancho * 0.96, grueso - 0.02, fondo * 0.95, canto);
    libro.position.y = y + grueso / 2 + 0.013;
    libro.rotation.y = (dado() - 0.5) * 0.26;
    y += grueso + 0.028;
    grupo.add(libro);
  }
  return grupo;
}

function crearVela() {
  const grupo = new Group();
  const cera = new MeshStandardMaterial({
    color: color('#f3e6c8'),
    roughness: 0.55,
    emissive: color('#ff9a3c'),
    emissiveIntensity: 0,
  });
  const laton = new MeshStandardMaterial({
    color: color('#a8793a'),
    roughness: 0.34,
    metalness: 0.5,
  });
  const plato = new Mesh(
    new LatheGeometry(
      [
        [0, 0],
        [0.4, 0],
        [0.47, 0.05],
        [0.44, 0.07],
        [0.36, 0.03],
        [0.17, 0.035],
        [0.15, 0.17],
        [0.18, 0.2],
      ].map(([x, y]) => new Vector2(x, y)),
      36,
    ),
    laton,
  );
  const cirio = new Mesh(new CylinderGeometry(0.115, 0.13, 0.92, 24), cera);
  cirio.position.y = 0.52;
  const mecha = new Mesh(
    new CylinderGeometry(0.009, 0.009, 0.09, 6),
    new MeshStandardMaterial({ color: color('#2a211a') }),
  );
  mecha.position.y = 1.01;
  for (const malla of [plato, cirio]) {
    malla.castShadow = true;
    malla.receiveShadow = true;
  }
  const llama = new Sprite(
    new SpriteMaterial({ map: mancha('#ffd98a'), blending: AdditiveBlending, depthWrite: false }),
  );
  llama.position.y = 1.15;
  const halo = new Sprite(
    new SpriteMaterial({
      map: mancha('#ff9d45'),
      blending: AdditiveBlending,
      depthWrite: false,
      opacity: 0.34,
    }),
  );
  halo.position.y = 1.14;
  halo.scale.setScalar(2.1);
  grupo.add(plato, cirio, mecha, halo, llama);
  return { grupo, cera, llama, halo };
}

function crearTintero(vuelo: Texture) {
  const grupo = new Group();
  const vidrio = new MeshStandardMaterial({
    color: color('#22303a'),
    roughness: 0.16,
    metalness: 0.15,
  });
  const frasco = new Mesh(
    new LatheGeometry(
      [
        [0, 0],
        [0.25, 0],
        [0.28, 0.05],
        [0.27, 0.22],
        [0.15, 0.31],
        [0.13, 0.36],
        [0.17, 0.4],
        [0.14, 0.41],
        [0.1, 0.36],
      ].map(([x, y]) => new Vector2(x, y)),
      32,
    ),
    vidrio,
  );
  frasco.castShadow = true;
  frasco.receiveShadow = true;
  const ave = crearPluma(vuelo);
  ave.rotation.set(0.15, 0.5, 1.08);
  ave.position.set(0.36, 1.02, -0.18);
  ave.castShadow = true;
  grupo.add(frasco, ave);
  return grupo;
}

function crearPluma(mapa: Texture) {
  const forma = new PlaneGeometry(1.75, 0.44, 16, 2);
  const p = forma.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / 1.75 + 0.5) * 2.6) * 0.12);
  forma.computeVertexNormals();
  return new Mesh(
    forma,
    new MeshStandardMaterial({ map: mapa, alphaTest: 0.35, side: DoubleSide, roughness: 0.9 }),
  );
}

/** El atril: un tablero inclinado con su repisa, sobre dos costados. */
function crearAtril(veta: MeshStandardMaterial) {
  const grupo = new Group();
  const { ancho, largo, alto, inclinacion } = LIBRO;
  const tablero = new Mesh(new BoxGeometry(ancho * 2.16, 0.07, largo * 1.14), veta);
  tablero.position.y = -0.04;
  const repisa = new Mesh(new BoxGeometry(ancho * 2.16, 0.16, 0.09), veta);
  repisa.position.set(0, 0.03, largo * 0.59);
  const inclinado = new Group();
  inclinado.add(tablero, repisa);
  inclinado.position.y = alto;
  inclinado.rotation.x = inclinacion;
  grupo.add(inclinado);
  const medio = (largo * 1.1 * Math.cos(inclinacion)) / 2;
  const sube = Math.tan(inclinacion) * medio;
  const costado = new Shape();
  costado.moveTo(-medio, 0);
  costado.lineTo(medio, 0);
  costado.lineTo(medio, alto + sube - 0.06);
  costado.lineTo(-medio, Math.max(0.02, alto - sube - 0.06));
  for (const lado of [-1, 1]) {
    const pieza = new Mesh(
      new ExtrudeGeometry(costado, { depth: 0.08, bevelEnabled: false }),
      veta,
    );
    pieza.rotation.y = Math.PI / 2;
    pieza.position.x = lado * ancho * 0.86;
    grupo.add(pieza);
  }
  grupo.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return grupo;
}

/** El lugar: la mesa larga, la pared, la luz y lo que hay alrededor del libro. */
export async function crearMesa(detalle: number) {
  const grupo = new Group();
  const [veta] = await Promise.all([madera(detalle), cargarLetras()]);
  veta.repeat.set(ANCHO_MESA / PASO_DE_MADERA.ancho, LARGO_MESA / PASO_DE_MADERA.largo);
  // Llena casi toda la pantalla: la luz más barata es la que deja mover el resto con soltura.
  const tabla = new MeshLambertMaterial({ map: veta });
  const mesa = new Mesh(new PlaneGeometry(ANCHO_MESA, LARGO_MESA), tabla);
  mesa.rotation.x = -Math.PI / 2;
  mesa.receiveShadow = true;

  const vetaChica = veta.clone();
  vetaChica.repeat.set(0.4, 0.3);
  const nogal = new MeshStandardMaterial({
    map: vetaChica,
    color: color('#9a6a48'),
    roughness: 0.55,
  });
  const atril = crearAtril(nogal);

  const lisa = new MeshBasicMaterial();
  const muro = new Mesh(new PlaneGeometry(PARED.ancho, PARED.alto), lisa);
  muro.position.y = PARED.alto / 2;

  const canto = new MeshStandardMaterial({ color: color('#e2d2ae'), roughness: 0.95 });
  const libros = crearLibros(['#3b2a1e', '#5d2a22', '#26392f', '#6d4a20'], canto);
  const vela = crearVela();
  const vuelo = pluma();
  const tintero = crearTintero(vuelo);
  const escritos = [manuscrito(4), manuscrito(5)];
  const formaSuelta = formaDeHoja(1.32, 1.8);
  const hojas = [0, 1, 2].map((i) => {
    const hoja = new Mesh(
      formaSuelta,
      new MeshStandardMaterial({ map: escritos[i % 2] ?? null, roughness: 0.95, side: DoubleSide }),
    );
    hoja.receiveShadow = true;
    hoja.castShadow = true;
    return hoja;
  });

  const cielo = new HemisphereLight();
  const general = new DirectionalLight();
  general.position.set(-5, 7, 3.4);
  const foco = new SpotLight();
  foco.decay = 0;
  foco.penumbra = 0.5;
  foco.castShadow = true;
  foco.shadow.mapSize.set(1024, 1024);
  foco.shadow.camera.near = 1;
  foco.shadow.camera.far = 22;
  foco.shadow.bias = -0.0008;
  foco.shadow.normalBias = 0.02;
  foco.shadow.radius = 5;
  const luces = { dia: luzDeVentana(), noche: luzDeVela() };

  const dado = azar(41);
  const lugares = new Float32Array(MOTAS * 3);
  const semillas = Array.from({ length: MOTAS }, () => [dado(), dado(), dado()] as const);
  const polvo = new BufferGeometry();
  polvo.setAttribute('position', new BufferAttribute(lugares, 3));
  const mota = new PointsMaterial({
    map: mancha('#fff3d6'),
    size: 0.05,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const motas = new Points(polvo, mota);
  motas.frustumCulled = false;

  grupo.add(
    mesa,
    atril,
    muro,
    libros,
    vela.grupo,
    tintero,
    ...hojas,
    cielo,
    general,
    foco,
    foco.target,
    motas,
  );

  /** Lo que se deja sobre la mesa a lo largo de la página, y sus sombras. */
  const reparto = new Group();
  grupo.add(reparto);
  const sombra = new MeshBasicMaterial({
    map: mancha('#1a0f05'),
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const formaDeSombra = new PlaneGeometry(1, 1);
  formaDeSombra.rotateX(-Math.PI / 2);

  let noche = false;
  const cosas: Record<Cosa, Object3D> = { vela: vela.grupo, libros, cuaderno: tintero };

  return {
    grupo,
    foco,
    cosas,
    mota,
    esDeNoche: () => noche,
    ambientar(deNoche: boolean) {
      noche = deNoche;
      const a = AMBIENTE[noche ? 'noche' : 'dia'];
      cielo.color.copy(color(a.cielo[0]));
      cielo.groundColor.copy(color(a.cielo[1]));
      cielo.intensity = a.cielo[2];
      general.color.copy(color(a.general[0]));
      general.intensity = a.general[1];
      foco.color.copy(color(a.foco[0]));
      foco.intensity = a.foco[1];
      foco.position.set(a.foco[2][0], a.foco[2][1], a.foco[2][2]);
      foco.angle = a.foco[3];
      foco.penumbra = a.foco[4];
      foco.target.position.set(noche ? 0.4 : 0.5, 0.2, noche ? 0.3 : 0.5);
      foco.map = luces[noche ? 'noche' : 'dia'];
      tabla.color.copy(color(a.madera));
      sombra.opacity = noche ? 0.7 : 0.42;
      lisa.map?.dispose();
      const enPared = (vela.grupo.position.x / PARED.ancho + 0.5) * 1024;
      lisa.map = pared(a.pared, noche, enPared);
      lisa.needsUpdate = true;
      vela.llama.visible = noche;
      vela.halo.visible = noche;
      vela.cera.emissiveIntensity = noche ? 0.16 : 0;
      mota.opacity = noche ? 0.5 : 0.75;
    },
    /** Dispone las cosas según la forma de la pantalla y dónde acaba la mesa. */
    disponer(estrecha: boolean, fondo: number) {
      const l = LUGARES[estrecha ? 'alta' : 'ancha'];
      mesa.position.z = fondo + LARGO_MESA / 2;
      muro.position.z = fondo;
      vela.grupo.position.set(l.vela[0], 0, Math.max(fondo + 0.6, l.vela[1]));
      libros.visible = !!l.libros;
      if (l.libros) {
        libros.position.set(l.libros[0], 0, Math.max(fondo + 0.7, l.libros[1]));
        libros.rotation.y = l.libros[2];
      }
      tintero.position.set(l.tintero[0], 0, l.tintero[1]);
      hojas.forEach((hoja, i) => {
        const lugar = l.hojas[i];
        hoja.visible = !!lugar;
        if (!lugar) return;
        hoja.position.set(lugar[0], i * 0.012, lugar[1]);
        hoja.rotation.y = lugar[2];
      });
    },
    /** Deja una hoja debajo de cada pliego de la página, y una pluma donde haya sitio. */
    repartir(
      debajo: { x: number; z: number; ancho: number; largo: number }[],
      plumas: { x: number; z: number; giro: number }[],
    ) {
      reparto.clear();
      debajo.forEach(({ x, z, ancho, largo }, i) => {
        const hoja = new Mesh(formaSuelta, hojas[i % 2]?.material);
        const giro = (i % 2 ? -1 : 1) * (0.035 + (i % 3) * 0.012);
        hoja.scale.set((ancho * 1.012) / 1.32, 1, (largo * 1.012) / 1.8);
        hoja.position.set(x, 0, z);
        hoja.rotation.y = giro;
        const suya = new Mesh(formaDeSombra, sombra);
        suya.scale.set(ancho * 1.24, 1, largo * 1.2);
        suya.position.set(x + 0.08, 0.004, z + 0.05);
        suya.rotation.y = giro;
        reparto.add(suya, hoja);
      });
      for (const { x, z, giro } of plumas) {
        const ave = crearPluma(vuelo);
        ave.rotation.set(-Math.PI / 2 + 0.12, 0, giro);
        ave.position.set(x, 0.1, z);
        const suya = new Mesh(formaDeSombra, sombra);
        suya.scale.set(1.9, 1, 0.42);
        suya.position.set(x + 0.09, 0.005, z + 0.07);
        suya.rotation.y = giro;
        reparto.add(suya, ave);
      }
    },
    /** El polvo en la luz y el temblor de la llama. */
    respirar(reloj: number, energia: number) {
      semillas.forEach(([a, b, c], i) => {
        const sube = (reloj * (0.02 + c * 0.03) + b) % 1;
        lugares[i * 3] = -3.4 + a * 7 + Math.sin(reloj * 0.3 + b * 9) * 0.2;
        lugares[i * 3 + 1] = 0.3 + sube * 3;
        lugares[i * 3 + 2] = -0.8 + c * 3 + Math.cos(reloj * 0.24 + a * 9) * 0.2;
      });
      polvo.getAttribute('position').needsUpdate = true;
      mota.size = 0.045 + energia * 0.035;
      if (!noche) return;
      const tiembla = Math.sin(reloj * 9.1) * 0.03 + Math.sin(reloj * 23.7) * 0.02;
      vela.llama.scale.set(0.2 + tiembla * 0.4, 0.46 + tiembla + energia * 0.05, 1);
      foco.intensity = AMBIENTE.noche.foco[1] * (1 + tiembla * 0.7);
    },
    cerrar() {
      for (const t of [luces.dia, luces.noche, ...escritos, vuelo, veta, vetaChica]) t.dispose();
    },
  };
}

export type Mesa = Awaited<ReturnType<typeof crearMesa>>;
