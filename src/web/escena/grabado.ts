import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  Color,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector4,
} from 'three';
import { avanzaSuave } from '../desplazamiento.ts';
import { alCambiarMovimiento, estaQuieto } from '../movimiento.ts';
import { alCambiarTema } from '../tema.ts';
import { avanceDelGrabado } from './avance.ts';
import { azar } from './azar.ts';
import { abrirPintor } from './pintor.ts';
import { leerTinta } from './semitono.ts';
import { cargarLetras, LETRAS_DEL_LIBRO, muestrarioDeLetras } from './tinta.ts';

/** Cuántas letras componen el grabado, como mucho, y lo que ocupa cada una, en píxeles. */
const LETRAS = 12_000;
const CELDA = { minima: 4.2, maxima: 8 };
/** Aire alrededor del título y del texto, donde no se dibuja nada, y bajo el grabado. */
const AIRE = 14;
/** Franja de arriba, sobre el libro, en que las letras van apareciendo. */
const SALIDA = 150;

const VERTICES = /* glsl */ `
  uniform vec2 uMedida;
  uniform float uAvance;
  uniform float uReloj;
  uniform float uDensidad;
  uniform float uCelda;
  attribute vec2 aOrigen;
  attribute vec4 aDatos; // turno, celda del muestrario, tinta y semilla
  varying float vCasilla;
  varying float vAlfa;
  varying float vGiro;

  void main() {
    float t = clamp((uAvance - aDatos.x * 0.5) / 0.36, 0.0, 1.0);
    float llega = t * t * (3.0 - 2.0 * t);
    float azar = aDatos.w * 6.2831853;

    // Cae del libro casi a plomo, se abre y se posa en su sitio desde arriba.
    vec2 a = aOrigen + vec2(sin(azar) * 60.0, uMedida.y * 0.22);
    vec2 b = vec2(position.x + cos(azar) * 90.0, position.y - uMedida.y * 0.2);
    float q = 1.0 - llega;
    vec2 lugar = q*q*q*aOrigen + 3.0*q*q*llega*a + 3.0*q*llega*llega*b + llega*llega*llega*position.xy;
    float suelta = sin(3.14159265 * llega);
    lugar += vec2(sin(uReloj * 0.9 + azar * 3.0), cos(uReloj * 0.7 + azar * 5.0)) * 9.0 * suelta;

    vCasilla = aDatos.y;
    vGiro = (sin(azar * 7.0) * 1.6 + sin(uReloj * 0.6 + azar) * 0.4) * q;
    // En vuelo se leen; ya puestas, su tamaño y su tinta hacen la sombra del grabado.
    float puesta = uCelda * (0.9 + 1.5 * aDatos.z);
    gl_PointSize = mix(10.0 + 9.0 * fract(aDatos.w * 7.0), puesta, llega) * uDensidad;
    vAlfa = smoothstep(0.0, 0.12, t) * mix(0.15 + 0.5 * fract(aDatos.w * 13.0), 0.12 + 0.88 * aDatos.z, llega)
      * (1.0 - smoothstep(0.88, 1.0, uAvance));
    gl_Position = vec4(lugar.x / uMedida.x * 2.0 - 1.0, 1.0 - lugar.y / uMedida.y * 2.0, 0.0, 1.0);
  }
`;

const FRAGMENTOS = /* glsl */ `
  uniform sampler2D uSignos;
  uniform vec2 uRejilla;
  uniform vec2 uMedida;
  uniform float uDensidad;
  uniform vec3 uTinta;
  uniform vec4 uTextos[2]; // izquierda, arriba, derecha y abajo
  varying float vCasilla;
  varying float vAlfa;
  varying float vGiro;

  float lejosDe(vec4 caja, vec2 p) {
    return smoothstep(0.0, 28.0, length(max(max(caja.xy - p, p - caja.zw), 0.0)));
  }

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    c = mat2(cos(vGiro), sin(vGiro), -sin(vGiro), cos(vGiro)) * c;
    if (max(abs(c.x), abs(c.y)) > 0.5) discard;
    vec2 casilla = vec2(mod(vCasilla, uRejilla.x), floor(vCasilla / uRejilla.x));
    float letra = texture2D(uSignos, (casilla + c + 0.5) / uRejilla).r;
    vec2 p = vec2(gl_FragCoord.x, uMedida.y * uDensidad - gl_FragCoord.y) / uDensidad;
    float alfa = letra * vAlfa * smoothstep(0.0, ${SALIDA.toFixed(1)}, p.y);
    alfa *= lejosDe(uTextos[0], p) * lejosDe(uTextos[1], p);
    if (alfa < 0.01) discard;
    gl_FragColor = vec4(uTinta, alfa);
  }
`;

/**
 * Al bajar por la página, las letras que caen del libro de la portada componen el grabado.
 * El avance lo marca el scroll, en los dos sentidos. La imagen de verdad está siempre debajo:
 * sin WebGL, o con el movimiento detenido, es lo único que se ve.
 */
export async function montarGrabado(
  lienzo: HTMLCanvasElement,
  imagen: HTMLImageElement,
  textos: [Element, Element],
  senal: AbortSignal,
): Promise<void> {
  const abierto = abrirPintor(lienzo);
  if (!abierto) return;
  const { pintor, densidad, cadencia } = abierto;
  if (!imagen.complete)
    await new Promise<void>((listo) => {
      imagen.addEventListener('load', () => listo(), { once: true, signal: senal });
      senal.addEventListener('abort', () => listo(), { once: true });
    });
  await cargarLetras();
  if (senal.aborted || !imagen.naturalWidth) return pintor.dispose();

  const signos = muestrarioDeLetras([...LETRAS_DEL_LIBRO]);
  const uniforms = {
    uMedida: { value: new Vector2(1, 1) },
    uAvance: { value: 0 },
    uReloj: { value: 0 },
    uDensidad: { value: densidad },
    uCelda: { value: CELDA.minima },
    uTinta: { value: new Color() },
    uSignos: { value: signos.textura },
    uRejilla: { value: new Vector2(signos.columnas, signos.filas) },
    uTextos: { value: [new Vector4(), new Vector4()] },
  };
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    vertexShader: VERTICES,
    fragmentShader: FRAGMENTOS,
  });
  const letras = new Points(new BufferGeometry(), material);
  letras.frustumCulled = false;
  const escena = new Scene().add(letras);
  const camara = new Camera();
  pintor.setPixelRatio(densidad);

  const componer = () => {
    const estilo = getComputedStyle(lienzo);
    uniforms.uTinta.value.set(estilo.color);
    const enOscuro = uniforms.uTinta.value.getHSL({ h: 0, s: 0, l: 0 }).l > 0.5;
    const cuadro = imagen.getBoundingClientRect();
    // Al salir de la portada la imagen se queda sin tamaño un momento antes de retirar esto.
    if (!cuadro.width || !cuadro.height) return;
    const caja = lienzo.getBoundingClientRect();
    const alto = cuadro.bottom - caja.top + AIRE;
    lienzo.style.height = `${alto}px`;
    pintor.setSize(caja.width, alto, false);
    uniforms.uMedida.value.set(caja.width, alto);
    textos.forEach((texto, i) => {
      const { left, top, right, bottom } = texto.getBoundingClientRect();
      uniforms.uTextos.value[i]?.set(
        left - caja.left - AIRE,
        top - caja.top - AIRE,
        right - caja.left + AIRE,
        bottom - caja.top + AIRE,
      );
    });

    const celda = Math.min(
      CELDA.maxima,
      Math.max(CELDA.minima, Math.sqrt((cuadro.width * cuadro.height) / LETRAS)),
    );
    uniforms.uCelda.value = celda;
    const columnas = Math.floor(cuadro.width / celda);
    const filas = Math.floor(cuadro.height / celda);
    const tintaEn = leerTinta(imagen, columnas, filas, enOscuro);
    if (!tintaEn) return;
    const sortear = azar(1514);
    const mitadDelLibro = Math.min(caja.width * 0.36, 300);
    const sitios: number[] = [];
    const origenes: number[] = [];
    const datos: number[] = [];
    for (let i = 0; i < columnas * filas; i++) {
      const tinta = tintaEn(i);
      if (tinta < 0.03) continue;
      const fila = Math.floor(i / columnas);
      sitios.push(
        cuadro.left - caja.left + ((i % columnas) + 0.5) * celda,
        cuadro.top - caja.top + (fila + 0.5) * celda,
        0,
      );
      origenes.push(caja.width / 2 + (sortear() * 2 - 1) * mitadDelLibro, sortear() * SALIDA);
      // Se escribe de arriba abajo, y las letras siguen el orden del texto.
      const signo = LETRAS_DEL_LIBRO.charAt(i % LETRAS_DEL_LIBRO.length);
      datos.push(0.72 * (fila / filas) + 0.28 * sortear(), signos.lugar(signo), tinta, sortear());
    }
    const atributo = (valores: number[], medida: number) =>
      new BufferAttribute(new Float32Array(valores), medida);
    letras.geometry.dispose();
    letras.geometry = new BufferGeometry()
      .setAttribute('position', atributo(sitios, 3))
      .setAttribute('aOrigen', atributo(origenes, 2))
      .setAttribute('aDatos', atributo(datos, 4));
  };

  const avanceDelScroll = () =>
    avanceDelGrabado(imagen.getBoundingClientRect().top, window.innerHeight);

  // Si ya se estaba viendo cuando esto carga, no se borra: se compone al volver a pasar.
  let esperando = avanceDelScroll() > 0.1;
  let pedido = 0;
  let antes = 0;

  const mostrar = (avance: number) => {
    uniforms.uAvance.value = avance;
    const visible = Math.min(1, Math.max(0, (avance - 0.8) / 0.2));
    imagen.style.opacity = visible === 1 ? '' : String(visible);
    lienzo.toggleAttribute('data-animado', avance > 0 && avance < 1);
    pintor.render(escena, camara);
  };

  const cuadro = (ahora: number) => {
    pedido = requestAnimationFrame(cuadro);
    const ms = ahora - antes;
    if (ms < cadencia) return;
    antes = ahora;
    const paso = Math.min(ms / 1000, 0.05);
    const meta = avanceDelScroll();
    const actual = uniforms.uAvance.value;
    const cerca = Math.abs(meta - actual) < 0.002;
    uniforms.uReloj.value += paso;
    // Con la rueda, la página ya avanza suavizada: hacerlo dos veces dejaría atrás las letras.
    const ritmo = avanzaSuave() ? 18 : 7;
    mostrar(cerca ? meta : actual + (meta - actual) * Math.min(1, paso * ritmo));
    // Sin letras en el aire no hay nada que mover hasta el próximo scroll.
    if (cerca && (meta === 0 || meta === 1)) {
      cancelAnimationFrame(pedido);
      pedido = 0;
    }
  };

  const atender = () => {
    if (estaQuieto()) {
      cancelAnimationFrame(pedido);
      pedido = 0;
      mostrar(1);
      esperando = true;
      return;
    }
    if (esperando && avanceDelScroll() > 0) return;
    if (esperando) {
      esperando = false;
      mostrar(0);
    }
    if (pedido) return;
    antes = performance.now();
    pedido = requestAnimationFrame(cuadro);
  };

  const recomponer = () => {
    componer();
    mostrar(uniforms.uAvance.value);
  };

  componer();
  mostrar(esperando ? 1 : 0);
  atender();
  lienzo.dataset.listo = '';

  const opciones = { signal: senal, passive: true };
  window.addEventListener('scroll', atender, opciones);
  const tamano = new ResizeObserver(recomponer);
  tamano.observe(imagen);
  for (const texto of textos) tamano.observe(texto);
  const dejarDeAtender = alCambiarMovimiento(atender);
  const dejarDeSeguir = alCambiarTema(recomponer);

  senal.addEventListener('abort', () => {
    cancelAnimationFrame(pedido);
    tamano.disconnect();
    dejarDeAtender();
    dejarDeSeguir();
    letras.geometry.dispose();
    material.dispose();
    signos.textura.dispose();
    pintor.dispose();
    pintor.forceContextLoss();
  });
}
