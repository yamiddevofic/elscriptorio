import { Color, Vector4 } from 'three';

/** Lo que comparten todos los sombreadores: el tiempo, la energía y los colores del tema. */
export function crearComunes() {
  return {
    uReloj: { value: 0 },
    /** De 0 a 1: sube mientras la persona escribe. */
    uEnergia: { value: 0 },
    /** Lo que mide un píxel de pantalla en la escena, a la distancia del título. */
    uPixel: { value: 0.01 },
    /** Píxeles del lienzo por cada píxel de pantalla. */
    uDensidad: { value: 1 },
    /** Zona del título y la barra, en píxeles desde abajo: izquierda, abajo, derecha y arriba. */
    uClaro: { value: new Vector4() },
    uPapel: { value: new Color() },
    uTinta: { value: new Color() },
    uLuz: { value: new Color() },
    uPliego: { value: new Color() },
    uTapas: { value: new Color() },
    uParte1: { value: new Color() },
    uParte2: { value: new Color() },
    uParte3: { value: new Color() },
    uParte4: { value: new Color() },
  };
}

export type Comunes = ReturnType<typeof crearComunes>;

/** Color de cada parte del Catecismo, el mismo que en el resto de la aplicación. */
export const COLOR_DE_PARTE = /* glsl */ `
  uniform vec3 uParte1;
  uniform vec3 uParte2;
  uniform vec3 uParte3;
  uniform vec3 uParte4;
  vec3 colorDeParte(float parte) {
    if (parte < 1.5) return uParte1;
    if (parte < 2.5) return uParte2;
    if (parte < 3.5) return uParte3;
    return uParte4;
  }
`;

/** Aquí no se dibuja nada: es donde se leen el título, el lema y la barra. */
export const DESPEJE = /* glsl */ `
  uniform vec4 uClaro;
  uniform float uDensidad;
  float despeje(float borde) {
    vec2 p = gl_FragCoord.xy / uDensidad;
    vec2 d = max(uClaro.xy - p, p - uClaro.zw);
    return smoothstep(0.0, borde, length(max(d, 0.0)));
  }
`;

/** Los nodos flotan. Letras, enlaces y numerales usan la misma cuenta para no separarse. */
export const DERIVA = /* glsl */ `
  uniform float uReloj;
  vec3 deriva(vec3 nodo, float semilla) {
    float f = semilla * 6.2831853;
    return nodo + vec3(
      sin(uReloj * 0.23 + f) * 0.07,
      sin(uReloj * 0.31 + f * 2.3) * 0.08,
      sin(uReloj * 0.19 + f * 3.1) * 0.12
    );
  }
`;
