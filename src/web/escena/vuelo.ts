import {
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
} from 'three';
import { azar } from './azar.ts';
import { COLOR_DE_PARTE, type Comunes, DERIVA, DESPEJE } from './comunes.ts';
import { origenDe } from './libro.ts';
import { INCLINACION, type Libro, type Nodo, type Rectangulo } from './plano.ts';
import { CELDA_EN_PAGINA, type Letra, type Muestrario } from './tinta.ts';

/** Lo que tarda una letra en ir de la página a su nodo, en segundos. */
const TRAYECTO = 17;

const VERTICES = /* glsl */ `
  ${DERIVA}
  ${COLOR_DE_PARTE}
  uniform vec2 uRejilla;
  uniform float uTamano;
  uniform float uPixel;
  uniform vec3 uTinta;
  attribute vec3 aOrigen;
  attribute vec3 aNodo;
  attribute vec4 aDatos; // semilla del nodo, parte, celda y semilla de la letra
  varying vec2 vCelda;
  varying vec3 vColor;
  varying float vAlfa;

  void main() {
    float p = fract(uReloj / ${TRAYECTO.toFixed(1)} + aDatos.w);
    vec3 fin = deriva(aNodo, aDatos.x);
    float t = mix(p, p * p * (3.0 - 2.0 * p), 0.45);

    // Sube recta desde el papel, se abre hacia los lados y llega al nodo desde abajo.
    vec3 a = aOrigen + vec3(0.0, 0.9, 0.5);
    vec3 b = vec3(fin.x, mix(aOrigen.y, fin.y, 0.45), fin.z + 0.5);
    float q = 1.0 - t;
    vec3 lugar = q*q*q*aOrigen + 3.0*q*q*t*a + 3.0*q*t*t*b + t*t*t*fin;
    float suelta = sin(3.14159265 * t);
    lugar.x += sin(uReloj * 0.5 + aDatos.w * 31.0) * 0.16 * suelta;
    lugar.y += sin(uReloj * 0.4 + aDatos.w * 57.0) * 0.12 * suelta;

    // Impresa en la hoja al principio; de cara a quien mira en cuanto se despega.
    float alza = smoothstep(0.02, 0.22, p);
    float giro = sin(uReloj * 0.35 + aDatos.w * 43.0) * 0.55 * alza;
    vec2 cara = mat2(cos(giro), sin(giro), -sin(giro), cos(giro)) * position.xy;
    float tamano = max(uTamano, 21.0 * uPixel) * mix(1.0, 0.55, smoothstep(0.55, 1.0, p));
    vec3 arriba = normalize(mix(
      vec3(0.0, ${Math.sin(INCLINACION).toFixed(4)}, ${(-Math.cos(INCLINACION)).toFixed(4)}),
      vec3(0.0, 1.0, 0.0),
      alza
    ));
    lugar += (vec3(cara.x, 0.0, 0.0) + arriba * cara.y) * tamano;

    vec2 enCelda = vec2(position.x + 0.5, 0.5 - position.y);
    vec2 casilla = vec2(mod(aDatos.z, uRejilla.x), floor(aDatos.z / uRejilla.x));
    vCelda = (casilla + enCelda) / uRejilla;
    vColor = mix(uTinta, colorDeParte(aDatos.y), smoothstep(0.12, 0.5, p));
    vAlfa = smoothstep(0.0, 0.05, p) * (1.0 - smoothstep(0.9, 1.0, p));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(lugar, 1.0);
  }
`;

const FRAGMENTOS = /* glsl */ `
  ${DESPEJE}
  uniform sampler2D uSignos;
  varying vec2 vCelda;
  varying vec3 vColor;
  varying float vAlfa;
  void main() {
    float tinta = texture2D(uSignos, vCelda).r * vAlfa * despeje(36.0);
    if (tinta < 0.01) discard;
    gl_FragColor = vec4(vColor, tinta * 0.85);
  }
`;

/** Las letras del libro que se despegan de la página y llegan a los nodos de la red. */
export function crearVuelo(comunes: Comunes, letras: Letra[], signos: Muestrario) {
  const uTamano = { value: 0.1 };
  const material = new ShaderMaterial({
    uniforms: {
      ...comunes,
      uTamano,
      uSignos: { value: signos.textura },
      uRejilla: { value: new Vector2(signos.columnas, signos.filas) },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: VERTICES,
    fragmentShader: FRAGMENTOS,
  });
  const malla = new Mesh(new InstancedBufferGeometry(), material);
  malla.frustumCulled = false;
  malla.renderOrder = 4;

  return {
    objeto: malla,
    poner(nodos: Nodo[], libro: Libro, hueco: Rectangulo, cuantas: number) {
      const sortear = azar(2865);
      // A los nodos que quedan encima del título solo se llegaría cruzándolo.
      const alcanzables = nodos.filter(
        (n) => n.y < hueco.abajo || n.x < hueco.izquierda || n.x > hueco.derecha,
      );
      const origenes: number[] = [];
      const destinos: number[] = [];
      const datos: number[] = [];
      for (let i = 0; i < cuantas; i++) {
        const letra = letras[Math.floor(sortear() * letras.length)];
        // Cada página alimenta su lado, y así las trayectorias no se cruzan en el centro.
        const deSuLado = alcanzables.filter((n) => n.x < 0 === (letra?.pagina === 0));
        const nodo = deSuLado[Math.floor(sortear() * deSuLado.length)];
        if (!letra || !nodo) continue;
        origenes.push(...origenDe(letra, libro));
        destinos.push(nodo.x, nodo.y, nodo.z);
        datos.push(nodo.semilla, nodo.parte, signos.lugar(letra.signo), sortear());
      }
      const cara = new PlaneGeometry(1, 1);
      const geometria = new InstancedBufferGeometry();
      geometria.index = cara.index;
      geometria.setAttribute('position', cara.getAttribute('position'));
      const copias = (valores: number[], medida: number) =>
        new InstancedBufferAttribute(new Float32Array(valores), medida);
      geometria.setAttribute('aOrigen', copias(origenes, 3));
      geometria.setAttribute('aNodo', copias(destinos, 3));
      geometria.setAttribute('aDatos', copias(datos, 4));
      geometria.instanceCount = datos.length / 4;
      malla.geometry.dispose();
      malla.geometry = geometria;
      uTamano.value = libro.ancho * CELDA_EN_PAGINA;
    },
  };
}
