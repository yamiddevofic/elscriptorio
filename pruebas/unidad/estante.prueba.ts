import { describe, expect, it } from 'vitest';
import { DOCUMENTOS } from '../../src/conocimiento/catalogo-fuentes.ts';
import {
  ANTIGUOS,
  coleccionDe,
  colocarEnEstante,
  enPreparacion,
  libroEn,
  OFICIALES,
} from '../../src/web/estante.ts';

const COLECCIONES = enPreparacion(
  ['escritura', 'historia', 'liturgia'].map((slug) => ({
    slug,
    nombre: slug,
    resumen: '',
    temas: [],
  })),
);
const OBRAS = [...ANTIGUOS, ...OFICIALES, ...COLECCIONES];

describe('el estante de la Biblioteca', () => {
  const { puestos, ancho } = colocarEnEstante(OBRAS);
  it('tiene todas las obras, en orden y sin que un libro atraviese a otro', () => {
    expect(puestos).toHaveLength(OBRAS.length);
    puestos.slice(1).forEach((p, i) => {
      const anterior = puestos[i];
      if (!anterior) throw new Error('Falta un libro.');
      const izquierda = p.x - (p.grosor / 2) * Math.cos(p.inclinado);
      expect(izquierda).toBeGreaterThanOrEqual(
        anterior.x + (anterior.grosor / 2) * Math.cos(anterior.inclinado),
      );
    });
  });
  it('queda centrado y no cambia de una visita a otra', () => {
    expect((puestos[0]?.x ?? 0) - (puestos[0]?.grosor ?? 0) / 2).toBeCloseTo(-ancho / 2);
    expect(colocarEnEstante(OBRAS)).toEqual({ puestos, ancho });
    expect(colocarEnEstante([])).toEqual({ puestos: [], ancho: 0 });
  });
  it('sabe qué libro se señala, también si está recostado', () => {
    puestos.forEach((p, i) => {
      for (const y of [0.1, p.alto - 0.1])
        expect(libroEn(puestos, p.x - y * Math.tan(p.inclinado), y)).toBe(i);
    });
    expect(libroEn(puestos, 0, 9)).toBeNull();
    expect(libroEn(puestos, 99, 1)).toBeNull();
  });
  it('cada documento toma el color de una colección que existe', () => {
    const conocidas = ['escritura', 'historia', 'liturgia', 'santos', 'arte', 'simbolos'];
    for (const d of DOCUMENTOS) expect(conocidas).toContain(coleccionDe(d));
  });
});
