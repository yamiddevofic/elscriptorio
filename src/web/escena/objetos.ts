import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Shape,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  type Texture,
  TorusGeometry,
  Vector2,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { azar } from './azar.ts';
import { crearResorte, crearTira, entre0y1 } from './fisica.ts';
import {
  color,
  cuero,
  llama as dibujoDeLlama,
  mancha,
  papel,
  tapaGofrada,
  textura,
} from './materia.ts';
import { LIBRO } from './mirada.ts';
import { capital, hiedra, pauta, TINTAS } from './ornamento.ts';
import { LECTURA, PAGINAS } from './tinta.ts';

type Perfil = readonly (readonly [radio: number, alto: number])[];

const caja = (ancho: number, alto: number, fondo: number, x = 0, y = 0, z = 0) =>
  new BoxGeometry(ancho, alto, fondo).translate(x, y, z);
const torno = (perfil: Perfil, gajos = 32) =>
  new LatheGeometry(
    perfil.map(([x, y]) => new Vector2(x, y)),
    gajos,
  );

/** Junta las piezas de un mismo material: dibujarlas cuesta entonces lo mismo que dibujar una. */
export function fundir(material: Material, piezas: BufferGeometry[]) {
  const junta = mergeGeometries(piezas.map((p) => (p.index ? p.toNonIndexed() : p)));
  for (const p of piezas) p.dispose();
  const malla = new Mesh(junta, material);
  malla.castShadow = true;
  malla.receiveShadow = true;
  return malla;
}

export const laton = () =>
  new MeshStandardMaterial({ color: color('#b58a45'), roughness: 0.36, metalness: 0.45 });

/** Una cantonera de libro: dos hojas de metal en la esquina y su clavo. */
export function cantonera(
  x: number,
  y: number,
  z: number,
  lado: number,
  hacia: readonly [number, number],
) {
  const triangulo = new Shape();
  triangulo.moveTo(0, 0);
  triangulo.lineTo(-hacia[0] * lado, 0);
  triangulo.quadraticCurveTo(-hacia[0] * lado * 0.34, hacia[1] * lado * 0.34, 0, hacia[1] * lado);
  triangulo.closePath();
  return [
    new ExtrudeGeometry(triangulo, { depth: 0.014, bevelEnabled: false })
      .rotateX(-Math.PI / 2)
      .translate(x, y, z),
    new SphereGeometry(lado * 0.13, 10, 6)
      .scale(1, 0.7, 1)
      .translate(x - hacia[0] * lado * 0.28, y + 0.014, z - hacia[1] * lado * 0.28),
  ];
}

/** Libros de tabla y cuero, apilados con el lomo hacia quien escribe. */
export function crearLibros(texturaDeCanto: Texture) {
  const grupo = new Group();
  const dado = azar(31);
  const grano = cuero();
  const gofrado = tapaGofrada();
  const metal = laton();
  const hojas = new MeshLambertMaterial({ map: texturaDeCanto });
  const abre = crearResorte(70, 9);
  const tomos: { libro: Group; y: number; giro: number }[] = [];
  let y = 0;
  const tonos = ['#5b4029', '#7c3428', '#38533f', '#8a5f2c'];
  tonos.forEach((tono, n) => {
    const [ancho, grueso, fondo] = [1.2 + dado() * 0.26, 0.23 + dado() * 0.1, 0.9 + dado() * 0.12];
    const piel = new MeshLambertMaterial({ map: grano, color: color(tono) });
    const libro = new Group();
    const alto = grueso / 2;
    /** El lomo es redondo, y los nervios que lo cruzan sujetan los cuadernillos. */
    const media = (largo: number, x: number, sobra: number) =>
      new CylinderGeometry(1, 1, largo, 12, 1, true, -Math.PI / 2, Math.PI)
        .rotateZ(Math.PI / 2)
        .scale(1, alto + 0.012 + sobra * 0.4, 0.075 + sobra)
        .translate(x, 0, fondo / 2 - 0.004);
    libro.add(
      fundir(piel, [
        caja(ancho, 0.034, fondo, 0, alto - 0.004),
        caja(ancho, 0.034, fondo, 0, -alto + 0.004),
        media(ancho, 0, 0),
        ...[-0.36, -0.12, 0.12, 0.36].map((u) => media(0.034, u * ancho, 0.02)),
      ]),
      fundir(hojas, [caja(ancho * 0.95, grueso - 0.03, fondo * 0.95, 0, 0, -0.01)]),
    );
    const ultimo = n === tonos.length - 1;
    const herrajes: BufferGeometry[] = [-0.45, -0.39, 0.39, 0.45].map((u) =>
      media(0.008, u * ancho, 0.004),
    );
    if (ultimo) {
      const tapa = new Mesh(
        new PlaneGeometry(ancho, fondo).rotateX(-Math.PI / 2).translate(0, alto + 0.014, 0),
        new MeshLambertMaterial({ map: gofrado, color: color(tono) }),
      );
      tapa.receiveShadow = true;
      libro.add(tapa);
      for (const [i, j] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ] as const)
        herrajes.push(...cantonera((i * ancho) / 2, alto + 0.012, (j * fondo) / 2, 0.17, [i, j]));
      herrajes.push(new SphereGeometry(0.06, 14, 8).scale(1, 0.6, 1).translate(0, alto + 0.014, 0));
    }
    libro.add(fundir(metal, herrajes));
    const giro = (dado() - 0.5) * 0.28;
    libro.position.y = y + alto + 0.014;
    libro.rotation.y = giro;
    tomos.push({ libro, y: libro.position.y, giro });
    y += grueso + 0.03;
    grupo.add(libro);
  });
  return {
    grupo,
    /** Al señalarlos se separan un poco, como si alguien fuera a sacar uno. */
    senalar: (si: boolean) => abre.ir(si ? 1 : 0),
    mover(dt: number) {
      if (abre.quieto()) return false;
      const n = abre.mover(dt);
      tomos.forEach(({ libro, y: suya, giro }, i) => {
        libro.position.y = suya + n * i * 0.018;
        libro.rotation.y = giro + n * (i % 2 ? 0.07 : -0.05) * i;
      });
      return true;
    },
    cerrar() {
      grano.dispose();
      gofrado.dispose();
    },
  };
}

/** Puntos que brillan o se deshacen cada uno por su cuenta: el polvo y el humo. */
export function crearNube(lugares: Float32Array, tono: string, tamano: number, brilla: boolean) {
  const cuantos = lugares.length / 3;
  const forma = new BufferGeometry();
  const tintes = new Float32Array(cuantos * 4).fill(1);
  forma.setAttribute('position', new BufferAttribute(lugares, 3));
  forma.setAttribute('color', new BufferAttribute(tintes, 4));
  const puntos = new Points(
    forma,
    new PointsMaterial({
      map: mancha(tono),
      size: tamano,
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      ...(brilla && { blending: AdditiveBlending }),
    }),
  );
  puntos.frustumCulled = false;
  return {
    puntos,
    /** Cuánto se ve cada uno, de 0 a 1. */
    aclarar(de: (i: number) => number) {
      for (let i = 0; i < cuantos; i++) tintes[i * 4 + 3] = de(i);
      forma.getAttribute('position').needsUpdate = true;
      forma.getAttribute('color').needsUpdate = true;
    },
  };
}

const CIRIO = { alto: 0.78, radio: 0.115 };
const VOLUTAS = 44;
/** Cada cuánto suelta una, en segundos: seguidas parecen un hilo y no cuentas. */
const HILO = 0.045;
/** Lo que tarda en deshacerse el humo de una vela que se apaga, en segundos. */
const HUMEA = 3.6;

/** Un cirio que lleva horas ardiendo, en su candelero de latón. */
export function crearVela() {
  const grupo = new Group();
  const cera = new MeshStandardMaterial({
    color: color('#eddfb9'),
    roughness: 0.5,
    emissive: color('#ff9440'),
    emissiveIntensity: 0,
  });
  const metal = laton();
  metal.side = DoubleSide;
  const pie = fundir(metal, [
    torno([
      [0, 0],
      [0.36, 0],
      [0.38, 0.03],
      [0.33, 0.06],
      [0.24, 0.08],
      [0.1, 0.13],
      [0.07, 0.18],
      [0.07, 0.2],
    ]),
  ]);
  /** Con sitio, el candelero es alto y la luz cae desde arriba; en el teléfono se queda en el pie. */
  const tallo = fundir(metal, [
    torno([
      [0.07, 0.2],
      [0.05, 0.27],
      [0.055, 0.42],
      [0.115, 0.47],
      [0.125, 0.51],
      [0.115, 0.55],
      [0.055, 0.6],
      [0.048, 0.8],
      [0.07, 0.86],
    ]),
  ]);
  const remate = new Group();
  const plato = fundir(metal, [
    torno([
      [0.07, 0],
      [0.2, 0.02],
      [0.27, 0.07],
      [0.26, 0.08],
      [0.18, 0.045],
      [0.13, 0.05],
      [0.13, 0.14],
      [0.145, 0.15],
    ]),
  ]);
  const { alto, radio } = CIRIO;
  const dado = azar(61);
  const cirio = fundir(cera, [
    torno([
      [radio * 1.08, 0.05],
      [radio * 1.02, 0.3],
      [radio, 0.05 + alto],
      [radio * 0.88, 0.075 + alto],
      [radio * 0.66, 0.035 + alto],
      [0, 0.02 + alto],
    ]),
    // Lo que rebosa baja por el costado y se enfría a medio camino.
    ...Array.from({ length: 9 }, (_, i) => {
      const [giro, baja] = [i * 0.7 + dado() * 0.4, 0.1 + dado() * dado() * 0.52];
      const grueso = 0.014 + dado() * 0.013;
      return new CapsuleGeometry(grueso, baja, 3, 7).translate(
        Math.cos(giro) * radio,
        0.06 + alto - baja / 2,
        Math.sin(giro) * radio,
      );
    }),
    new TorusGeometry(0.128, 0.028, 6, 20)
      .rotateX(Math.PI / 2)
      .scale(1, 0.7, 1)
      .translate(0, 0.152, 0),
  ]);
  const mecha = new Mesh(
    new CylinderGeometry(0.007, 0.01, 0.1, 6).rotateZ(-0.16).translate(0.006, 0.09 + alto, 0),
    new MeshBasicMaterial({ color: '#1a120c' }),
  );
  const boca = 0.105 + alto;
  const luz = new Sprite(
    new SpriteMaterial({ map: dibujoDeLlama(), blending: AdditiveBlending, depthWrite: false }),
  );
  // Se inclina alrededor de la mecha, no de su propio centro.
  luz.center.set(0.5, 0.07);
  luz.position.y = boca;
  const halo = new Sprite(
    new SpriteMaterial({
      map: mancha('#ff9a42'),
      blending: AdditiveBlending,
      depthWrite: false,
      opacity: 0.3,
    }),
  );
  halo.position.y = boca + 0.12;
  remate.add(plato, cirio, mecha, halo, luz);
  grupo.add(pie, tallo, remate);

  const bocanadas = new Float32Array(VOLUTAS * 3);
  const humo = crearNube(bocanadas, '#6f6a64', 0.24, false);
  humo.puntos.visible = false;
  humo.puntos.position.y = boca;
  remate.add(humo.puntos);

  const encendida = crearResorte(60, 9);
  const ladeo = crearResorte(120, 5.5);
  const aviva = crearResorte(80, 10);
  let humea = 0;
  let viento = 0;
  return {
    grupo,
    /** Dónde está la llama, en medidas de la escena. */
    llama: () => ({
      x: grupo.position.x + Math.sin(ladeo.valor()) * 0.1,
      y: grupo.position.y + remate.position.y + boca + 0.14,
      z: grupo.position.z,
    }),
    disponer(alta: boolean) {
      tallo.visible = alta;
      remate.position.y = alta ? 0.86 : 0.2;
    },
    prender(si: boolean) {
      if (!si && encendida.valor() > 0.5) humea = HUMEA;
      encendida.ir(si ? 1 : 0);
    },
    senalar: (si: boolean) => aviva.ir(si ? 1 : 0),
    soplar(de: number, fuerza: number) {
      ladeo.empujar(de * 5);
      viento += Math.abs(fuerza) * 0.12;
    },
    /** Avanza la llama y dice cuánto alumbra, de 0 a 1. */
    mover(dt: number, reloj: number) {
      const n = Math.max(0, encendida.mover(dt));
      const inclina = Math.max(-0.75, Math.min(0.75, ladeo.mover(dt)));
      const anima = aviva.mover(dt);
      viento *= Math.exp(-dt * 3);
      // Una llama no late a compás: se suman temblores que no coinciden.
      const tiembla =
        Math.sin(reloj * 8.3) * 0.35 +
        Math.sin(reloj * 13.7 + 1) * 0.3 +
        Math.sin(reloj * 21.1) * 0.2;
      const agita = 0.05 + Math.min(0.3, viento);
      const crece = n * (1 + tiembla * agita * 1.4 + anima * 0.16 - Math.abs(inclina) * 0.22);
      luz.scale.set(0.2 * n * (1 - tiembla * agita * 0.5), Math.max(0.001, 0.43 * crece), 1);
      luz.material.rotation = -inclina - Math.sin(reloj * 3.1) * 0.035;
      halo.scale.setScalar(Math.max(0.001, 2.3 * crece));
      luz.visible = n > 0.02;
      halo.visible = luz.visible;
      cera.emissiveIntensity = 0.2 * n + (n < 0.02 ? 0.03 * anima : 0);
      if (humea > 0) {
        humea = Math.max(0, humea - dt);
        const edad = HUMEA - humea;
        for (let i = 0; i < VOLUTAS; i++) {
          const t = edad - i * HILO;
          const sube = Math.max(0, t) * 0.52;
          bocanadas[i * 3] =
            Math.sin(sube * 4.2 + reloj * 0.6) * 0.09 * sube + inclina * sube * 0.5;
          bocanadas[i * 3 + 1] = sube;
          bocanadas[i * 3 + 2] = Math.cos(sube * 3.1) * 0.05 * sube;
        }
        humo.aclarar((i) => {
          const t = edad - i * HILO;
          return t <= 0 ? 0 : 0.36 * entre0y1(1 - t / 1.9) * entre0y1(t * 5);
        });
      }
      humo.puntos.visible = humea > 0;
      return crece;
    },
  };
}

export const PLUMA = { largo: 1.9, ancho: 0.4 };
const INCLINACION_PLUMA_EN_TINTERO = -1.35;
const ESCALA_PLUMA_EN_TINTERO = 0.7;

/** La pluma, curva como la de un ave. Su origen está en la punta, que es por donde se sujeta. */
export function crearPluma(mapa: Texture) {
  const forma = new PlaneGeometry(PLUMA.largo, PLUMA.ancho, 18, 2).translate(
    -PLUMA.largo / 2,
    0,
    0,
  );
  const p = forma.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const u = -p.getX(i) / PLUMA.largo;
    const abierta = (2 * Math.abs(p.getY(i))) / PLUMA.ancho;
    p.setZ(i, u * u * 0.3 + abierta * abierta * 0.03);
  }
  forma.computeVertexNormals();
  const malla = new Mesh(
    forma,
    new MeshLambertMaterial({
      map: mapa,
      color: 0xffffff,
      emissive: color('#ffffff'),
      emissiveIntensity: 0.12,
      alphaTest: 0.3,
      alphaToCoverage: true,
      side: DoubleSide,
    }),
  );
  malla.castShadow = true;
  return malla;
}

/** Un tintero de barro con su tinta, y la pluma dentro. */
export function crearTintero(vuelo: Texture) {
  const grupo = new Group();
  const barro = new MeshStandardMaterial({
    color: color('#6e5038'),
    roughness: 0.5,
    side: DoubleSide,
  });
  const tinta = new Mesh(
    new CylinderGeometry(0.115, 0.115, 0.01, 20).translate(0, 0.29, 0),
    new MeshStandardMaterial({ color: color('#120d12'), roughness: 0.08 }),
  );
  const ave = crearPluma(vuelo);
  ave.rotation.set(-0.5, -0.35, 0);
  const sujeta = new Group();
  sujeta.position.set(0.02, 0.2, 0);
  // La base queda sujeta en la tinta y el cañón se levanta con una inclinación leve.
  sujeta.rotation.z = INCLINACION_PLUMA_EN_TINTERO;
  sujeta.scale.setScalar(ESCALA_PLUMA_EN_TINTERO);
  sujeta.add(ave);
  grupo.add(
    fundir(barro, [
      torno([
        [0, 0],
        [0.2, 0],
        [0.23, 0.03],
        [0.28, 0.14],
        [0.26, 0.24],
        [0.17, 0.32],
        [0.15, 0.36],
        [0.185, 0.4],
        [0.175, 0.415],
        [0.13, 0.37],
        [0.13, 0.28],
      ]),
      // Las estrías que dejan los dedos en el torno.
      ...[0.1, 0.15, 0.2].map((y) =>
        new TorusGeometry(0.265 + (0.15 - Math.abs(y - 0.15)) * 0.08, 0.007, 5, 32)
          .rotateX(Math.PI / 2)
          .translate(0, y, 0),
      ),
    ]),
    tinta,
    sujeta,
  );
  const vaiven = crearResorte(95, 3.4);
  const alza = crearResorte(80, 9);
  const colocar = () => {
    // Solo se inclina un poco con el aire; la base permanece asentada en el tintero.
    sujeta.rotation.z = INCLINACION_PLUMA_EN_TINTERO + vaiven.valor() * 0.08;
    sujeta.position.y = 0.2 + alza.valor() * 0.1;
  };
  colocar();
  return {
    grupo,
    senalar(si: boolean) {
      alza.ir(si ? 1 : 0);
      if (si) vaiven.empujar(1.6);
    },
    soplar: (de: number) => vaiven.empujar(-de * 3),
    mover(dt: number) {
      if (vaiven.quieto() && alza.quieto()) return false;
      vaiven.mover(dt);
      alza.mover(dt);
      colocar();
      return true;
    },
  };
}

const HOJA_DE_CUADERNO = { ancho: 0.66, largo: 0.92 };

/** Una página del cuaderno: renglones, margen y, a la izquierda, unas líneas ya escritas a mano. */
function paginaDeCuaderno(escrita: boolean) {
  const { nodo, pincel } = papel(420, 586, escrita ? 21 : 22);
  pincel.lineWidth = 1.4;
  pincel.strokeStyle = 'rgb(74 92 130 / 34%)';
  const renglones = Array.from({ length: 15 }, (_, i) => 78 + i * 33);
  for (const y of renglones) {
    pincel.beginPath();
    pincel.moveTo(26, y);
    pincel.lineTo(394, y);
    pincel.stroke();
  }
  pincel.strokeStyle = 'rgb(168 58 44 / 52%)';
  pincel.beginPath();
  pincel.moveTo(66, 20);
  pincel.lineTo(66, 566);
  pincel.stroke();
  if (escrita) {
    pincel.font = `italic 400 25px ${LECTURA}`;
    pincel.fillStyle = '#26304a';
    const palabras = PAGINAS[1].split(' ');
    let i = 0;
    for (const y of renglones.slice(0, 11)) {
      let linea = '';
      while (pincel.measureText(`${linea} ${palabras[i % palabras.length]}`).width < 308)
        linea = `${linea} ${palabras[i++ % palabras.length]}`.trim();
      pincel.fillText(linea, 76, y - 5);
    }
  }
  return textura(nodo);
}

/** Un cuaderno abierto por la mitad: tapas de cuero, hojas cosidas y una punta que se levanta. */
export function crearCuaderno() {
  const { ancho, largo } = HOJA_DE_CUADERNO;
  const grupo = new Group();
  const piel = new MeshLambertMaterial({ color: color('#4d2b1c') });
  const hojas = new MeshLambertMaterial({ color: color('#dccba4') });
  grupo.add(
    fundir(piel, [
      caja(ancho * 2 + 0.1, 0.028, largo + 0.09, 0, 0.014),
      new CylinderGeometry(0.03, 0.03, largo + 0.09, 10)
        .rotateX(Math.PI / 2)
        .translate(0, 0.022, 0),
    ]),
    fundir(hojas, [
      caja(ancho - 0.01, 0.05, largo, -ancho / 2 - 0.004, 0.052),
      caja(ancho - 0.01, 0.05, largo, ancho / 2 + 0.004, 0.052),
    ]),
  );
  const dibujos = [paginaDeCuaderno(true), paginaDeCuaderno(false)];
  const COLUMNAS = 14;
  const paginas = dibujos.map((mapa, i) => {
    const lado = i ? 1 : -1;
    const forma = new PlaneGeometry(ancho, largo, COLUMNAS, 6)
      .rotateX(-Math.PI / 2)
      .translate((lado * ancho) / 2, 0, 0);
    const malla = new Mesh(forma, new MeshLambertMaterial({ map: mapa }));
    malla.receiveShadow = true;
    malla.castShadow = true;
    grupo.add(malla);
    return { forma, lado };
  });
  const alza = crearResorte(70, 7);
  const colocar = (n: number) => {
    for (const { forma, lado } of paginas) {
      const p = forma.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        const u = Math.abs(p.getX(i)) / ancho;
        const v = p.getZ(i) / largo + 0.5;
        // Se hunden hacia el cosido y luego se tienden.
        const lomo = Math.sin(Math.min(1, u * 1.5) * Math.PI) * 0.034 + Math.min(1, u * 5) * 0.022;
        const punta = lado === 1 ? Math.max(0, u + v - 1.25) ** 2 * (0.12 + n * 0.75) : 0;
        p.setY(i, 0.062 + lomo + punta);
      }
      p.needsUpdate = true;
      forma.computeVertexNormals();
    }
  };
  colocar(0);
  return {
    grupo,
    senalar: (si: boolean) => alza.ir(si ? 1 : 0),
    soplar: (fuerza: number) => alza.empujar(Math.min(5, fuerza * 2.2)),
    mover(dt: number) {
      if (alza.quieto()) return false;
      colocar(Math.max(-0.1, alza.mover(dt)));
      return true;
    },
    cerrar() {
      for (const d of dibujos) d.dispose();
    },
  };
}

/** El atril: un tablero inclinado con su repisa moldurada, sobre dos costados. */
export function crearAtril(veta: Material) {
  const grupo = new Group();
  const { ancho, largo, alto, inclinacion } = LIBRO;
  const inclinado = fundir(veta, [
    caja(ancho * 2.3, 0.08, largo * 1.2, 0, -0.045),
    caja(ancho * 2.34, 0.13, 0.1, 0, 0.005, largo * 0.615),
    new CylinderGeometry(0.035, 0.035, ancho * 2.36, 10)
      .rotateZ(Math.PI / 2)
      .translate(0, 0.075, largo * 0.615),
    ...[-1, 1].map((lado) =>
      new SphereGeometry(0.075, 14, 10).translate(lado * ancho * 1.19, 0.05, largo * 0.615),
    ),
  ]);
  inclinado.position.y = alto;
  inclinado.rotation.x = inclinacion;
  const medio = (largo * 1.1 * Math.cos(inclinacion)) / 2;
  const sube = Math.tan(inclinacion) * medio;
  const costado = new Shape();
  costado.moveTo(-medio, 0);
  costado.lineTo(medio, 0);
  costado.lineTo(medio, alto + sube - 0.06);
  costado.lineTo(-medio, Math.max(0.02, alto - sube - 0.06));
  grupo.add(
    inclinado,
    fundir(
      veta,
      [-1, 1].map((lado) =>
        new ExtrudeGeometry(costado, { depth: 0.08, bevelEnabled: false })
          .rotateY(Math.PI / 2)
          .translate(lado * ancho * 0.94, 0, 0),
      ),
    ),
  );
  return grupo;
}

const ALTO_DE_REPISA = 0.115;

/** Una cinta de registro: sale de entre las hojas, salta la repisa del atril y cae sobre la mesa. */
export function crearCinta(tono: string, x: number, largo: number) {
  const { inclinacion, alto, largo: hondo } = LIBRO;
  const [seno, coseno] = [Math.sin(inclinacion), Math.cos(inclinacion)];
  const borde = hondo * 0.615 + 0.075;
  const tira = crearTira({
    ancla: [x, alto + 0.07 * coseno - (hondo / 2) * seno, 0.07 * seno + (hondo / 2) * coseno],
    hacia: [Math.sign(x) * 0.5, 0.12, 0.86],
    nodos: 15,
    largo,
    gravedad: [0, -9.8, 0],
    apoyar(p) {
      // El atril, en su propia inclinación: o encima de él, o delante de su canto.
      const [y, z] = [p[1] - alto, p[2]];
      const [suyaY, suyaZ] = [y * coseno + z * seno, z * coseno - y * seno];
      let toca = false;
      if (suyaZ < borde && suyaY < ALTO_DE_REPISA) {
        const [sobraY, sobraZ] = [ALTO_DE_REPISA - suyaY, borde - suyaZ];
        const [nuevaY, nuevaZ] =
          sobraY < sobraZ ? [suyaY + sobraY, suyaZ] : [suyaY, suyaZ + sobraZ];
        p[1] = alto + nuevaY * coseno - nuevaZ * seno;
        p[2] = nuevaZ * coseno + nuevaY * seno;
        toca = true;
      }
      if (p[1] < 0.016) {
        p[1] = 0.016;
        toca = true;
      }
      return toca;
    },
  });
  const nodos = tira.puntos.length;
  const lugares = new BufferAttribute(new Float32Array(nodos * 6), 3);
  const forma = new BufferGeometry();
  forma.setAttribute('position', lugares);
  forma.setIndex(
    Array.from({ length: nodos - 1 }, (_, i) => i * 2).flatMap((i) => [
      i,
      i + 2,
      i + 1,
      i + 1,
      i + 2,
      i + 3,
    ]),
  );
  const malla = new Mesh(forma, new MeshLambertMaterial({ color: color(tono), side: DoubleSide }));
  malla.castShadow = true;
  malla.receiveShadow = true;
  malla.frustumCulled = false;
  const colocar = () => {
    tira.puntos.forEach((p, i) => {
      const q = tira.puntos[i + 1] ?? p;
      const r = tira.puntos[i - 1] ?? p;
      // De través a por donde va, en el plano de la mesa.
      const [dx, dz] = [q[0] - r[0], q[2] - r[2]];
      const d = Math.hypot(dx, dz) || 1;
      const [ax, az] = [(dz / d) * 0.036, (-dx / d) * 0.036];
      // Acaba en dos puntas, para que no se deshilache.
      lugares.setXYZ(i * 2, p[0] - ax, p[1], p[2] - az);
      lugares.setXYZ(i * 2 + 1, p[0] + ax, p[1], p[2] + az + (i === nodos - 1 ? 0.06 : 0));
    });
    lugares.needsUpdate = true;
    forma.computeVertexNormals();
  };
  colocar();
  return {
    malla,
    soplar: tira.empujar,
    mover(dt: number) {
      if (tira.quieta()) return false;
      tira.mover(dt);
      colocar();
      return true;
    },
    despertar: () => tira.mover(1 / 60),
  };
}

/** Un manuscrito de verdad, y no garabatos: el prólogo de san Juan en latín. */
export function manuscrito(semilla: number) {
  const { nodo, pincel } = papel(768, 1050, semilla);
  const texto = PAGINAS[semilla % PAGINAS.length] ?? PAGINAS[0];
  const [x0, x1, y0, paso] = [104, 676, 148, 54];
  const renglones = Array.from({ length: 15 }, (_, i) => y0 + i * paso);
  pauta(pincel, x0, x1, renglones, 1050);
  const tono = semilla % 2 ? TINTAS.rojo : TINTAS.azul;
  const lado = paso * 3 - 12;
  capital(pincel, texto.charAt(0), x0, y0 - 38, lado, tono, LECTURA);
  hiedra(pincel, [x0 - 46, y0 - 30], [x0 - 46, 930], { vuelo: 20, semilla });
  pincel.font = `400 35px ${LECTURA}`;
  const palabras = texto.slice(1).split(' ');
  let i = 0;
  renglones.forEach((y, n) => {
    const sangria = n < 3 ? x0 + lado + 18 : x0 + 6;
    let linea = '';
    while (pincel.measureText(`${linea} ${palabras[i % palabras.length]}`).width < x1 - sangria)
      linea = `${linea} ${palabras[i++ % palabras.length]}`.trim();
    pincel.fillStyle = n === 7 ? TINTAS.rojo : '#3f2c1c';
    pincel.fillText(linea, sangria, y - 7);
  });
  return textura(nodo);
}

export const HOJA_SUELTA = { ancho: 1.32, largo: 1.8 };
const ALZADO_MAXIMO_DE_HOJA = 0.06;

/** La forma de una hoja suelta, con una esquina que no termina de asentarse. */
export function formaDeHoja() {
  const { ancho, largo } = HOJA_SUELTA;
  const forma = new PlaneGeometry(ancho, largo, 10, 12).rotateX(-Math.PI / 2);
  const p = forma.getAttribute('position');
  const alzar = (n: number) => {
    for (let i = 0; i < p.count; i++) {
      const [u, v] = [p.getX(i) / ancho + 0.5, p.getZ(i) / largo + 0.5];
      const esquina = Math.max(0, u + v - 1.35);
      p.setY(i, 0.001 + esquina * esquina * (0.006 + n) + Math.sin(u * 5 + v * 3) * 0.001);
    }
    p.needsUpdate = true;
    forma.computeVertexNormals();
  };
  alzar(0);
  return { forma, alzar };
}

/** Una hoja suelta: el aire de lo que pasa cerca le levanta la esquina. */
export function crearHojaSuelta(mapa: Texture, animada = true) {
  const { forma, alzar } = formaDeHoja();
  const malla = new Mesh(forma, new MeshLambertMaterial({ map: mapa, side: DoubleSide }));
  malla.castShadow = true;
  malla.receiveShadow = true;
  const esquina = crearResorte(55, 4.2);
  return {
    malla,
    soplar: (fuerza: number) => {
      if (animada) esquina.empujar(Math.min(9, fuerza * 4));
    },
    mover(dt: number) {
      if (!animada || esquina.quieto()) return false;
      // El borde puede levantarse, pero la hoja nunca atraviesa la mesa ni su apoyo.
      alzar(Math.max(0, Math.min(ALZADO_MAXIMO_DE_HOJA, esquina.mover(dt))));
      return true;
    },
  };
}
