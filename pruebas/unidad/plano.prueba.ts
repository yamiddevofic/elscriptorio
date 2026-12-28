import { describe, expect, it } from 'vitest';
import { colocarLibro, enlazar, repartirNodos, type Vista } from '../../src/web/escena/plano.ts';

/** Pantallas de teléfono, tableta y escritorio, con el título y la barra en su sitio. */
function vista(proporcion: number): Vista {
  const ancho = 3 * proporcion;
  const mitad = Math.min(ancho * 1.05, 2.4);
  return {
    ancho,
    alto: 3,
    hueco: { izquierda: -mitad, derecha: mitad, arriba: 6, abajo: 0.2 },
  };
}

const PANTALLAS = [0.46, 0.75, 1.33, 1.78, 2.4];

const componer = (proporcion: number) => {
  const pantalla = vista(proporcion);
  const libro = colocarLibro(pantalla);
  const nodos = repartirNodos(
    pantalla,
    libro,
    Math.round(18 + pantalla.ancho * pantalla.alto * 2.2),
  );
  return { pantalla, libro, nodos, enlaces: enlazar(nodos, pantalla.hueco) };
};

describe('tamaño del libro', () => {
  it('deja margen lateral en móvil y limita el tamaño en escritorio', () => {
    const movil = vista(0.5);
    const escritorio = vista(2);
    expect(colocarLibro(movil).ancho / movil.ancho).toBeCloseTo(0.64);
    expect(colocarLibro(escritorio).ancho).toBeLessThanOrEqual(escritorio.alto * 0.78);
  });

  it('cambia de tamaño gradualmente al girar la pantalla', () => {
    const antes = colocarLibro(vista(0.99));
    const despues = colocarLibro(vista(1.01));
    expect(Math.abs(antes.ancho - despues.ancho)).toBeLessThan(0.1);
  });

  it.each(PANTALLAS)('queda debajo de la barra con proporción %s', (proporcion) => {
    const { pantalla, libro } = componer(proporcion);
    expect(libro.y).toBeLessThan(pantalla.hueco.abajo);
  });
});

describe('red alrededor del título', () => {
  it.each(PANTALLAS)('no entra en la zona del título y la barra (%s)', (proporcion) => {
    const { pantalla, nodos, enlaces } = componer(proporcion);
    const { izquierda, derecha, abajo } = pantalla.hueco;
    const entra = (x: number, y: number) => x > izquierda && x < derecha && y > abajo;
    expect(nodos.length).toBeGreaterThanOrEqual(6);
    expect(nodos.filter(({ x, y }) => entra(x, y))).toEqual([]);
    for (const [i, j] of enlaces) {
      const [a, b] = [nodos[i], nodos[j]];
      if (!a || !b) throw new Error('Un enlace apunta a un nodo que no existe.');
      expect(entra((a.x + b.x) / 2, (a.y + b.y) / 2)).toBe(false);
    }
  });

  it.each(PANTALLAS)(
    'los numerales siguen el orden del libro, sin repetirse (%s)',
    (proporcion) => {
      const numerales = componer(proporcion).nodos.flatMap(({ numeral }) => numeral ?? []);
      expect(numerales.length).toBeGreaterThan(0);
      expect(numerales).toEqual([...new Set(numerales)].sort((a, b) => a - b));
    },
  );

  it('la misma pantalla da siempre el mismo dibujo', () => {
    expect(componer(1.78)).toEqual(componer(1.78));
  });
});
