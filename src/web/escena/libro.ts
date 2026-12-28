import {
  DoubleSide,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  Vector2,
} from 'three';
import type { Comunes } from './comunes.ts';
import { INCLINACION, type Libro } from './plano.ts';
import type { Letra } from './tinta.ts';

/** Curva de la hoja en reposo: se levanta junto al lomo y se tiende hacia el borde. */
const LOMO = 0.92;
const BORDE = -0.11;
const TENDIDA = 0.4;
const PASOS = 16;

const HOJAS = 5;
const GROSOR = 0.024;

/** Cada cuánto empieza a pasar una página y cuánto tarda, en segundos. */
export const TURNO = 11;
const PASAR = 4.2;

const VERTICES = /* glsl */ `
  uniform float uGiro;
  uniform float uAltura;
  uniform vec2 uHoja;
  uniform float uVuelo;
  varying vec2 vUv;
  varying float vAngulo;

  float reposo(float u) {
    return mix(${LOMO.toFixed(2)}, ${BORDE.toFixed(2)}, smoothstep(0.0, ${TENDIDA.toFixed(2)}, u));
  }

  // Al pasar la página, la esquina de abajo va por delante y el lomo llega el último.
  float angulo(float u, float v) {
    float retraso = (1.0 - u) * 0.72 + (1.0 - v) * 0.28;
    float t = clamp(uGiro * 1.5 - 0.5 * retraso, 0.0, 1.0);
    t = t * t * (3.0 - 2.0 * t);
    float a = reposo(u);
    return mix(a, 3.14159265 - a, t);
  }

  void main() {
    float u = position.x + 0.5;
    float v = position.y + 0.5;
    float paso = u * uVuelo / ${PASOS.toFixed(1)};
    vec2 p = vec2(0.0);
    for (int i = 0; i < ${PASOS}; i++) {
      float a = angulo((float(i) + 0.5) * paso, v);
      p += vec2(cos(a), sin(a)) * paso;
    }
    vUv = vec2(u, v);
    vAngulo = angulo(u, v);
    vec3 lugar = vec3(p.x * uHoja.x, p.y * uHoja.x + uAltura, (v - 0.5) * uHoja.y * uVuelo);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(lugar, 1.0);
  }
`;

const FRAGMENTOS = /* glsl */ `
  uniform sampler2D uTexto;
  uniform vec3 uPliego;
  uniform vec3 uTapas;
  uniform vec3 uTinta;
  uniform vec3 uParte1;
  uniform float uTapa;
  uniform float uImpresa;
  varying vec2 vUv;
  varying float vAngulo;

  void main() {
    // Mirada desde arriba, la cara de una hoja a la derecha es el reverso del plano.
    bool recto = !gl_FrontFacing;
    vec2 donde = vec2(recto ? 0.5 + vUv.x * 0.5 : 0.5 - vUv.x * 0.5, vUv.y);
    vec4 impreso = texture2D(uTexto, donde) * uImpresa;

    float luz = abs(dot(vec2(-sin(vAngulo), cos(vAngulo)), normalize(vec2(-0.45, 0.9))));
    float sombra = (1.0 - luz) * 0.2 + exp(-vUv.x * 11.0) * 0.16;
    vec3 color = uPliego * (1.0 - sombra * 0.9);
    color = mix(color, uTinta, impreso.r * 0.42);
    color = mix(color, uParte1, impreso.g * 0.92);

    vec2 grano = fwidth(vUv);
    vec3 lejos = vec3((1.0 - vUv.x) / grano.x, vUv.y / grano.y, (1.0 - vUv.y) / grano.y);
    float borde = 1.0 - smoothstep(0.4, 1.6, min(lejos.x, min(lejos.y, lejos.z)));
    color = mix(color, uTinta, borde * 0.7);

    gl_FragColor = vec4(mix(color, uTapas, uTapa), 1.0);
  }
`;

/** Avance de la página que se está pasando, de 0 a 1. */
export function giroEn(reloj: number) {
  const t = Math.min((reloj % TURNO) / PASAR, 1);
  return t * t * (3 - 2 * t);
}

/** Punto de la hoja en reposo donde está impresa una letra, en medidas del libro. */
function sobreLaHoja({ pagina, u, v }: Letra, { ancho, largo }: Libro) {
  let x = 0;
  let y = 0;
  const paso = u / PASOS;
  for (let i = 0; i < PASOS; i++) {
    const t = Math.min(((i + 0.5) * paso) / TENDIDA, 1);
    const a = LOMO + (BORDE - LOMO) * t * t * (3 - 2 * t);
    x += Math.cos(a) * paso;
    y += Math.sin(a) * paso;
  }
  return { x: (pagina === 0 ? -x : x) * ancho, y: y * ancho + 0.02, z: (v - 0.5) * largo };
}

/** El mismo punto en la escena, con el libro ya inclinado y en su sitio. */
export function origenDe(letra: Letra, libro: Libro): [number, number, number] {
  const { x, y, z } = sobreLaHoja(letra, libro);
  const [seno, coseno] = [Math.sin(INCLINACION), Math.cos(INCLINACION)];
  return [x, y * coseno - z * seno + libro.y, y * seno + z * coseno];
}

export function crearLibro(comunes: Comunes, texto: Texture) {
  const grupo = new Group();
  grupo.rotation.x = INCLINACION;
  const plano = new PlaneGeometry(1, 1, 40, 10);
  const uHoja = { value: new Vector2(1, 1) };
  const uTexto = { value: texto };

  // Las de encima se pintan antes: así no se gasta en las que quedan tapadas.
  const hoja = (orden: number, giro: number, altura: number, vuelo = 1, tapa = 0) => {
    const material = new ShaderMaterial({
      uniforms: {
        ...comunes,
        uHoja,
        uTexto,
        uGiro: { value: giro },
        uAltura: { value: altura },
        uVuelo: { value: vuelo },
        uTapa: { value: tapa },
        // De las hojas de abajo solo asoma el canto.
        uImpresa: { value: orden < 2 ? 1 : 0 },
      },
      vertexShader: VERTICES,
      fragmentShader: FRAGMENTOS,
      side: DoubleSide,
    });
    const malla = new Mesh(plano, material);
    // La forma la da el sombreador: el volumen del plano no sirve para descartarla.
    malla.frustumCulled = false;
    malla.renderOrder = orden;
    grupo.add(malla);
    return { malla, material };
  };

  for (const giro of [0, 1]) {
    for (let i = 0; i < HOJAS; i++) hoja(i + 1, giro, -i * GROSOR, 1 + i * 0.004);
    hoja(HOJAS + 1, giro, -HOJAS * GROSOR - 0.02, 1.045, 1);
  }
  const suelta = hoja(0, 0, 0.006);

  return {
    grupo,
    colocar({ ancho, largo, y }: Libro) {
      uHoja.value.set(ancho, largo);
      grupo.position.y = y;
    },
    mover(reloj: number) {
      const giro = giroEn(reloj);
      suelta.malla.visible = giro > 0 && giro < 1;
      suelta.material.uniforms.uGiro = { value: giro };
    },
  };
}
