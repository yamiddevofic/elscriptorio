import { type BufferGeometry, type Color, type Material, PerspectiveCamera, Scene } from 'three';
import { INDICE } from '../indice.ts';
import { alCambiarMovimiento, estaQuieto } from '../movimiento.ts';
import { alCambiarTema } from '../tema.ts';
import { bajadaDeLaPortada } from './avance.ts';
import { type Comunes, crearComunes } from './comunes.ts';
import { crearLibro, TURNO } from './libro.ts';
import { crearLuz } from './luz.ts';
import { abrirPintor, DENSIDAD_MINIMA } from './pintor.ts';
import { colocarLibro, enlazar, repartirNodos, type Vista } from './plano.ts';
import { crearRed } from './red.ts';
import {
  cargarLetras,
  imprimirPaginas,
  muestrarioDeLetras,
  muestrarioDeNumerales,
} from './tinta.ts';
import { crearVuelo } from './vuelo.ts';

const LEJOS = 10;
const APERTURA = 36;
/** Aire que se deja alrededor del título y la barra, en píxeles. */
const AIRE = { lados: 44, abajo: 20 };
/** Lo que se ve con «reducir movimiento»: el libro abierto, sin una página a medio pasar. */
const INSTANTE = 6;

/** Por encima de esto, en milisegundos por cuadro, se baja la resolución; o se deja quieto. */
const LENTO = 28;
const INSOPORTABLE = 90;
const MUESTRA = 40;

/** Lo que cambia al bajar la primera pantalla: las páginas que pasan y cuánto se entra en el libro. */
const PAGINAS_AL_BAJAR = 3;
const ENTRADA = { sube: 2, acerca: 1.8, mira: -0.35 };

const COLORES = {
  uPapel: '--fondo',
  uTinta: '--texto',
  uLuz: '--luz',
  uPliego: '--hoja',
  uTapas: '--tapa',
  uParte1: '--parte-1',
  uParte2: '--parte-2',
  uParte3: '--parte-3',
  uParte4: '--parte-4',
} as const satisfies Partial<Record<keyof Comunes, string>>;

/** Lee los colores ya resueltos para el tema que se está viendo. */
function leerColores(lienzo: HTMLCanvasElement, comunes: Comunes) {
  for (const [uniforme, variable] of Object.entries(COLORES)) {
    lienzo.style.color = `var(${variable})`;
    const color: Color = comunes[uniforme as keyof typeof COLORES].value;
    color.set(getComputedStyle(lienzo).color);
  }
  lienzo.style.color = '';
}

/** La zona despejada, en píxeles del lienzo: lo que ocupa el contenido y todo lo que hay encima. */
function claroDe(elementos: Element[], lienzo: DOMRect) {
  const cajas = elementos.map((e) => e.getBoundingClientRect());
  return {
    izquierda: Math.min(...cajas.map((c) => c.left)) - lienzo.left - AIRE.lados,
    derecha: Math.max(...cajas.map((c) => c.right)) - lienzo.left + AIRE.lados,
    abajo: Math.max(...cajas.map((c) => c.bottom)) - lienzo.top + AIRE.abajo,
  };
}

/**
 * Dibuja el fondo de la portada: el libro abierto del que se desprenden letras que van
 * a encender los numerales. Se retira al abortar la señal; sin WebGL no hace nada.
 */
export async function montar(
  lienzo: HTMLCanvasElement,
  contenido: Element[],
  senal: AbortSignal,
): Promise<void> {
  const abierto = abrirPintor(lienzo);
  if (!abierto) return;
  const { pintor, cadencia } = abierto;
  await cargarLetras();
  if (senal.aborted) return pintor.dispose();

  const escena = new Scene();
  const camara = new PerspectiveCamera(APERTURA, 1, 1, 40);
  const comunes = crearComunes();

  const { textura, letras } = imprimirPaginas();
  const signos = muestrarioDeLetras(letras.map((l) => l.signo));
  const numerales = muestrarioDeNumerales(INDICE.flatMap((p) => p.capitulos.map((c) => c.desde)));
  const libro = crearLibro(comunes, textura);
  const red = crearRed(comunes, numerales);
  const vuelo = crearVuelo(comunes, letras, signos);
  const luz = crearLuz(comunes);
  escena.add(luz.objeto, libro.grupo, red.grupo, vuelo.objeto);

  let densidad = abierto.densidad;
  let demasiadoLento = false;
  let pedido = 0;
  let antes = 0;
  let energia = 0;
  /** Cuánto se ha bajado de la primera pantalla, de 0 a 1; lo sigue con suavidad. */
  let bajado = 0;
  let aLaVista = true;
  const puntero = { x: 0, y: 0 };

  const pintar = () => {
    libro.mover(comunes.uReloj.value + bajado * PAGINAS_AL_BAJAR * TURNO);
    pintor.render(escena, camara);
  };

  const componer = () => {
    const caja = lienzo.getBoundingClientRect();
    const { width: ancho, height: alto } = caja;
    const mitad = Math.tan((APERTURA * Math.PI) / 360) * LEJOS;
    const pixel = (2 * mitad) / alto;
    const claro = claroDe(contenido, caja);
    comunes.uClaro.value.set(claro.izquierda, alto - claro.abajo, claro.derecha, alto * 2);
    const vista: Vista = {
      ancho: mitad * (ancho / alto),
      alto: mitad,
      hueco: {
        izquierda: (claro.izquierda - ancho / 2) * pixel,
        derecha: (claro.derecha - ancho / 2) * pixel,
        arriba: mitad * 2,
        abajo: (alto / 2 - claro.abajo) * pixel,
      },
    };
    pintor.setPixelRatio(densidad);
    pintor.setSize(ancho, alto, false);
    comunes.uDensidad.value = densidad;
    comunes.uPixel.value = pixel;
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();

    // En pantallas pequeñas hay menos de todo: el libro y la red se siguen leyendo de un vistazo.
    const superficie = vista.ancho * vista.alto;
    const lugar = colocarLibro(vista);
    const nodos = repartirNodos(vista, lugar, Math.round(18 + superficie * 2.2));
    libro.colocar(lugar);
    luz.colocar(lugar);
    red.poner(nodos, enlazar(nodos, vista.hueco));
    vuelo.poner(nodos, lugar, vista.hueco, Math.round(34 + superficie * 3));
  };

  const cambiarDensidad = (nueva: number) => {
    densidad = nueva;
    comunes.uDensidad.value = nueva;
    pintor.setPixelRatio(nueva);
  };

  // Si el equipo no da para tanto, primero se ve con menos detalle y luego se queda quieto.
  // Cuando bajar el detalle no mejora nada, lo lento no es el dibujo: se deja como estaba.
  let cuadros = 0;
  let gastado = 0;
  let anterior: { media: number; densidad: number } | null = null;
  let vigilando = true;
  const vigilar = (ms: number) => {
    if (!vigilando || ms > 500) return;
    gastado += ms;
    if (++cuadros < MUESTRA) return;
    const media = gastado / cuadros;
    cuadros = 0;
    gastado = 0;
    if (anterior && media > anterior.media * 0.88) {
      cambiarDensidad(anterior.densidad);
      vigilando = false;
      demasiadoLento = media > INSOPORTABLE;
    } else if (media > LENTO && densidad > DENSIDAD_MINIMA) {
      anterior = { media, densidad };
      cambiarDensidad(Math.max(DENSIDAD_MINIMA, densidad * 0.7));
    } else {
      vigilando = media > LENTO;
      demasiadoLento = media > INSOPORTABLE;
    }
  };

  // Al bajar, la mirada se acerca y se asoma al libro, y la red queda atrás.
  const mira = { x: 0, y: 0 };
  const mirarDesde = (x: number, y: number) => {
    mira.x = x;
    mira.y = y;
    const { sube, acerca, mira: abajo } = ENTRADA;
    camara.position.set(x, y + bajado * sube, LEJOS - bajado * acerca);
    camara.lookAt(0, bajado * abajo, 0);
  };
  const metaDelScroll = () => {
    const { top, height } = lienzo.getBoundingClientRect();
    return bajadaDeLaPortada(top, height);
  };

  const cuadro = (ahora: number) => {
    pedido = requestAnimationFrame(cuadro);
    const ms = ahora - antes;
    if (ms < cadencia) return;
    antes = ahora;
    vigilar(ms);
    const paso = Math.min(ms / 1000, 0.05);
    energia *= Math.exp(-paso * 0.9);
    const { uReloj, uEnergia } = comunes;
    uEnergia.value += (energia - uEnergia.value) * Math.min(1, paso * 5);
    uReloj.value += paso * (1 + uEnergia.value * 1.8);
    // La cámara se mece despacio y, donde hay ratón, lo sigue un poco: así se nota la profundidad.
    const vaiven = uReloj.value * 0.16;
    const { x, y } = mira;
    const suave = Math.min(1, paso * 2.2);
    bajado += (metaDelScroll() - bajado) * Math.min(1, paso * 7);
    mirarDesde(
      x + (Math.sin(vaiven) * 0.32 + puntero.x * 0.45 - x) * suave,
      y + (Math.sin(vaiven * 1.7) * 0.14 + puntero.y * 0.24 - y) * suave,
    );
    pintar();
    if (demasiadoLento) atender();
  };

  /** Pone en marcha la escena o la detiene, según lo que se vea y lo que la persona prefiera. */
  const atender = () => {
    cancelAnimationFrame(pedido);
    if (estaQuieto()) {
      comunes.uReloj.value = INSTANTE;
      comunes.uEnergia.value = 0;
      bajado = 0;
      mirarDesde(0, 0);
      pintar();
    }
    const enMarcha = aLaVista && !estaQuieto() && !demasiadoLento;
    lienzo.toggleAttribute('data-animado', enMarcha);
    if (!enMarcha) return;
    antes = performance.now();
    pedido = requestAnimationFrame(cuadro);
  };

  const recomponer = () => {
    componer();
    pintar();
  };

  mirarDesde(0, 0);
  leerColores(lienzo, comunes);
  recomponer();
  atender();
  lienzo.dataset.listo = '';

  const opciones = { signal: senal, passive: true };
  const tamano = new ResizeObserver(recomponer);
  tamano.observe(lienzo);
  // Al bajar a leer, la escena se detiene: ni distrae ni gasta batería.
  const presencia = new IntersectionObserver(([entrada]) => {
    aLaVista = entrada?.isIntersecting ?? true;
    atender();
  });
  presencia.observe(lienzo);
  const dejarDeAtender = alCambiarMovimiento(atender);
  // Escribir en la barra anima la escena: las letras corren y los enlaces se encienden.
  document.querySelector('.portada')?.addEventListener(
    'input',
    () => {
      energia = Math.min(1, energia + 0.35);
    },
    opciones,
  );
  // Bajar también la anima: las letras corren hacia sus numerales mientras se mueve la página.
  let alto = window.scrollY;
  window.addEventListener(
    'scroll',
    () => {
      const recorrido = Math.abs(window.scrollY - alto) / window.innerHeight;
      alto = window.scrollY;
      energia = Math.min(1, energia + recorrido * 1.4);
    },
    opciones,
  );
  window.addEventListener(
    'pointermove',
    ({ clientX, clientY, pointerType }) => {
      if (pointerType !== 'mouse') return;
      puntero.x = (clientX / window.innerWidth) * 2 - 1;
      puntero.y = 1 - (clientY / window.innerHeight) * 2;
    },
    opciones,
  );
  const dejarDeSeguir = alCambiarTema(() => {
    leerColores(lienzo, comunes);
    pintar();
  });

  senal.addEventListener('abort', () => {
    cancelAnimationFrame(pedido);
    tamano.disconnect();
    presencia.disconnect();
    dejarDeSeguir();
    dejarDeAtender();
    escena.traverse((objeto) => {
      const { geometry, material } = objeto as { geometry?: BufferGeometry; material?: Material };
      geometry?.dispose();
      material?.dispose();
    });
    for (const t of [textura, signos.textura, numerales.textura]) t.dispose();
    pintor.dispose();
    pintor.forceContextLoss();
  });
}
