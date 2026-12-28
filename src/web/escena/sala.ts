import {
  AdditiveBlending,
  BoxGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Sprite,
  SpriteMaterial,
  type Texture,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { azar } from './azar.ts';
import { crearResorte } from './fisica.ts';
import { type Lumbre, luzEn, type Pieza, unir } from './horno.ts';
import { crearLetrero, LETRERO } from './letrero.ts';
import { color, llama as dibujoDeLlama, lienzo, mancha, textura } from './materia.ts';
import { enredadera, hojaDeHiedra, mata } from './plantas.ts';

/** Un cuerpo de estantería. Se repiten hacia fuera, a los dos lados del muro liso. */
export const CUERPO = { ancho: 2.25, fondo: 0.56, alto: 4.02 };
const CUERPOS = 3;
const BALDAS = [0, 0.82, 1.6, 2.38, 3.16, 3.94];
const GRUESO = 0.07;
/** Cuánto sale la antorcha del muro, y dónde arde contando desde su aro. */
const SALE = 0.46;
const FUEGO = { y: 0.34, z: SALE + 0.1 };

const CUEROS = [
  '#6b4a2f',
  '#7c3428',
  '#38533f',
  '#8a5f2c',
  '#3d4560',
  '#54301f',
  '#8f7a55',
  '#4a2a22',
  '#5d2430',
  '#74603f',
];

/** Los lomos, ya con su sombra: redondos, con nervios y a veces un tejuelo dorado. */
function lomo(clase: number): Texture {
  const { nodo, pincel } = lienzo(128, 256);
  pincel.fillStyle = '#d8d8d8';
  pincel.fillRect(0, 0, 128, 256);
  // El lomo ocupa la izquierda; a la derecha van las tapas y, más allá, el corte de las hojas.
  const curva = pincel.createLinearGradient(0, 0, 88, 0);
  curva.addColorStop(0, '#4a4a4a');
  curva.addColorStop(0.4, '#ffffff');
  curva.addColorStop(0.62, '#dedede');
  curva.addColorStop(1, '#383838');
  pincel.fillStyle = curva;
  pincel.fillRect(0, 0, 88, 256);
  const nervios = [
    [38, 84, 130, 176, 220],
    [52, 204],
    [30, 66, 190, 226],
  ][clase] ?? [128];
  for (const y of nervios) {
    pincel.fillStyle = 'rgb(255 255 255 / 34%)';
    pincel.fillRect(0, y - 4, 88, 4);
    pincel.fillStyle = 'rgb(0 0 0 / 48%)';
    pincel.fillRect(0, y + 1, 88, 5);
  }
  if (clase !== 1) {
    pincel.fillStyle = 'rgb(255 246 206 / 92%)';
    for (const y of clase === 0 ? [94, 120] : [80, 178]) pincel.fillRect(14, y, 60, 3);
    for (let i = 0; i < 3; i++) pincel.fillRect(24 + i * 3, 101 + i * 6, 40 - i * 6, 2.4);
  }
  pincel.fillStyle = '#ffffff';
  pincel.fillRect(112, 0, 16, 256);
  pincel.fillStyle = 'rgb(0 0 0 / 30%)';
  for (let x = 113; x < 128; x += 3) pincel.fillRect(x, 0, 1, 256);
  // Debajo de la balda de arriba no llega la luz.
  const sombra = pincel.createLinearGradient(0, 0, 0, 256);
  sombra.addColorStop(0, 'rgb(0 0 0 / 52%)');
  sombra.addColorStop(0.22, 'rgb(0 0 0 / 0%)');
  sombra.addColorStop(0.9, 'rgb(0 0 0 / 0%)');
  sombra.addColorStop(1, 'rgb(0 0 0 / 38%)');
  pincel.fillStyle = sombra;
  pincel.fillRect(0, 0, 128, 256);
  return textura(nodo);
}

/** Un tomo de medidas 1 × 1 × 1, con el lomo hacia delante y apoyado en el suelo. */
function formaDeTomo() {
  const curvo = new CylinderGeometry(0.5, 0.5, 1, 7, 1, true, -Math.PI / 2, Math.PI)
    .scale(1, 1, 0.26)
    .translate(0, 0.5, 0.42);
  const uvCurvo = curvo.getAttribute('uv');
  for (let i = 0; i < uvCurvo.count; i++) uvCurvo.setX(i, uvCurvo.getX(i) * 0.68);
  const caja = new BoxGeometry(1, 1, 0.92).translate(0, 0.5, -0.04);
  const uv = caja.getAttribute('uv');
  const n = caja.getAttribute('normal');
  for (let i = 0; i < uv.count; i++) {
    const arriba = Math.abs(n.getY(i)) > 0.5;
    if (arriba) uv.setXY(i, 0.88 + uv.getX(i) * 0.1, 0.5);
    else uv.setX(i, 0.72 + uv.getX(i) * 0.12);
  }
  return mergeGeometries([curvo.toNonIndexed(), caja.toNonIndexed()]);
}

interface Tomo {
  clase: number;
  tono: string;
  lado: 1 | -1;
  /** Desde el primer estante hacia fuera. */
  x: number;
  y: number;
  medidas: [number, number, number];
  gira: number;
}

/** Llena las baldas de derecha a izquierda, con huecos, tomos recostados y algún montón. */
function colocarTomos(): Tomo[] {
  const dado = azar(1249);
  const tomos: Tomo[] = [];
  const uno = (lado: 1 | -1, x: number, y: number, m: Tomo['medidas'], gira = 0) =>
    tomos.push({
      clase: Math.floor(dado() * 3),
      tono: CUEROS[Math.floor(dado() * CUEROS.length)] ?? '#6b4a2f',
      lado,
      x,
      y,
      medidas: m,
      gira,
    });
  for (const lado of [1, -1] as const)
    for (let c = 0; c < CUERPOS; c++)
      for (let b = 0; b < BALDAS.length - 1; b++) {
        const y = (BALDAS[b] ?? 0) + GRUESO / 2;
        let x = c * CUERPO.ancho + 0.09;
        const fin = (c + 1) * CUERPO.ancho - 0.09;
        // En algún hueco van los rollos y una maceta, que se dibujan aparte.
        const reservado = conObjetos(lado, c, b) ? 0.95 : 0;
        while (x < fin - 0.08 - reservado) {
          const que = dado();
          if (que < 0.06) {
            x += 0.1 + dado() * 0.16;
            continue;
          }
          if (que < 0.12 && x < fin - 0.62 - reservado) {
            // Un montón echado: el lomo queda hacia fuera.
            let sube = 0;
            const cuantos = 2 + Math.floor(dado() * 3);
            for (let i = 0; i < cuantos; i++) {
              const grueso = 0.07 + dado() * 0.05;
              const largo = 0.42 + dado() * 0.1;
              uno(
                lado,
                x + 0.27 + largo / 2,
                y + sube + grueso / 2,
                [grueso, largo, 0.4],
                Math.PI / 2,
              );
              sube += grueso + 0.004;
            }
            x += 0.56;
            continue;
          }
          const grueso = 0.055 + dado() * 0.095;
          const alto = 0.44 + dado() * 0.2;
          const recostado = que > 0.95 ? 0.16 : 0;
          uno(
            lado,
            x + grueso / 2 + recostado * 0.4,
            y,
            [grueso, alto, 0.36 + dado() * 0.1],
            recostado,
          );
          x += grueso + 0.006 + recostado * 0.75;
        }
      }
  return tomos;
}

const conObjetos = (lado: number, cuerpo: number, balda: number) =>
  (lado === 1 && cuerpo === 0 && balda === 2) ||
  (lado === -1 && cuerpo === 0 && balda === 1) ||
  (cuerpo === 1 && balda === 3);

const torno = (perfil: readonly (readonly [number, number])[], gajos = 18) =>
  new LatheGeometry(
    perfil.map(([x, y]) => new Vector2(x, y)),
    gajos,
  );

const maceta = (x: number, y: number, z: number, n = 1): Pieza => [
  torno([
    [0, 0],
    [0.13 * n, 0],
    [0.18 * n, 0.24 * n],
    [0.205 * n, 0.245 * n],
    [0.205 * n, 0.3 * n],
    [0.17 * n, 0.3 * n],
    [0.16 * n, 0.25 * n],
    [0, 0.25 * n],
  ]).translate(x, y, z),
  '#a4552f',
];

/** La madera de un lado: montantes, baldas, trasera y una cornisa moldurada. */
function muebles(): Pieza[] {
  const { ancho, fondo, alto } = CUERPO;
  const largo = ancho * CUERPOS;
  const caja = (a: number, h: number, f: number, x: number, y: number, z: number, corta = 1) =>
    new BoxGeometry(a, h, f, corta, 1, 1).translate(x, y, z);
  const piezas: Pieza[] = [[caja(largo, alto, 0.03, largo / 2, alto / 2, 0.02, 12), '#3a2415']];
  for (let c = 0; c <= CUERPOS; c++)
    piezas.push([
      new BoxGeometry(0.11, alto, fondo + 0.03, 1, 9, 1).translate(c * ancho, alto / 2, fondo / 2),
      '#a87a52',
    ]);
  for (const y of BALDAS) {
    piezas.push([caja(largo, GRUESO, fondo, largo / 2, y, fondo / 2, 18), '#a87a52']);
    piezas.push([
      caja(largo, GRUESO + 0.03, 0.03, largo / 2, y - 0.01, fondo + 0.005, 18),
      '#b98a60',
    ]);
  }
  for (const [sube, sale, h] of [
    [0.06, 0.05, 0.1],
    [0.14, 0.11, 0.07],
    [0.2, 0.15, 0.05],
  ] as const)
    piezas.push([
      caja(largo + sale * 2, h, fondo + sale, largo / 2, alto + sube, (fondo + sale) / 2, 18),
      '#b98a60',
    ]);
  return piezas;
}

/** Una antorcha en su soporte de hierro, con el aro en el origen. */
function hierros(): Pieza[] {
  const [x, y, z] = [0, 0, SALE];
  const hierro = '#4a433d';
  const piezas: Pieza[] = [
    [new BoxGeometry(0.15, 0.42, 0.035).translate(x, y - 0.12, 0.02), hierro],
    [
      new CylinderGeometry(0.018, 0.018, z, 7).rotateX(Math.PI / 2).translate(x, y - 0.2, z / 2),
      hierro,
    ],
    [
      new CylinderGeometry(0.014, 0.014, z * 1.12, 7)
        .rotateX(Math.PI / 2 - 0.45)
        .translate(x, y - 0.06, z / 2),
      hierro,
    ],
    [new TorusGeometry(0.075, 0.014, 6, 16).rotateX(Math.PI / 2).translate(x, y + 0.02, z), hierro],
    [new TorusGeometry(0.06, 0.012, 6, 16).rotateX(Math.PI / 2).translate(x, y - 0.2, z), hierro],
    [new CylinderGeometry(0.055, 0.034, 0.72, 10).translate(x, y - 0.06, z), '#6d4a2c'],
    [new CapsuleGeometry(0.075, 0.09, 4, 10).translate(x, y + 0.3, z), '#2a1c12'],
  ];
  for (const giro of [0, 1.57, 3.14, 4.71])
    piezas.push([
      new BoxGeometry(0.014, 0.24, 0.022)
        .translate(0.085, 0.13, 0)
        .rotateY(giro)
        .translate(x, y, z),
      hierro,
    ]);
  return piezas;
}

const rollos = (x: number, y: number): Pieza[] =>
  (
    [
      [0, 0],
      [0.13, 0],
      [0.26, 0],
      [0.065, 0.11],
      [0.195, 0.11],
      [0.13, 0.22],
    ] as const
  ).flatMap(([dx, dy], i): Pieza[] => [
    [
      new CylinderGeometry(0.06, 0.06, 0.4 + (i % 3) * 0.03, 12)
        .rotateX(Math.PI / 2)
        .translate(x + dx, y + dy + 0.06, 0.28),
      i % 2 ? '#cdb588' : '#dcc79c',
    ],
    [
      new CylinderGeometry(0.034, 0.034, 0.02, 10)
        .rotateX(Math.PI / 2)
        .translate(x + dx, y + dy + 0.06, 0.5 + (i % 3) * 0.015),
      '#6b5030',
    ],
  ]);

/** Dónde poner las cosas del muro, según lo que se vea de él. */
export interface Hueco {
  /** Dónde está el muro. */
  fondo: number;
  /** Dónde empiezan los estantes, contando desde el centro. */
  desde: number;
  /** El centro del letrero y cuánto mide de ancho. */
  letrero: { y: number; ancho: number };
  /** El aro de la antorcha, contando desde el primer estante hacia fuera, y su tamaño. */
  antorcha: { x: number; y: number; z: number; escala: number };
}

/** La biblioteca que hay al fondo: estantes, letrero, antorchas y plantas contra el muro. */
export async function crearSala(veta: Texture) {
  const grupo = new Group();
  const letrero = await crearLetrero(veta);
  const vetaDeMueble = veta.clone();
  vetaDeMueble.repeat.set(0.5, 0.5);
  const barniz = new MeshBasicMaterial({ map: vetaDeMueble, vertexColors: true });
  const liso = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
  const dibujoDeHoja = hojaDeHiedra();
  const verde = new MeshBasicMaterial({
    map: dibujoDeHoja,
    vertexColors: true,
    alphaTest: 0.4,
    side: DoubleSide,
  });

  const { ancho, fondo, alto } = CUERPO;
  const mueble = unir(muebles());
  const hierro = unir(hierros());
  /** Lo que cambia de un lado a otro. El de la izquierda se mira en espejo. */
  const lados = ([1, -1] as const).map((lado) => {
    const suyos: Pieza[] = [];
    const hojas: Pieza[] = enredadera(
      [
        [ancho * 1.1, alto + 0.26, 0.4],
        [ancho * 0.5, alto + 0.2, 0.66],
        [0.1, alto + 0.22, 0.6],
        [-0.12, alto - 0.35, 0.42],
        [-0.06, alto - 0.9, 0.5],
        [-0.14, alto - 1.5 - (lado === 1 ? 0.2 : 0), 0.36],
      ],
      96,
      { semilla: lado === 1 ? 7 : 19, tamano: 0.2, vuelo: 0.13 },
    );
    if (lado === 1) {
      const en: [number, number] = [ancho - 0.5, (BALDAS[2] ?? 0) + GRUESO / 2];
      suyos.push(maceta(en[0], en[1], 0.3, 0.86));
      hojas.push(...mata([en[0], en[1] + 0.22, 0.32], 5, 0.72));
    } else suyos.push(...rollos(ancho - 0.86, (BALDAS[1] ?? 0) + GRUESO / 2));
    suyos.push(...rollos(2 * ancho - 0.86, (BALDAS[3] ?? 0) + GRUESO / 2));
    const duro = unir(suyos);
    const blando = unir(hojas);
    const cuerpo = new Group();
    cuerpo.scale.x = lado;
    cuerpo.add(
      new Mesh(mueble.forma, barniz),
      new Mesh(duro.forma, liso),
      new Mesh(blando.forma, verde),
    );
    const antorcha = new Group();
    antorcha.add(new Mesh(hierro.forma, liso));
    cuerpo.add(antorcha);
    grupo.add(cuerpo);
    return { lado, cuerpo, antorcha, partes: [duro, blando] };
  });

  const tomos = colocarTomos();
  const lomos = [0, 1, 2].map(lomo);
  const forma = formaDeTomo();
  const estanterias = lomos.map((mapa, clase) => {
    const suyos = tomos.filter((t) => t.clase === clase);
    const malla = new InstancedMesh(forma, new MeshBasicMaterial({ map: mapa }), suyos.length);
    malla.frustumCulled = false;
    grupo.add(malla);
    return { malla, suyos };
  });

  // Una maceta sobre la mesa, al pie de la antorcha.
  const barro = unir([maceta(0, 0, 0, 1.35)]);
  const mata1 = unir(mata([0, 0.36, 0], 3, 1.25));
  const planta = new Group();
  planta.add(new Mesh(barro.forma, liso), new Mesh(mata1.forma, verde));
  grupo.add(planta, letrero.grupo);

  const [mapaDeLlama, mapaDeHalo] = [dibujoDeLlama(), mancha('#ff8f35')];
  const fuegos = lados.map(({ lado }) => {
    const luz = new Sprite(
      new SpriteMaterial({ map: mapaDeLlama, blending: AdditiveBlending, depthWrite: false }),
    );
    luz.center.set(0.5, 0.1);
    const halo = new Sprite(
      new SpriteMaterial({
        map: mapaDeHalo,
        blending: AdditiveBlending,
        depthWrite: false,
        opacity: 0.34,
      }),
    );
    grupo.add(halo, luz);
    return { lado, luz, halo };
  });
  const prende = crearResorte(40, 8);
  const aviva = crearResorte(80, 10);

  /** Lo que se puede tocar, en grueso: buscar entre cientos de lomos costaría más que dibujarlos. */
  const invisible = new MeshBasicMaterial({ visible: false });
  const tocables: { estantes: Mesh[]; antorchas: Mesh[] } = { estantes: [], antorchas: [] };
  for (const { cuerpo, antorcha } of lados) {
    const largo = ancho * CUERPOS;
    const mueblePorTocar = new Mesh(
      new BoxGeometry(largo, alto, fondo).translate(largo / 2, alto / 2, fondo / 2),
      invisible,
    );
    const porTocar = new Mesh(new BoxGeometry(0.42, 1.25, 0.4).translate(0, 0.22, SALE), invisible);
    cuerpo.add(mueblePorTocar);
    antorcha.add(porTocar);
    tocables.estantes.push(mueblePorTocar);
    tocables.antorchas.push(porTocar);
  }

  let desde = 0;
  let sitio: Hueco['antorcha'] = { x: 0, y: 2, z: 0, escala: 1 };
  let noche = false;
  /** Con qué luz y en qué sitio se calculó la última vez. */
  let horneado = '';
  const colocar = new Matrix4();
  const [lugar, giro, medida, eje] = [
    new Vector3(),
    new Quaternion(),
    new Vector3(),
    new Vector3(0, 0, 1),
  ];
  const colocarLibros = () => {
    for (const { malla, suyos } of estanterias) {
      suyos.forEach(({ lado, x, y, medidas, gira }, i) => {
        lugar.set(lado * (desde + x), y, fondo * 0.5 + 0.02);
        giro.setFromAxisAngle(eje, lado * gira);
        medida.set(...medidas);
        malla.setMatrixAt(i, colocar.compose(lugar, giro, medida));
      });
      malla.instanceMatrix.needsUpdate = true;
    }
  };
  const tenir = (lumbres: Lumbre[] | null) => {
    for (const { malla, suyos } of estanterias) {
      suyos.forEach(({ x, y, medidas, tono }, i) => {
        const luz = luzEn([x, y + medidas[1] / 2, fondo], [0, 0, 1], lumbres);
        const suyo = color(tono);
        malla.setColorAt(
          i,
          suyo.setRGB(suyo.r * luz[0] * 1.5, suyo.g * luz[1] * 1.5, suyo.b * luz[2] * 1.5),
        );
      });
      if (malla.instanceColor) malla.instanceColor.needsUpdate = true;
    }
  };

  const arde = (): Lumbre => ({
    x: sitio.x,
    y: sitio.y + FUEGO.y * sitio.escala,
    z: sitio.z + FUEGO.z * sitio.escala,
  });
  /** Vuelve a calcular la luz de todo, si cambió la hora o el sitio de las antorchas. */
  const hornear = () => {
    const clave = JSON.stringify([noche, noche && [desde, sitio]]);
    if (clave === horneado) return;
    horneado = clave;
    // Cada lado recibe sobre todo la suya; la otra apenas llega.
    const cerca = noche ? [arde()] : null;
    for (const parte of [mueble, ...lados.flatMap((l) => l.partes)]) parte.hornear(cerca);
    hierro.hornear(noche ? [{ x: 0, ...FUEGO }] : null);
    const encima = noche ? [{ x: sitio.x + 0.52, y: arde().y, z: 0.04 }] : null;
    barro.hornear(encima);
    mata1.hornear(encima);
    letrero.hornear(
      noche
        ? [
            { x: -1.9, y: -0.5, z: 0.9 },
            { x: 1.9, y: -0.5, z: 0.9 },
          ]
        : null,
    );
    tenir(cerca);
  };

  return {
    grupo,
    /** Las mallas que se tocan para ir a la Biblioteca o para cambiar la luz. */
    tocables,
    /** Dónde arde cada antorcha, contando desde el centro del muro. */
    lumbres: (): Lumbre[] =>
      ([-1, 1] as const).map((l) => ({ ...arde(), x: l * (desde + sitio.x) })),
    disponer(hueco: Hueco) {
      grupo.position.z = hueco.fondo;
      const { y, ancho: cuanto } = hueco.letrero;
      letrero.grupo.position.set(0, y, LETRERO.delante);
      letrero.grupo.scale.setScalar(cuanto / LETRERO.ancho);
      const mudado = hueco.desde !== desde;
      desde = hueco.desde;
      sitio = hueco.antorcha;
      const { x, z, y: alta } = arde();
      for (const { lado, cuerpo, antorcha } of lados) {
        cuerpo.position.x = lado * desde;
        antorcha.position.set(sitio.x, sitio.y, sitio.z);
        antorcha.scale.setScalar(sitio.escala);
      }
      planta.position.set(desde - 0.52, 0, 0.42);
      for (const { lado, luz, halo } of fuegos) {
        luz.position.set(lado * (desde + x), alta - 0.1 * sitio.escala, z - 0.08);
        halo.position.set(lado * (desde + x), alta + 0.12 * sitio.escala, z);
      }
      if (mudado) colocarLibros();
      hornear();
    },
    ambientar(deNoche: boolean) {
      noche = deNoche;
      prende.ir(noche ? 1 : 0);
      hornear();
    },
    senalar: (cosa: string | null) => aviva.ir(cosa === 'antorchas' ? 1 : 0),
    soplar: (fuerza: number) => letrero.empujar(fuerza),
    mover(dt: number, reloj: number) {
      letrero.mover(dt);
      planta.rotation.z = Math.sin(reloj * 0.7) * 0.008;
      const n = Math.max(0, prende.mover(dt));
      const anima = aviva.mover(dt);
      fuegos.forEach(({ luz, halo }, i) => {
        const r = reloj + i * 3.7;
        const tiembla =
          Math.sin(r * 9.1) * 0.4 + Math.sin(r * 14.3 + 2) * 0.32 + Math.sin(r * 23.7) * 0.22;
        const crece = n * (1 + tiembla * 0.12 + anima * 0.18);
        luz.visible = n > 0.02;
        halo.visible = luz.visible;
        luz.scale.set(
          0.34 * n * sitio.escala * (1 - tiembla * 0.06),
          Math.max(0.001, 0.72 * crece * sitio.escala),
          1,
        );
        luz.material.rotation = Math.sin(r * 3.3) * 0.06;
        halo.scale.setScalar(Math.max(0.001, 2.7 * crece * sitio.escala));
      });
    },
    cerrar() {
      letrero.cerrar();
      for (const t of [...lomos, dibujoDeHoja, vetaDeMueble, mapaDeLlama, mapaDeHalo]) t.dispose();
      invisible.dispose();
      for (const { malla } of estanterias) malla.dispose();
    },
  };
}

export type Sala = Awaited<ReturnType<typeof crearSala>>;
