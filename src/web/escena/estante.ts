import {
  type BufferGeometry,
  Color,
  Group,
  type Material,
  Mesh,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Raycaster,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
} from 'three';
import { colorDe, colorDeTema } from '../colores.ts';
import { avanzaSuave } from '../desplazamiento.ts';
import { colocarEnEstante, libroEn, type Obra } from '../estante.ts';
import { alCambiarMovimiento, estaQuieto } from '../movimiento.ts';
import { alCambiarTema } from '../tema.ts';
import { imprimirCubierta } from './cubiertas.ts';
import { abrirPintor } from './pintor.ts';
import { cargarLetras } from './tinta.ts';
import { CARA, volumen } from './volumen.ts';

const APERTURA = 24;
/** Lo que se ve alrededor de los libros: a la derecha asoma la portada del último. */
const AIRE = { izquierda: 0.4, derecha: 0.75, arriba: 0.3, abajo: 0.52 };
const ALTURA = 2.2;
/** Cómo sale un libro: avanza, gira hasta enseñar la portada y aparta a sus vecinos. */
const SALIDA = { avanza: 1.2, gira: -0.72, sube: 0.05, aparta: 0.09 };
/** Muelle con un rebote apenas visible. */
const MUELLE = { fuerza: 95, freno: 15.5 };
/** Al bajar, el estante se va viendo desde más arriba, hasta que sale de la pantalla. */
const SUBIDA = 2.4;
const ENTRADA = { cadaUno: 0.05, dura: 0.75, cae: 0.42 };

const CUERO = '#5b3b26';
const DORADO = '#e3c583';
const BLANCO = '#fbf8f1';

const VERTICES = /* glsl */ `
  attribute float aCara;
  varying vec2 vUv;
  varying float vCara;
  varying vec3 vNormal;
  varying vec3 vLugar;
  varying vec3 vMundo;
  void main() {
    vUv = uv;
    vCara = aCara;
    vLugar = position;
    vNormal = mat3(modelMatrix) * normal;
    vec4 mundo = modelMatrix * vec4(position, 1.0);
    vMundo = mundo.xyz;
    gl_Position = projectionMatrix * viewMatrix * mundo;
  }
`;

const FRAGMENTOS = /* glsl */ `
  uniform sampler2D uImpreso;
  uniform float uCorte;
  uniform vec3 uTela;
  uniform vec3 uOro;
  uniform vec3 uFondo;
  uniform vec3 uTinta;
  uniform float uDibujado;
  uniform float uNervios;
  uniform float uBrillo;
  uniform float uVisible;
  varying vec2 vUv;
  varying float vCara;
  varying vec3 vNormal;
  varying vec3 vLugar;
  varying vec3 vMundo;

  bool es(float cara) { return abs(vCara - cara) < 0.5; }

  void main() {
    bool lomo = es(${CARA.lomo.toFixed(1)});
    bool portada = es(${CARA.portada.toFixed(1)});
    bool hojas = es(${CARA.hojas.toFixed(1)});

    float luz = 0.5 + 0.62 * max(dot(normalize(vNormal), normalize(vec3(-0.35, 0.5, 0.8))), 0.0);
    // Dentro del estante y junto a la balda llega menos luz.
    luz *= mix(hojas ? 0.72 : 0.5, 1.0, smoothstep(-0.7, 0.0, vMundo.z));
    luz *= mix(0.74, 1.0, smoothstep(0.0, 0.3, vMundo.y));

    float impreso = 0.0;
    if (lomo) impreso = texture2D(uImpreso, vec2(vUv.x * uCorte, 1.0 - vUv.y)).r;
    if (portada) impreso = texture2D(uImpreso, vec2(mix(uCorte, 1.0, vUv.x), 1.0 - vUv.y)).r;

    vec3 color = uTela;
    if (hojas) {
      // El canto de las hojas, que se funde en un tono liso cuando ya no se distinguen.
      float hoja = vLugar.x * 150.0;
      float raya = 0.5 + 0.5 * sin(hoja * 6.2831853);
      color = vec3(0.95, 0.92, 0.85) * (1.0 - 0.16 * raya * (1.0 - smoothstep(0.25, 0.6, fwidth(hoja))));
    }
    if (portada) {
      // La bisagra de la tapa.
      float d = (vUv.x - 0.06) / 0.012;
      luz *= 1.0 - 0.3 * exp(-d * d);
    }
    if (lomo && uNervios > 0.5) {
      float d = (fract(vUv.y * 5.0) - 0.5) / 0.055;
      float nervio = step(0.5, vUv.y * 5.0) * step(vUv.y * 5.0, 5.0);
      luz *= 1.0 + nervio * (0.34 * exp(-(d - 0.5) * (d - 0.5)) - 0.34 * exp(-(d + 1.0) * (d + 1.0)));
    }
    color = mix(color * luz, uOro * min(1.0, luz + 0.22), impreso * 0.92) * uBrillo;

    // Lo que está en preparación solo tiene contorno, como en un plano.
    vec2 grano = fwidth(vUv);
    vec2 canto = min(vUv, 1.0 - vUv) / grano;
    float borde = 1.0 - smoothstep(0.6, 1.7, min(canto.x, canto.y));
    vec3 plano = mix(uFondo, uTinta, 0.035 + 0.05 * (1.0 - luz));
    plano = mix(plano, uTinta, borde * 0.5);
    plano = mix(plano, uTela, impreso);
    // Al entrar sale del color de la página, no de la transparencia: así un libro tapa a otro.
    color = mix(uFondo, mix(color, plano, uDibujado), uVisible);
    gl_FragColor = vec4(color, smoothstep(0.0, 0.3, uVisible));
  }
`;

const BALDA = /* glsl */ `
  uniform vec3 uTinta;
  uniform vec2 uTramo;
  uniform float uMitad;
  uniform float uFrente;
  uniform float uVisible;
  varying vec3 vMundo;
  void main() {
    float extremos = 1.0 - smoothstep(uMitad * 0.72, uMitad, abs(vMundo.x));
    float bajoLosLibros = smoothstep(uTramo.x - 0.25, uTramo.x + 0.1, vMundo.x)
      * (1.0 - smoothstep(uTramo.y - 0.1, uTramo.y + 0.25, vMundo.x));
    float sombra = bajoLosLibros * exp(-max(vMundo.z, 0.0) * 7.0) * 0.26;
    float tono = mix(0.05, 0.3, uFrente);
    sombra *= 1.0 - uFrente;
    // La sombra es negra en los dos temas; la balda toma el color del texto.
    float alfa = tono + sombra;
    gl_FragColor = vec4(uTinta * tono / alfa, alfa * extremos * uVisible);
  }
`;

const SALIENTE = 0.42;
const CANTO = 0.035;

export interface EscenaDelEstante {
  /** Saca un libro, o los devuelve todos a su sitio. */
  senalar(id: string | null): void;
}

interface Avisos {
  alSenalar(id: string | null): void;
  alAbrir(id: string): void;
}

const alSalir = (t: number) => 1 - (1 - t) ** 3;

/**
 * El estante de la Biblioteca. Repite lo que ya está en la lista, que es la que se lee y se recorre
 * con el teclado. Solo dibuja mientras algo se mueve. Devuelve nulo donde no hay WebGL.
 */
export async function montarEstante(
  lienzo: HTMLCanvasElement,
  obras: Obra[],
  { alSenalar, alAbrir }: Avisos,
  senal: AbortSignal,
): Promise<EscenaDelEstante | null> {
  const abierto = abrirPintor(lienzo);
  if (!abierto) return null;
  const { pintor, densidad, cadencia } = abierto;
  await cargarLetras();
  if (senal.aborted) {
    pintor.dispose();
    return null;
  }

  const { puestos, ancho } = colocarEnEstante(obras);
  const escena = new Scene();
  const camara = new PerspectiveCamera(APERTURA, 1, 0.5, 60);
  const comunes = {
    uFondo: { value: new Color() },
    uTinta: { value: new Color() },
    uBrillo: { value: 1 },
  };
  const texturas: Texture[] = [];

  const libros = puestos.flatMap((puesto, i) => {
    const obra = obras[i];
    if (!obra) return [];
    const { textura, corte } = imprimirCubierta(obra, puesto);
    texturas.push(textura);
    const enCuero = obra.clase === 'antiguo';
    const tela = new Color(enCuero ? CUERO : colorDe(obra.coleccion).tinta);
    if (!enCuero) tela.lerp(new Color('#2a2c33'), 0.24);
    const material = new ShaderMaterial({
      uniforms: {
        ...comunes,
        uImpreso: { value: textura },
        uCorte: { value: corte },
        uTela: { value: tela },
        uOro: { value: new Color(enCuero ? DORADO : BLANCO) },
        uDibujado: { value: obra.clase === 'coleccion' ? 1 : 0 },
        uNervios: { value: enCuero ? 1 : 0 },
        uVisible: { value: 0 },
      },
      vertexShader: VERTICES,
      fragmentShader: FRAGMENTOS,
      transparent: true,
    });
    const malla = new Mesh(volumen(puesto), material);
    const grupo = new Group().add(malla);
    escena.add(grupo);
    return [{ obra, puesto, grupo, malla, material, tela, fuera: 0, impulso: 0 }];
  });

  const balda = (frente: boolean) =>
    new ShaderMaterial({
      uniforms: {
        ...comunes,
        uTramo: { value: new Vector2(-ancho / 2, ancho / 2) },
        uMitad: { value: 1 },
        uFrente: { value: frente ? 1 : 0 },
        uVisible: { value: 0 },
      },
      vertexShader: VERTICES,
      fragmentShader: BALDA,
      transparent: true,
      depthWrite: false,
    });
  const tabla = new Mesh(new PlaneGeometry(1, 1), balda(false));
  const filo = new Mesh(new PlaneGeometry(1, 1), balda(true));
  tabla.rotation.x = -Math.PI / 2;
  tabla.position.z = SALIENTE - 1;
  filo.position.set(0, -CANTO / 2, SALIENTE);
  tabla.renderOrder = -2;
  filo.renderOrder = -1;
  escena.add(tabla, filo);

  let senalado = -1;
  let lejos = 10;
  let reloj = 0;
  let pedido = 0;
  let antes = 0;
  let aLaVista = true;
  const puntero = { x: 0, y: 0 };
  const mira = { x: 0, y: 0 };
  let bajado = 0;
  const foco = new Vector3(
    (AIRE.derecha - AIRE.izquierda) / 2,
    (ALTURA + AIRE.arriba - AIRE.abajo) / 2,
    0,
  );
  const finDeLaEntrada = ENTRADA.cadaUno * libros.length + ENTRADA.dura;

  const colocar = () => {
    libros.forEach((libro, i) => {
      const { puesto, grupo, malla, material, fuera } = libro;
      const t = alSalir(Math.min(1, Math.max(0, (reloj - i * ENTRADA.cadaUno) / ENTRADA.dura)));
      // Los de al lado se apartan un poco, menos cuanto más lejos están.
      const empuje = libros.reduce((suma, otro, j) => {
        if (j === i || otro.fuera < 0.001) return suma;
        return suma + (Math.sign(i - j) * SALIDA.aparta * otro.fuera) / Math.abs(i - j) ** 1.5;
      }, 0);
      const { x, grosor, inclinado } = puesto;
      const recuesto = inclinado * (1 - Math.min(1, Math.max(0, fuera)));
      grupo.position.set(
        x + empuje,
        (Math.sin(recuesto) * grosor) / 2 + fuera * SALIDA.sube + (1 - t) * ENTRADA.cae,
        fuera * SALIDA.avanza,
      );
      grupo.rotation.set(0, fuera * SALIDA.gira, recuesto - (1 - t) * 0.12);
      material.uniforms.uVisible = { value: t };
      // El que está fuera se pinta al final: tapa a los demás también mientras aparecen.
      malla.renderOrder = fuera;
    });
    const visible = { value: alSalir(Math.min(1, reloj / ENTRADA.dura)) };
    for (const { material } of [tabla, filo]) material.uniforms.uVisible = visible;
    camara.position.set(
      foco.x + mira.x * 0.7,
      foco.y + 0.75 + mira.y * 0.3 + bajado * SUBIDA,
      lejos,
    );
    camara.lookAt(foco.x, foco.y, foco.z);
    pintor.render(escena, camara);
  };

  /** Cuánto se ha bajado: 0 al comienzo de la página y 1 cuando el estante deja de verse. */
  const recorrido = () => {
    const camino = lienzo.getBoundingClientRect().bottom + window.scrollY;
    return camino > 0 ? Math.min(1, Math.max(0, window.scrollY / camino)) : 0;
  };

  /** Avanza un paso. Devuelve si queda algo por moverse. */
  const avanzar = (paso: number): boolean => {
    let vivo = reloj < finDeLaEntrada;
    reloj = Math.min(finDeLaEntrada, reloj + paso);
    libros.forEach((libro, i) => {
      const meta = i === senalado ? 1 : 0;
      const falta = meta - libro.fuera;
      libro.impulso += (falta * MUELLE.fuerza - libro.impulso * MUELLE.freno) * paso;
      libro.fuera += libro.impulso * paso;
      if (Math.abs(falta) + Math.abs(libro.impulso) > 0.002) vivo = true;
      else {
        libro.fuera = meta;
        libro.impulso = 0;
      }
    });
    for (const eje of ['x', 'y'] as const) {
      const falta = puntero[eje] - mira[eje];
      mira[eje] += falta * Math.min(1, paso * 4);
      if (Math.abs(falta) > 0.002) vivo = true;
    }
    return vivo;
  };

  const cuadro = (ahora: number) => {
    pedido = requestAnimationFrame(cuadro);
    const ms = ahora - antes;
    if (ms < cadencia) return;
    antes = ahora;
    // En pasos cortos: con cuadros lentos el muelle no se dispara y la entrada dura lo mismo.
    let resto = Math.min(ms / 1000, 0.5);
    let vivo = true;
    while (resto > 0) {
      vivo = avanzar(Math.min(resto, 1 / 60));
      resto -= 1 / 60;
    }
    const meta = recorrido();
    const falta = meta - bajado;
    // Con la rueda, la página ya avanza suavizada.
    bajado += falta * Math.min(1, avanzaSuave() ? 1 : (ms / 1000) * 10);
    if (Math.abs(meta - bajado) > 0.002) vivo = true;
    colocar();
    if (vivo) return;
    cancelAnimationFrame(pedido);
    pedido = 0;
    lienzo.removeAttribute('data-animado');
  };

  /** Todo en su sitio definitivo, sin recorrido: con el movimiento detenido. */
  const fijar = () => {
    reloj = finDeLaEntrada;
    mira.x = 0;
    mira.y = 0;
    bajado = 0;
    libros.forEach((libro, i) => {
      libro.fuera = i === senalado ? 1 : 0;
      libro.impulso = 0;
    });
    colocar();
  };

  const despertar = () => {
    if (estaQuieto() || !aLaVista) {
      cancelAnimationFrame(pedido);
      pedido = 0;
      lienzo.removeAttribute('data-animado');
      if (estaQuieto()) fijar();
      return;
    }
    if (pedido) return;
    lienzo.setAttribute('data-animado', '');
    antes = performance.now();
    pedido = requestAnimationFrame(cuadro);
  };

  const leerColores = () => {
    const resolver = (valor: string, color: Color) => {
      lienzo.style.color = valor;
      color.set(getComputedStyle(lienzo).color);
    };
    resolver('var(--fondo)', comunes.uFondo.value);
    resolver('var(--texto)', comunes.uTinta.value);
    for (const { obra, tela } of libros)
      if (obra.clase === 'coleccion') resolver(colorDeTema(obra.coleccion), tela);
    lienzo.style.color = '';
    // De noche, los libros también están en penumbra.
    comunes.uBrillo.value = comunes.uFondo.value.getHSL({ h: 0, s: 0, l: 0 }).l < 0.5 ? 0.84 : 1;
  };

  const componer = () => {
    const { width, height } = lienzo.getBoundingClientRect();
    if (width === 0 || height === 0) return;
    pintor.setPixelRatio(densidad);
    pintor.setSize(width, height, false);
    camara.aspect = width / height;
    camara.updateProjectionMatrix();
    const mitad = Math.tan((APERTURA * Math.PI) / 360);
    const alto = ALTURA + AIRE.arriba + AIRE.abajo;
    const largo = ancho + AIRE.izquierda + AIRE.derecha;
    lejos = Math.max(alto, largo / camara.aspect) / 2 / mitad;
    const visible = 2 * lejos * mitad * camara.aspect * 1.15;
    tabla.scale.set(visible, 2, 1);
    filo.scale.set(visible, CANTO, 1);
    for (const { material } of [tabla, filo])
      material.uniforms.uMitad = { value: visible / 2 / 1.15 };
    colocar();
  };

  const rayo = new Raycaster();
  const frente = new Plane(new Vector3(0, 0, 1), 0);
  const punto = new Vector3();
  const obraEn = ({ clientX, clientY }: PointerEvent | MouseEvent): number => {
    const { left, top, width, height } = lienzo.getBoundingClientRect();
    const x = ((clientX - left) / width) * 2 - 1;
    const y = 1 - ((clientY - top) / height) * 2;
    rayo.setFromCamera(new Vector2(x, y), camara);
    if (!rayo.ray.intersectPlane(frente, punto)) return -1;
    return libroEn(puestos, punto.x, punto.y) ?? -1;
  };

  const opciones = { signal: senal, passive: true };
  lienzo.addEventListener(
    'pointermove',
    (evento) => {
      const { left, top, width, height } = lienzo.getBoundingClientRect();
      if (evento.pointerType === 'mouse') {
        puntero.x = ((evento.clientX - left) / width) * 2 - 1;
        puntero.y = 1 - ((evento.clientY - top) / height) * 2;
      }
      const i = obraEn(evento);
      lienzo.style.cursor = i < 0 ? '' : 'pointer';
      // Con el dedo, al pasar entre dos libros sigue fuera el último.
      if (i !== senalado && (i >= 0 || evento.pointerType === 'mouse'))
        alSenalar(obras[i]?.id ?? null);
      despertar();
    },
    opciones,
  );
  lienzo.addEventListener(
    'pointerleave',
    ({ pointerType }) => {
      if (pointerType !== 'mouse') return;
      puntero.x = 0;
      puntero.y = 0;
      alSenalar(null);
      despertar();
    },
    opciones,
  );
  window.addEventListener(
    'scroll',
    () => {
      if (aLaVista && !estaQuieto()) despertar();
    },
    opciones,
  );
  let conDedo = false;
  let yaFuera = -1;
  lienzo.addEventListener(
    'pointerdown',
    (evento) => {
      conDedo = evento.pointerType !== 'mouse';
      yaFuera = senalado;
    },
    opciones,
  );
  lienzo.addEventListener(
    'click',
    (evento) => {
      const i = obraEn(evento);
      const obra = obras[i];
      if (!obra) return;
      // Con el dedo no se puede mirar sin tocar: el primer toque lo saca y el segundo lo abre.
      if (conDedo && i !== yaFuera) alSenalar(obra.id);
      else alAbrir(obra.id);
    },
    opciones,
  );

  leerColores();
  componer();
  despertar();
  lienzo.dataset.listo = '';

  const tamano = new ResizeObserver(componer);
  tamano.observe(lienzo);
  const presencia = new IntersectionObserver(([entrada]) => {
    aLaVista = entrada?.isIntersecting ?? true;
    despertar();
  });
  presencia.observe(lienzo);
  const dejarDeAtender = alCambiarMovimiento(despertar);
  const dejarDeSeguir = alCambiarTema(() => {
    leerColores();
    colocar();
  });

  senal.addEventListener('abort', () => {
    cancelAnimationFrame(pedido);
    tamano.disconnect();
    presencia.disconnect();
    dejarDeAtender();
    dejarDeSeguir();
    escena.traverse((objeto) => {
      const { geometry, material } = objeto as { geometry?: BufferGeometry; material?: Material };
      geometry?.dispose();
      material?.dispose();
    });
    for (const t of texturas) t.dispose();
    pintor.dispose();
    pintor.forceContextLoss();
  });

  return {
    senalar(id) {
      senalado = id === null ? -1 : obras.findIndex((o) => o.id === id);
      despertar();
    },
  };
}
