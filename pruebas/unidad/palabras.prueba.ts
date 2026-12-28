import { describe, expect, it } from 'vitest';
import { raiz, sinTildes, terminos } from '../../src/dominio/palabras.ts';

describe('terminos', () => {
  it('quita tildes, repeticiones y palabras sin valor', () => {
    expect(terminos('¿Qué enseña la Iglesia sobre la oración y la Oración?')).toEqual(['oracion']);
  });
  it('conserva una palabra común cuando es lo único que se busca', () => {
    expect(terminos('Iglesia')).toEqual(['iglesia']);
  });
  it('no deja pasar la sintaxis del índice de búsqueda', () => {
    expect(terminos('"pan" OR (vino* NEAR agua)')).toEqual(['pan', 'or', 'vino', 'near', 'agua']);
  });
  it('se queda vacío si no hay palabras', () => {
    expect(terminos('¿? …')).toEqual([]);
  });
});

describe('raiz', () => {
  it.each([
    ['bautizamos', 'bautismo'],
    ['bautizar', 'bautismal'],
    ['pecados', 'pecador'],
    ['niños', 'niño'],
    ['perdonar', 'perdón'],
    ['oraciones', 'oración'],
    ['misericordia', 'misericordioso'],
  ])('«%s» encuentra «%s»', (buscada, hallada) => {
    expect(sinTildes(hallada).startsWith(raiz(sinTildes(buscada)))).toBe(true);
  });
  it('no confunde «esperanza» con «espera»', () => {
    expect('espera'.startsWith(raiz('esperanza'))).toBe(false);
  });
  it('deja intactas las palabras cortas', () => {
    expect(['amor', 'fe', 'misa'].map(raiz)).toEqual(['amor', 'fe', 'misa']);
  });
});
