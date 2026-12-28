import { describe, expect, it } from 'vitest';
import { avanceDelGrabado, bajadaDeLaPortada } from '../../src/web/escena/avance.ts';

describe('avance de las escenas con el scroll', () => {
  it('la portada va de 0, arriba del todo, a 1, cuando ya se fue', () => {
    expect(bajadaDeLaPortada(0, 650)).toBeCloseTo(0);
    expect(bajadaDeLaPortada(-325, 650)).toBeCloseTo(0.5);
    expect(bajadaDeLaPortada(-2000, 650)).toBe(1);
  });

  it.each([650, 844, 1080])('el grabado se compone mientras sube, en %i px de alto', (alto) => {
    expect(avanceDelGrabado(alto * 1.25, alto)).toBe(0);
    expect(avanceDelGrabado(alto * 0.66, alto)).toBeCloseTo(0.5);
    // Con su título arriba de la pantalla ya está completo.
    expect(avanceDelGrabado(alto * 0.2, alto)).toBe(1);
  });
});
