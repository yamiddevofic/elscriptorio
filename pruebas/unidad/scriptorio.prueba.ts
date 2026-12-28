import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { catecismoAntiguo } from '../../src/conocimiento/catecismos-antiguos.ts';
import { TOTAL_NUMERALES } from '../../src/dominio/catecismo.ts';
import { leerTramo } from '../../src/dominio/cita.ts';
import { MAX_RANGO } from '../../src/dominio/intencion.ts';
import { crearHoja } from '../../src/web/escena/hoja.ts';
import {
  APERTURA,
  encuadrar,
  LIBRO,
  type Medidas,
  mirar,
  sobreElMuro,
  sobreLaMesa,
} from '../../src/web/escena/mirada.ts';
import { libroDeLaMesa } from '../../src/web/pliegos.ts';

const PANTALLAS = [
  { ancho: 1440, alto: 900, claro: 400, pie: 830 },
  { ancho: 1024, alto: 768, claro: 370, pie: 700 },
  { ancho: 1920, alto: 1080, claro: 430, pie: 1000 },
  { ancho: 390, alto: 844, claro: 420, pie: 726 },
  { ancho: 844, alto: 390, claro: 230, pie: 320 },
];
const QUIETO = { x: 0, y: 0 };
/** Dónde está cada vista en esa pantalla, y cuánto se está en ella. */
const lugar = (medidas: Medidas, mesa = 0, libro = 0) => ({
  vistas: {
    sala: encuadrar(medidas),
    mesa: encuadrar(medidas, 'mesa'),
    libro: encuadrar(medidas, 'libro'),
  },
  mesa,
  libro,
});

/** En qué píxel de la pantalla se ve un punto de la escena. */
function pixel(
  punto: Vector3,
  medidas: (typeof PANTALLAS)[number],
  scroll: number,
  donde = lugar(medidas),
) {
  const camara = new PerspectiveCamera(APERTURA, 1, 0.05, 80);
  mirar(camara, donde, medidas, scroll, QUIETO);
  camara.updateMatrixWorld();
  const { x, y } = punto.clone().project(camara);
  return { x: ((x + 1) / 2) * medidas.ancho, y: ((1 - y) / 2) * medidas.alto };
}

describe.each(PANTALLAS)('en $ancho × $alto', (medidas) => {
  it('el libro queda entero bajo la barra y dentro de la pantalla', () => {
    const { caja } = encuadrar(medidas);
    expect(caja.arriba).toBeGreaterThanOrEqual(medidas.claro);
    expect(caja.izquierda).toBeGreaterThanOrEqual(0);
    expect(caja.derecha).toBeLessThanOrEqual(medidas.ancho);
    expect(caja.izquierda + caja.derecha).toBeCloseTo(medidas.ancho);
    // Y la cámara lo pone donde se calculó: el centro del libro cae dentro de su caja.
    const centro = pixel(new Vector3(0, LIBRO.alto, 0), medidas, 0);
    expect(centro.y).toBeGreaterThan(caja.arriba);
    expect(centro.y).toBeLessThan(caja.abajo);
  });

  it('de cerca el libro crece y sigue a la vista', () => {
    const lejos = encuadrar(medidas).caja;
    const ancho = (c: typeof lejos) => c.derecha - c.izquierda;
    const mesa = encuadrar(medidas, 'mesa').caja;
    const libro = encuadrar(medidas, 'libro').caja;
    expect(ancho(mesa)).toBeGreaterThan(ancho(lejos));
    expect(libro.izquierda).toBeGreaterThanOrEqual(0);
    expect(libro.derecha).toBeLessThanOrEqual(medidas.ancho);
    // La cámara va adonde se calculó: el lomo cae donde dice la caja.
    const { x, y } = pixel(new Vector3(0, LIBRO.alto, 0), medidas, 0, lugar(medidas, 1, 1));
    expect(y).toBeGreaterThan(libro.arriba);
    expect(y).toBeLessThan(libro.abajo);
    const lomo = medidas.ancho < 700 ? libro.izquierda : medidas.ancho / 2;
    // Las páginas se abomban: el lomo queda algo más hondo que las esquinas.
    expect(Math.abs(x - lomo)).toBeLessThan(12);
  });

  it('sabe qué punto del muro se ve en cada píxel', () => {
    const [px, py, fondo] = [medidas.ancho * 0.7, medidas.alto * 0.1, -3];
    const { x, y } = sobreElMuro(px, py, fondo, encuadrar(medidas), medidas);
    const vuelta = pixel(new Vector3(x, y, fondo), medidas, 0);
    expect(vuelta.x).toBeCloseTo(px, 1);
    expect(vuelta.y).toBeCloseTo(py, 1);
  });

  it('al dejar atrás la portada, la mesa avanza lo mismo que la página', () => {
    const { alto, ancho } = medidas;
    // Un punto de la página, apoyado en la mesa.
    const punto = new Vector3(0, 0, sobreLaMesa(alto * 1.4 - alto / 2, alto));
    for (const scroll of [alto, alto * 1.2, alto * 2]) {
      const { x, y } = pixel(punto, medidas, scroll);
      expect(x).toBeCloseTo(ancho / 2, 1);
      expect(y).toBeCloseTo(alto * 1.4 - scroll, 1);
    }
  });
});

describe('la hoja', () => {
  const puntas = (giro: number, resto = {}) => {
    const { frente, poner } = crearHoja();
    poner({ giro, ...resto });
    const lugares = frente.getAttribute('position');
    return Array.from({ length: lugares.count }, (_, i) => [lugares.getX(i), lugares.getY(i)]);
  };
  it('descansa a la derecha, y al pasarla, a la izquierda', () => {
    expect(Math.min(...puntas(0).map(([x]) => x ?? 0))).toBeCloseTo(0);
    expect(Math.max(...puntas(0).map(([x]) => x ?? 0))).toBeGreaterThan(LIBRO.ancho * 0.8);
    expect(Math.max(...puntas(1).map(([x]) => x ?? 0))).toBeCloseTo(0);
    expect(Math.min(...puntas(1).map(([x]) => x ?? 0))).toBeLessThan(-LIBRO.ancho * 0.8);
  });
  it('a mitad de camino se levanta', () => {
    const alta = (giro: number) => Math.max(...puntas(giro).map(([, y]) => y ?? 0));
    expect(alta(0.5)).toBeGreaterThan(alta(0) * 2);
  });
  it('por mucho que se combe, no atraviesa el libro', () => {
    for (const curva of [-1, 1])
      for (let giro = 0; giro <= 1; giro += 0.05) {
        const derecha = puntas(0);
        for (const [i, [, y]] of puntas(giro, { curva }).entries())
          expect(y ?? -1).toBeGreaterThanOrEqual((derecha[i]?.[1] ?? 0) - 1e-6);
      }
  });
  it('la esquina se despega sin mover el resto', () => {
    const [tendida, despegada] = [puntas(0), puntas(0, { esquina: 1 })];
    // El primer punto es el de arriba junto al lomo; el último, la esquina de abajo.
    expect(despegada[0]).toEqual(tendida[0]);
    expect(despegada.at(-1)?.[1] ?? 0).toBeGreaterThan((tendida.at(-1)?.[1] ?? 0) + 0.1);
  });
});

describe('el libro de la mesa', () => {
  it('lleva a las cuatro partes y a todos sus capítulos, por tramos que se pueden abrir', () => {
    const { pliegos } = libroDeLaMesa(null);
    expect(pliegos).toHaveLength(5);
    for (const { ruta, detalle } of pliegos.flatMap((p) => p.entradas)) {
      const leido = leerTramo(ruta.replace('/catecismo/', ''));
      expect(leido, ruta).not.toBeNull();
      const { desde, hasta } = leido ?? { desde: 0, hasta: 0 };
      expect(detalle.startsWith(`${desde}`), detalle).toBe(true);
      expect(hasta - desde).toBeLessThan(MAX_RANGO);
      expect(hasta).toBeLessThanOrEqual(TOTAL_NUMERALES);
    }
  });

  it('en público es el catecismo antiguo, con todas sus secciones', () => {
    const astete = catecismoAntiguo('astete');
    if (!astete) throw new Error('Falta el catecismo de Astete.');
    const { pliegos, titulo } = libroDeLaMesa(astete);
    expect(titulo).toBe(astete.titulo);
    expect(pliegos.flatMap((p) => p.entradas.map((e) => e.titulo))).toEqual(
      astete.secciones.map((s) => s.titulo),
    );
  });
});
