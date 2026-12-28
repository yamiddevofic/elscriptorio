import {
  type BufferGeometry,
  type Material,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from 'three';
import { alDesplazar, avanzaSuave } from '../desplazamiento.ts';
import { alCambiarMovimiento, estaQuieto } from '../movimiento.ts';
import type { LibroDeLaMesa } from '../pliegos.ts';
import { alCambiarTema, esOscuro } from '../tema.ts';
import { alEntrar } from '../umbral.ts';
import { crearCatecismo } from './catecismo.ts';
import { abrirImprenta } from './imprenta.ts';
import { type Cosa, crearMesa } from './mesa.ts';
import { APERTURA, encuadrar, LIBRO, mirar, POR_PIXEL, sobreLaMesa } from './mirada.ts';
import { abrirPintor, DENSIDAD_MINIMA } from './pintor.ts';

/** Por encima de esto, en milisegundos por cuadro, se baja la resolución; o se deja quieto. */
const LENTO = 30;
const INSOPORTABLE = 90;
/** Cuánto se aguanta así, en milisegundos, antes de renunciar al movimiento. */
const PACIENCIA = 4000;
const MUESTRA = 40;
/** En reposo basta con media cadencia: el polvo y la vela no piden más. */
const EN_REPOSO = 33;
/** Lo que dura entrar en el libro, en segundos. */
const ENTRAR = 1.05;
/** Bajando esto, en pantallas, ya no queda a la vista nada que dé sombra sobre la mesa. */
const LEJOS = 1.15;
/** En una página más estrecha que esto, un renglón no se acierta con el dedo. */
const PAGINA_TOCABLE = 240;
/** A qué altura sobre la mesa pasa la mano, y lo más deprisa que cuenta, en medidas de la escena. */
const MANO = { alto: 0.55, rapida: 9 };
/** Desde aquí hacia fuera, señalar la página le despega la esquina. */
const JUNTO_AL_BORDE = 0.62;
/** Lo que hay que mover el puntero para que sea arrastrar y no tocar. */
const ARRASTRE = 7;

export interface Encargo {
  libro: LibroDeLaMesa;
  /** Lo que se lee sobre la pared: el libro va debajo. */
  contenido: Element[];
  /** Las hojas de la página, para que parezcan apoyadas en la mesa. */
  hojas: () => Element[];
  rotulo: HTMLElement;
  nombres: Partial<Record<Cosa, string>>;
  ir(ruta: string): void;
  tocar(cosa: Cosa): void;
}

/** Lo que React puede pedirle a la escena. */
export interface Scriptorio {
  pasar(paso: 1 | -1): void;
}

/**
 * El scriptorio de la portada: una mesa larga con el Catecismo abierto. Al bajar, la mirada se alza y
 * la mesa sigue bajo la página. Se retira al abortar la señal; sin WebGL devuelve nulo.
 */
export async function montar(
  lienzo: HTMLCanvasElement,
  encargo: Encargo,
  senal: AbortSignal,
): Promise<Scriptorio | null> {
  const abierto = abrirPintor(lienzo);
  if (!abierto) return null;
  const { pintor, cadencia } = abierto;
  const conTarjeta = cadencia === 0;
  pintor.outputColorSpace = SRGBColorSpace;
  pintor.shadowMap.enabled = true;
  pintor.shadowMap.type = PCFShadowMap;
  // La sombra solo se rehace cuando se mueve algo que la da, o la llama.
  pintor.shadowMap.autoUpdate = false;

  const detalle = conTarjeta ? 1 : 0.5;
  const [mesa, imprenta] = await Promise.all([
    crearMesa(detalle, () => repintar()),
    abrirImprenta(encargo.libro, detalle),
  ]);
  if (senal.aborted) {
    pintor.dispose();
    return null;
  }
  const escena = new Scene();
  const camara = new PerspectiveCamera(APERTURA, 1, 0.05, 80);
  const catecismo = crearCatecismo(imprenta, encargo.libro.pliegos.length);
  catecismo.grupo.position.y = LIBRO.alto;
  catecismo.grupo.rotation.x = LIBRO.inclinacion;
  escena.add(mesa.grupo, catecismo.grupo);

  const raiz = document.documentElement;
  const main = lienzo.closest('main') ?? document.body;
  const { rotulo } = encargo;
  let densidad = abierto.densidad;
  let medidas = { ancho: 1, alto: 1, claro: 0, pie: 0 };
  let encuadre = encuadrar({ ancho: 1000, alto: 700, claro: 300, pie: 640 });
  let reloj = 6;
  let energia = 0;
  let entrada = 0;
  let entrando = false;
  let pedido = 0;
  let antes = 0;
  let ultimoGesto = 0;
  let demasiadoLento = false;
  const balanceo = { x: 0, y: 0 };
  const puntero = { x: 0, y: 0 };

  /** Quieta porque la persona lo prefiere o porque el equipo no da para más. */
  const detenida = () => estaQuieto() || demasiadoLento;
  const scrollDeAhora = () => (detenida() ? 0 : window.scrollY);
  let pintado = { cuadro: -1, scroll: -1 };
  const pintar = () => {
    // Lenis y el navegador avisan del mismo movimiento: con dibujarlo una vez por cuadro basta.
    const este = { cuadro: Number(document.timeline.currentTime), scroll: window.scrollY };
    if (este.cuadro === pintado.cuadro && este.scroll === pintado.scroll) return;
    pintado = este;
    mirar(camara, encuadre, medidas, scrollDeAhora(), balanceo, entrada);
    pintor.render(escena, camara);
  };
  const repintar = () => {
    pintado = { cuadro: -1, scroll: -1 };
    pintar();
  };
  const rehacerSombras = () => {
    pintor.shadowMap.needsUpdate = true;
  };

  /** Las hojas de la página dejan otra debajo, y las plumas van en los márgenes. */
  const repartir = () => {
    const { ancho, alto } = medidas;
    const lugarDe = (x: number, y: number) => ({
      x: (x - ancho / 2) * POR_PIXEL,
      z: sobreLaMesa(y - alto / 2, alto),
    });
    const cajas = encargo.hojas().map((e) => {
      const { left, top, width, height } = e.getBoundingClientRect();
      return { izquierda: left, arriba: top + window.scrollY, ancho: width, largo: height };
    });
    const debajo = cajas.map((c) => ({
      ...lugarDe(c.izquierda + c.ancho / 2, c.arriba + c.largo / 2),
      ancho: c.ancho * POR_PIXEL,
      largo: c.largo * POR_PIXEL,
    }));
    const primera = cajas[0];
    const margen = primera ? ancho - primera.izquierda - primera.ancho : 0;
    const plumas =
      primera && margen > 150
        ? [
            {
              ...lugarDe(ancho - margen * 0.42, primera.arriba + primera.largo * 0.62),
              giro: 1.25,
            },
          ]
        : [];
    mesa.repartir(debajo, plumas);
  };

  const componer = () => {
    const { clientWidth: ancho, clientHeight: alto } = lienzo;
    if (!ancho || !alto) return;
    const cajas = encargo.contenido.map((e) => e.getBoundingClientRect());
    const claro = Math.max(0, ...cajas.map((c) => c.bottom + window.scrollY));
    const pie = document.querySelector('.portada-pie')?.getBoundingClientRect();
    const estrecha = ancho / alto < 0.95;
    medidas = {
      ancho,
      alto,
      claro,
      pie: estrecha || !pie ? alto * 0.86 : pie.top + window.scrollY + 8,
    };
    encuadre = encuadrar(medidas);
    pintor.setPixelRatio(densidad);
    pintor.setSize(ancho, alto, false);
    mesa.disponer(estrecha, encuadre.fondo);
    mesa.ambientar(esOscuro());
    repartir();
    const { izquierda, derecha, arriba, abajo } = encuadre.caja;
    for (const [nombre, valor] of Object.entries({ izquierda, derecha, arriba, abajo }))
      main.style.setProperty(`--libro-${nombre}`, `${Math.round(valor)}px`);
    rehacerSombras();
  };

  // Si el equipo no da para tanto, primero se ve con menos detalle y luego se queda quieto.
  let cuadros = 0;
  let gastado = 0;
  let previa: { media: number; densidad: number } | null = null;
  let vigilando = true;
  let malRato = 0;
  /** Sin tarjeta gráfica dibuja el procesador, que hace falta para otras cosas: se renuncia pronto. */
  const vigilarLoPeor = (ms: number) => {
    // Un salto suelto no es lentitud: es la pestaña que vuelve o el equipo que atiende otra cosa.
    if (ms > 500) return;
    malRato = ms > INSOPORTABLE ? malRato + ms : 0;
    if (malRato < PACIENCIA) return;
    malRato = 0;
    if (densidad > DENSIDAD_MINIMA) {
      densidad = DENSIDAD_MINIMA;
      pintor.setPixelRatio(densidad);
    } else demasiadoLento = true;
  };
  const vigilar = (ms: number) => {
    if (!vigilando || ms > 500) return;
    gastado += ms;
    if (++cuadros < MUESTRA) return;
    const media = gastado / cuadros;
    cuadros = 0;
    gastado = 0;
    if (previa && media > previa.media * 0.88) {
      densidad = previa.densidad;
      vigilando = false;
      demasiadoLento = media > INSOPORTABLE;
    } else if (media > LENTO && densidad > DENSIDAD_MINIMA) {
      previa = { media, densidad };
      densidad = Math.max(DENSIDAD_MINIMA, densidad * 0.7);
    } else {
      vigilando = media > LENTO;
      demasiadoLento = media > INSOPORTABLE;
    }
    pintor.setPixelRatio(densidad);
  };

  const enLaPortada = () => window.scrollY < medidas.alto;
  const cuadro = (ahora: number) => {
    pedido = requestAnimationFrame(cuadro);
    const ms = ahora - antes;
    const activa = entrando || ahora - ultimoGesto < 900;
    // Lo que se vigila es el dibujo seguido; en reposo se espera a propósito.
    if (ms < Math.max(cadencia, activa ? 0 : EN_REPOSO)) return;
    antes = ahora;
    if (!entrando) vigilarLoPeor(ms);
    if (activa && !entrando) vigilar(ms);
    const paso = Math.min(ms / 1000, 0.06);
    reloj += paso * (1 + energia);
    energia *= Math.exp(-paso * 1.1);
    const suave = Math.min(1, paso * 2.6);
    balanceo.x += (puntero.x * 0.055 + Math.sin(reloj * 0.17) * 0.012 - balanceo.x) * suave;
    balanceo.y += (puntero.y * 0.025 + Math.sin(reloj * 0.23) * 0.006 - balanceo.y) * suave;
    const pasa = catecismo.mover(paso);
    if (pasa) ultimoGesto = ahora;
    const aire = catecismo.aire();
    if (aire) mesa.soplar(aire.de, aire.velocidad);
    if (entrando) entrada = Math.min(1, entrada + paso / ENTRAR);
    if (mesa.respirar(paso, reloj, energia) || pasa) rehacerSombras();
    // Mientras Lenis mueve la página, dibuja su aviso.
    if (!avanzaSuave()) pintar();
    if (!demasiadoLento) return;
    // Un dibujo fijo se hace una vez: puede tener todo el detalle.
    densidad = Math.min(window.devicePixelRatio, 1.5);
    componer();
    atender();
  };

  /** Pone en marcha la escena o la detiene, según lo que se vea y lo que la persona prefiera. */
  const atender = () => {
    cancelAnimationFrame(pedido);
    const quieto = detenida();
    // Con movimiento, la mesa acompaña a la página; sin él, es un dibujo fijo en la portada.
    raiz.toggleAttribute('data-mesa', !quieto);
    if (quieto) {
      balanceo.x = 0;
      balanceo.y = 0;
      catecismo.detener();
      mesa.asentar();
      rehacerSombras();
    }
    const enMarcha = !quieto && !document.hidden && enLaPortada();
    lienzo.toggleAttribute('data-animado', enMarcha);
    // Es el último dibujo hasta que algo cambie: no se puede dar por hecho con el de este mismo cuadro.
    if (!enMarcha) return repintar();
    antes = performance.now();
    pedido = requestAnimationFrame(cuadro);
  };

  let ancho = 0;
  const recomponer = () => {
    componer();
    repintar();
  };

  const rayo = new Raycaster();
  const punta = new Vector2();
  type Tocado =
    | { que: 'pagina'; lado: 'izquierda' | 'derecha'; x: number; y: number }
    | { que: 'cosa'; cosa: Cosa };
  const loQueHayEn = (x: number, y: number): Tocado | null => {
    punta.set((x / medidas.ancho) * 2 - 1, 1 - (y / medidas.alto) * 2);
    rayo.setFromCamera(punta, camara);
    const [pagina] = rayo.intersectObjects(catecismo.paginas, false);
    if (pagina?.uv) {
      const lado = pagina.object.name === 'izquierda' ? 'izquierda' : 'derecha';
      return { que: 'pagina', lado, ...catecismo.enPagina(lado, pagina.uv) };
    }
    for (const [cosa, objeto] of Object.entries(mesa.cosas) as [Cosa, (typeof mesa.cosas)[Cosa]][])
      if (encargo.nombres[cosa] && objeto.visible && rayo.intersectObject(objeto, true).length > 0)
        return { que: 'cosa', cosa };
    return null;
  };

  const anchoDePagina = () => (encuadre.caja.derecha - encuadre.caja.izquierda) / 2;
  const entradaEn = (t: Tocado | null) => {
    if (t?.que !== 'pagina' || anchoDePagina() < PAGINA_TOCABLE) return null;
    const renglon = catecismo.renglonEn(t.lado, t.y);
    const suya = renglon && encargo.libro.pliegos[catecismo.actual()]?.entradas[renglon.entrada];
    return suya ? { renglon, entrada: suya } : null;
  };

  /** Si el puntero está sobre la escena y no sobre algo de la página. */
  const esDeLaEscena = (e: Event) =>
    e.target instanceof Element &&
    enLaPortada() &&
    !entrando &&
    !!e.target.closest('main') &&
    !e.target.closest('a, button, input, .barra, .presentacion, h1, .lema');

  /** Dónde pasa la mano sobre la mesa, para que mueva el aire y lo que encuentre. */
  const aLaAltura = new Plane(new Vector3(0, 1, 0), -MANO.alto);
  const [aqui, alli] = [new Vector3(), new Vector3()];
  let cuando = 0;
  const pasarLaMano = (x: number, y: number) => {
    if (detenida() || !enLaPortada()) return;
    punta.set((x / medidas.ancho) * 2 - 1, 1 - (y / medidas.alto) * 2);
    rayo.setFromCamera(punta, camara);
    if (!rayo.ray.intersectPlane(aLaAltura, aqui)) return;
    const [ahora, antes] = [performance.now(), cuando];
    cuando = ahora;
    const v = aqui.clone().sub(alli);
    alli.copy(aqui);
    // Si hace rato que no se movía, no se sabe a qué velocidad venía.
    if (ahora - antes > 90) return;
    v.multiplyScalar(1000 / Math.max(6, ahora - antes)).clampLength(0, MANO.rapida);
    mesa.soplar([aqui.x, aqui.y, aqui.z], [v.x, 0, v.z]);
  };

  const decir = (texto: string, x: number, y: number) => {
    rotulo.textContent = texto;
    rotulo.toggleAttribute('data-visible', !!texto);
    rotulo.style.translate = `${Math.round(x)}px ${Math.round(y)}px`;
  };
  const senalar = (x: number, y: number, vale: boolean) => {
    const tocado = vale ? loQueHayEn(x, y) : null;
    const suya = entradaEn(tocado);
    catecismo.realzar(suya?.renglon ?? null);
    main.style.cursor = !tocado ? '' : tocado.que === 'cosa' || suya ? 'pointer' : 'grab';
    if (tocado?.que === 'cosa') decir(encargo.nombres[tocado.cosa] ?? '', x, y);
    else decir('', x, y);
    if (detenida()) return;
    mesa.senalar(tocado?.que === 'cosa' ? tocado.cosa : null);
    const [alBorde, lado] =
      tocado?.que !== 'pagina'
        ? [0, 0 as const]
        : tocado.lado === 'derecha'
          ? [tocado.x, 1 as const]
          : [1 - tocado.x, -1 as const];
    catecismo.asomar(alBorde > JUNTO_AL_BORDE ? lado : 0);
  };

  let mano: {
    x: number;
    y: number;
    paso: 1 | -1 | 0;
    tocado: Tocado;
    ultimo: number;
    prisa: number;
  } | null = null;
  const pasar = (paso: 1 | -1) => {
    if (!catecismo.tomar(paso, null)) return;
    ultimoGesto = performance.now();
    if (!lienzo.hasAttribute('data-animado')) atender();
  };
  /** A qué distancia del lomo cae el puntero, en anchos de página. */
  const desdeElLomo = (x: number) =>
    (x - (encuadre.caja.izquierda + encuadre.caja.derecha) / 2) / anchoDePagina();
  const abrirEn = (tocado: Tocado) => {
    if (tocado.que === 'cosa') return encargo.tocar(tocado.cosa);
    const suya = entradaEn(tocado);
    if (suya) return encargo.ir(suya.entrada.ruta);
    if (anchoDePagina() < PAGINA_TOCABLE) return encargo.ir(encargo.libro.ruta);
    pasar(tocado.lado === 'derecha' ? 1 : -1);
  };

  const opciones = { signal: senal, passive: true };
  window.addEventListener(
    'pointermove',
    (e) => {
      const { clientX: x, clientY: y } = e;
      if (e.pointerType === 'mouse') {
        puntero.x = (x / window.innerWidth) * 2 - 1;
        puntero.y = (y / window.innerHeight) * 2 - 1;
      }
      pasarLaMano(x, y);
      if (!mano) {
        if (e.pointerType === 'mouse') senalar(x, y, esDeLaEscena(e));
        return;
      }
      const dx = x - mano.x;
      if (!mano.paso && Math.abs(dx) > ARRASTRE && mano.tocado.que === 'pagina' && !detenida()) {
        const paso = dx < 0 ? 1 : -1;
        if (catecismo.tomar(paso, desdeElLomo(mano.x))) mano.paso = paso;
      }
      if (!mano.paso) return;
      ultimoGesto = performance.now();
      catecismo.llevar(desdeElLomo(x));
      mano.prisa = (x - mano.ultimo) / 14;
      mano.ultimo = x;
      main.style.cursor = 'grabbing';
    },
    opciones,
  );
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || !esDeLaEscena(e)) return;
      const { clientX: x, clientY: y } = e;
      const tocado = loQueHayEn(x, y);
      if (!tocado) return;
      mano = { x, y, paso: 0, tocado, ultimo: x, prisa: 0 };
      // Mientras se lleva una hoja no se selecciona el texto de alrededor.
      raiz.style.userSelect = 'none';
    },
    opciones,
  );
  const soltar = (e: PointerEvent, cancelado = false) => {
    if (!mano) return;
    const { paso, tocado, prisa, x, y } = mano;
    mano = null;
    raiz.style.userSelect = '';
    main.style.cursor = '';
    if (paso) catecismo.dejar(prisa);
    else if (!cancelado && Math.hypot(e.clientX - x, e.clientY - y) < ARRASTRE) abrirEn(tocado);
  };
  window.addEventListener('pointerup', (e) => soltar(e), opciones);
  window.addEventListener('pointercancel', (e) => soltar(e, true), opciones);
  // Escribir aviva el polvo: el lugar nota que hay alguien.
  document.querySelector('.portada')?.addEventListener(
    'input',
    () => {
      energia = Math.min(1.4, energia + 0.3);
      ultimoGesto = performance.now();
    },
    opciones,
  );
  let enPortada = true;
  alDesplazar(() => {
    if (detenida()) return;
    ultimoGesto = performance.now();
    main.toggleAttribute('data-lejos', window.scrollY > medidas.alto * 0.06);
    mesa.alejar(window.scrollY > medidas.alto * LEJOS);
    if (enLaPortada() !== enPortada) {
      enPortada = enLaPortada();
      atender();
    } else pintar();
  }, senal);
  document.addEventListener('visibilitychange', atender, opciones);

  const tamano = new ResizeObserver(() => {
    // En el teléfono la barra del navegador aparece y desaparece: eso no cambia la escena.
    if (lienzo.clientWidth === ancho && lienzo.clientHeight === medidas.alto) return repartir();
    ancho = lienzo.clientWidth;
    recomponer();
  });
  tamano.observe(lienzo);
  const contenido = document.querySelector('.presentacion');
  if (contenido) tamano.observe(contenido);

  const dejar = [
    alCambiarMovimiento(() => {
      recomponer();
      atender();
    }),
    alCambiarTema(() => {
      mesa.ambientar(esOscuro());
      if (detenida()) mesa.asentar();
      rehacerSombras();
      repintar();
    }),
    alEntrar({
      puede: () => !detenida() && enLaPortada(),
      async entrar() {
        entrando = true;
        senalar(0, 0, false);
        catecismo.correr();
        if (!lienzo.hasAttribute('data-animado')) atender();
        await new Promise((seguir) => setTimeout(seguir, ENTRAR * 1000));
        // El papel ya lo cubre todo: lo que queda de equipo es para la página que se está abriendo.
        cancelAnimationFrame(pedido);
      },
      salir() {
        entrando = false;
        entrada = 0;
        catecismo.salir();
        rehacerSombras();
        atender();
      },
    }),
  ];

  senal.addEventListener('abort', () => {
    cancelAnimationFrame(pedido);
    tamano.disconnect();
    for (const f of dejar) f();
    raiz.removeAttribute('data-mesa');
    main.removeAttribute('data-lejos');
    main.style.cursor = '';
    raiz.style.userSelect = '';
    escena.traverse((objeto) => {
      const { geometry, material } = objeto as { geometry?: BufferGeometry; material?: Material };
      geometry?.dispose();
      material?.dispose();
    });
    mesa.cerrar();
    imprenta.cerrar();
    catecismo.cerrar();
    pintor.dispose();
    pintor.forceContextLoss();
  });

  componer();
  await mesa.lista();
  // Se enseña cuando está todo: también las demás páginas del libro y el muro del otro tema. Así nada
  // aparece a trozos ni da un tirón la primera vez. Entre una y otra se deja respirar al navegador.
  const preparar = [() => imprenta.corrida(), () => imprenta.blanca()].concat(
    encargo.libro.pliegos.flatMap((_, n) => [
      () => imprenta.izquierda(n),
      () => imprenta.derecha(n),
    ]),
  );
  if (!senal.aborted) await mesa.adelantar();
  for (const imprimir of preparar) {
    if (senal.aborted) return null;
    pintor.initTexture(imprimir().textura);
    await new Promise((seguir) => setTimeout(seguir));
  }
  if (senal.aborted) return null;
  atender();
  lienzo.dataset.listo = '';
  return { pasar };
}
