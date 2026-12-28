import { expect, it } from 'vitest';
import { TOTAL_NUMERALES } from '../../src/dominio/catecismo.ts';
import { INDICE } from '../../src/web/indice.ts';

it('el índice avanza en orden, sin solaparse y hasta el final del libro', () => {
  const capitulos = INDICE.flatMap((p) => p.capitulos);
  capitulos.forEach((c, i) => {
    expect(c.hasta).toBeGreaterThan(c.desde);
    expect(c.desde).toBeGreaterThan(capitulos[i - 1]?.hasta ?? 0);
  });
  expect(capitulos.at(-1)?.hasta).toBe(TOTAL_NUMERALES);
});
