import {
  BufferAttribute,
  BufferGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LineSegments,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector2,
} from 'three';
import { COLOR_DE_PARTE, type Comunes, DERIVA, DESPEJE } from './comunes.ts';
import type { Nodo } from './plano.ts';
import type { Muestrario } from './tinta.ts';

const atributo = (valores: number[], medida: number) =>
  new BufferAttribute(new Float32Array(valores), medida);
const porCopia = (valores: number[], medida: number) =>
  new InstancedBufferAttribute(new Float32Array(valores), medida);

const lugar = (n: Nodo) => [n.x, n.y, n.z];

function crearEnlaces(comunes: Comunes) {
  const material = new ShaderMaterial({
    uniforms: comunes,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      ${DERIVA}
      ${COLOR_DE_PARTE}
      attribute vec4 aDatos; // semilla del nodo, parte, extremo y semilla del enlace
      varying vec3 vColor;
      varying float vTramo;
      varying float vSemilla;
      void main() {
        vColor = colorDeParte(aDatos.y);
        vTramo = aDatos.z;
        vSemilla = aDatos.w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(deriva(position, aDatos.x), 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${DESPEJE}
      uniform float uReloj;
      uniform float uEnergia;
      uniform vec3 uTinta;
      varying vec3 vColor;
      varying float vTramo;
      varying float vSemilla;
      void main() {
        // Un destello recorre el enlace de vez en cuando; al escribir, casi siempre.
        float cabeza = fract(uReloj * 0.16 + vSemilla) * mix(5.0, 1.6, uEnergia) - 0.2;
        float destello = exp(-pow((vTramo - cabeza) / 0.16, 2.0));
        gl_FragColor = vec4(mix(uTinta, vColor, min(1.0, destello * 3.0)), (0.17 + destello * 0.75) * despeje(36.0));
      }
    `,
  });
  const trazos = new LineSegments(new BufferGeometry(), material);
  trazos.frustumCulled = false;
  return {
    objeto: trazos,
    poner(nodos: Nodo[], enlaces: [number, number][]) {
      const extremos = enlaces.flatMap(([a, b], i) =>
        [nodos[a], nodos[b]].flatMap((n, extremo) =>
          n ? [{ n, extremo, semilla: (i * 0.618) % 1 }] : [],
        ),
      );
      trazos.geometry.dispose();
      trazos.geometry = new BufferGeometry()
        .setAttribute(
          'position',
          atributo(
            extremos.flatMap(({ n }) => lugar(n)),
            3,
          ),
        )
        .setAttribute(
          'aDatos',
          atributo(
            extremos.flatMap(({ n, extremo, semilla }) => [n.semilla, n.parte, extremo, semilla]),
            4,
          ),
        );
    },
  };
}

function crearPuntos(comunes: Comunes) {
  const material = new ShaderMaterial({
    uniforms: comunes,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      ${DERIVA}
      ${COLOR_DE_PARTE}
      uniform float uEnergia;
      uniform float uDensidad;
      attribute vec2 aDatos; // semilla y parte
      varying vec3 vColor;
      varying float vBrillo;
      void main() {
        vColor = colorDeParte(aDatos.y);
        float pulso = 0.5 + 0.5 * sin(uReloj * 0.9 + aDatos.x * 40.0);
        vBrillo = 0.12 + 0.16 * pulso + uEnergia * 0.25;
        gl_PointSize = (15.0 + 9.0 * aDatos.x) * uDensidad;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(deriva(position, aDatos.x), 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${DESPEJE}
      varying vec3 vColor;
      varying float vBrillo;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float suave = fwidth(r);
        float nucleo = 1.0 - smoothstep(0.24 - suave, 0.24 + suave, r);
        float halo = pow(max(0.0, 1.0 - r), 2.0) * vBrillo;
        gl_FragColor = vec4(vColor, max(nucleo * 0.9, halo) * despeje(36.0));
      }
    `,
  });
  const puntos = new Points(new BufferGeometry(), material);
  puntos.frustumCulled = false;
  return {
    objeto: puntos,
    poner(nodos: Nodo[]) {
      const sinRotulo = nodos.filter((n) => n.numeral === null);
      puntos.geometry.dispose();
      puntos.geometry = new BufferGeometry()
        .setAttribute('position', atributo(sinRotulo.flatMap(lugar), 3))
        .setAttribute(
          'aDatos',
          atributo(
            sinRotulo.flatMap((n) => [n.semilla, n.parte]),
            2,
          ),
        );
    },
  };
}

/** Los numerales se ven como las citas de una respuesta: la cifra sobre un fondo de su color. */
function crearRotulos(comunes: Comunes, { textura, columnas, filas, lugar: celda }: Muestrario) {
  const material = new ShaderMaterial({
    uniforms: {
      ...comunes,
      uRotulos: { value: textura },
      uRejilla: { value: new Vector2(columnas, filas) },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      ${DERIVA}
      ${COLOR_DE_PARTE}
      uniform float uPixel;
      uniform vec2 uRejilla;
      attribute vec3 aNodo;
      attribute vec3 aDatos; // semilla, parte y celda
      varying vec2 vCara;
      varying vec2 vCelda;
      varying vec3 vColor;
      void main() {
        vCara = position.xy;
        vec2 enCelda = vec2(position.x + 0.5, 0.5 - position.y);
        vec2 casilla = vec2(mod(aDatos.z, uRejilla.x), floor(aDatos.z / uRejilla.x));
        vCelda = (casilla + enCelda) / uRejilla;
        vColor = colorDeParte(aDatos.y);
        vec4 centro = modelViewMatrix * vec4(deriva(aNodo, aDatos.x), 1.0);
        centro.xy += position.xy * vec2(46.0, 23.0) * uPixel;
        gl_Position = projectionMatrix * centro;
      }
    `,
    fragmentShader: /* glsl */ `
      ${DESPEJE}
      uniform sampler2D uRotulos;
      uniform vec3 uPapel;
      uniform float uEnergia;
      varying vec2 vCara;
      varying vec2 vCelda;
      varying vec3 vColor;
      void main() {
        vec2 d = abs(vCara * vec2(46.0, 23.0)) - vec2(23.0, 11.5) + 6.0;
        float fuera = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 6.0;
        float placa = 1.0 - smoothstep(-1.0, 0.2, fuera);
        float cifra = texture2D(uRotulos, vCelda).r;
        vec3 color = mix(mix(uPapel, vColor, 0.14 + uEnergia * 0.12), vColor, cifra);
        gl_FragColor = vec4(color, placa * despeje(36.0));
      }
    `,
  });
  const malla = new Mesh(new InstancedBufferGeometry(), material);
  malla.frustumCulled = false;
  return {
    objeto: malla,
    poner(nodos: Nodo[]) {
      const rotulados = nodos.filter((n) => n.numeral !== null);
      malla.geometry.dispose();
      const geometria = new InstancedBufferGeometry();
      const cara = new PlaneGeometry(1, 1);
      geometria.index = cara.index;
      geometria.setAttribute('position', cara.getAttribute('position'));
      geometria.setAttribute('aNodo', porCopia(rotulados.flatMap(lugar), 3));
      geometria.setAttribute(
        'aDatos',
        porCopia(
          rotulados.flatMap((n) => [n.semilla, n.parte, celda(String(n.numeral))]),
          3,
        ),
      );
      geometria.instanceCount = rotulados.length;
      malla.geometry = geometria;
    },
  };
}

export function crearRed(comunes: Comunes, numerales: Muestrario) {
  const grupo = new Group();
  const enlaces = crearEnlaces(comunes);
  const puntos = crearPuntos(comunes);
  const rotulos = crearRotulos(comunes, numerales);
  [enlaces, puntos, rotulos].forEach(({ objeto }, i) => {
    objeto.renderOrder = i + 1;
    grupo.add(objeto);
  });
  return {
    grupo,
    poner(nodos: Nodo[], pares: [number, number][]) {
      enlaces.poner(nodos, pares);
      puntos.poner(nodos);
      rotulos.poner(nodos);
    },
  };
}
