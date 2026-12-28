import { expect, it } from 'vitest';
import { avanceDelGrabado } from '../../src/web/escena/avance.ts';

it.each([650, 844, 1080])('el grabado se compone mientras sube, en %i px de alto', (alto) => {
  expect(avanceDelGrabado(alto * 1.25, alto)).toBe(0);
  expect(avanceDelGrabado(alto * 0.66, alto)).toBeCloseTo(0.5);
  // Con su título arriba de la pantalla ya está completo.
  expect(avanceDelGrabado(alto * 0.2, alto)).toBe(1);
});
