import { Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { type Comunes, DESPEJE } from './comunes.ts';
import type { Libro } from './plano.ts';

/** La claridad que sale del libro: «et lux in tenebris lucet» (Jn 1, 5). */
export function crearLuz(comunes: Comunes) {
  const material = new ShaderMaterial({
    uniforms: comunes,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vLugar;
      void main() {
        vLugar = position.xy * 2.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${DESPEJE}
      uniform float uReloj;
      uniform float uEnergia;
      uniform vec3 uLuz;
      varying vec2 vLugar;
      void main() {
        float caida = pow(max(0.0, 1.0 - length(vLugar)), 1.8);
        float latido = 0.9 + 0.1 * sin(uReloj * 0.7);
        gl_FragColor = vec4(uLuz, caida * latido * (0.72 + uEnergia * 0.28) * despeje(180.0));
      }
    `,
  });
  const malla = new Mesh(new PlaneGeometry(1, 1), material);
  malla.frustumCulled = false;
  return {
    objeto: malla,
    colocar({ ancho, y }: Libro) {
      malla.position.set(0, y + ancho * 0.45, -2.2);
      malla.scale.set(ancho * 4.6, ancho * 2.7, 1);
    },
  };
}
