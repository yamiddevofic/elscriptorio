import { describe, expect, it } from 'vitest';
import type { NumeralVista } from '../../src/web/consultas.ts';
import { porTemas } from '../../src/web/temas-de-lectura.ts';

const n = (numero: number, epigrafe: string | null, pagina = 'a'): NumeralVista => ({
  numero,
  parte: 3,
  titulo: 'La ley moral',
  epigrafe,
  previo: null,
  texto: null,
  fragmento: null,
  pagina,
});
const resumen = (numerales: NumeralVista[]) =>
  porTemas(numerales).map((t) => [t.titulo, t.desde, t.hasta]);

describe('los numerales de una lectura, por temas', () => {
  it('juntan los vecinos del mismo tema', () => {
    expect(resumen([n(1, 'La ley'), n(2, 'La ley'), n(3, null), n(4, 'La ley')])).toEqual([
      ['La ley', 1, 2],
      ['La ley moral', 3, 3],
      ['La ley', 4, 4],
    ]);
  });
  it('separan lo que está en otra página oficial, para no enlazar a la que no es', () => {
    expect(resumen([n(1, 'La ley', 'a'), n(2, 'La ley', 'b')])).toHaveLength(2);
  });
  it('el resumen dice de qué lo es', () => {
    expect(resumen([n(1, 'Resumen')])).toEqual([['En resumen: La ley moral', 1, 1]]);
  });
});
