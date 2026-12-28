import { describe, expect, it, vi } from 'vitest';
import { crearOrientador, SEGURA } from '../../src/conocimiento/orientador.ts';
import type { Numeral } from '../../src/dominio/catecismo.ts';
import type { Termino } from '../../src/dominio/diccionario.ts';
import { NUMERALES } from '../ayudas.ts';

const termino = (nombre: string, ...numerales: number[]): Termino =>
  ({ termino: nombre, formas: [], numerales, clave: nombre }) as unknown as Termino;

function preparar({
  parecido = 0,
  cercano = 1,
  porPalabras = [] as number[],
  terminos = [] as Termino[],
  antiguo = null as null | { mismaPregunta(c: string): Numeral | null },
} = {}) {
  const de = (n: number) => NUMERALES[n - 1] as Numeral;
  const consultarSignificado = vi.fn(async () => (parecido ? { numero: cercano, parecido } : null));
  const orientador = crearOrientador({
    catecismo: {
      numeral: (n) => NUMERALES[n - 1],
      rango: (a, b) => NUMERALES.slice(a - 1, b),
      buscar: () => porPalabras.map(de),
    },
    buscador: { cercano: consultarSignificado, buscar: async () => [de(cercano)] },
    diccionario: {
      nombrados: (texto) => terminos.filter((t) => texto.includes(t.termino)),
      definicion: () => 'La definición.',
    },
    antiguo,
  });
  return { orientador, consultarSignificado };
}

describe('a quién le toca', () => {
  it('un número abre su numeral', async () => {
    const o = await preparar().orientador.orientar('numeral 2-4', false);
    expect(o).toMatchObject({ destino: 'texto', certeza: 1, hasta: 4 });
    expect(o.numeral?.numero).toBe(2);
  });

  it('un término entero responde sin consultar ningún modelo', async () => {
    const { orientador, consultarSignificado } = preparar({ terminos: [termino('fuente', 1)] });
    const o = await orientador.orientar('¿Qué es la fuente?', false);
    expect(o.destino).toBe('texto');
    expect(o.citas).toEqual([{ numero: 1, texto: 'La definición.' }]);
    expect(consultarSignificado).not.toHaveBeenCalled();
  });

  it('dos términos a la vez no son ninguno de los dos', async () => {
    const terminos = [termino('fuente', 1), termino('canción', 2)];
    const o = await preparar({ terminos }).orientador.orientar('fuente y canción', false);
    expect(o).toMatchObject({ destino: 'resultados', numeral: null });
  });

  it.each([
    'Compara la fuente y la canción',
    'Estoy triste, ¿voy a la fuente?',
    '¿Cómo le explico la fuente a mi hijo?',
    'quiero morirme',
    '¿Por qué adoran a la Virgen?',
  ])('«%s» es para Antonio aunque haya un texto parecido', async (pregunta) => {
    const { orientador } = preparar({ parecido: 0.9, porPalabras: [1] });
    expect(await orientador.orientar(pregunta, true)).toMatchObject({
      destino: 'antonio',
      numeral: null,
    });
  });
});

describe('cuánto de seguro es', () => {
  it('lo es si las palabras y el significado llevan al mismo sitio', async () => {
    const { orientador } = preparar({ parecido: 0.6, porPalabras: [1] });
    const o = await orientador.orientar('la fuente del jardín', true);
    expect(o.certeza).toBeGreaterThanOrEqual(SEGURA);
    expect(o.destino).toBe('texto');
  });
  it('si no coinciden, no se muestra nada', async () => {
    const { orientador } = preparar({ parecido: 0.6, porPalabras: [2] });
    expect(await orientador.orientar('la fuente del jardín', true)).toMatchObject({
      destino: 'resultados',
      numeral: null,
    });
  });
  it('a medias se enseña el lugar, pero sigue siendo una pregunta para Antonio', async () => {
    const { orientador } = preparar({ parecido: 0.5, porPalabras: [1] });
    const o = await orientador.orientar('¿Dónde está la fuente?', true);
    expect(o.destino).toBe('antonio');
    expect(o.numeral?.numero).toBe(1);
  });
});

it('en público solo cuenta el libro antiguo', async () => {
  const pasaje = NUMERALES[1] as Numeral;
  const mismaPregunta = (c: string) => (c.includes('canción') ? pasaje : null);
  const { orientador } = preparar({
    antiguo: { mismaPregunta },
    terminos: [termino('fuente', 1)],
  });
  expect((await orientador.orientar('¿Qué es la canción?', false)).numeral).toBe(pasaje);
  expect((await orientador.orientar('fuente', true)).numeral).toBeNull();
});

describe('si el libro lo trata', () => {
  const ajena = (parecido: number, terminos: Termino[] = []) =>
    preparar({ parecido, terminos }).orientador.loTrata('¿Qué dice de los astronautas?');
  it('no, si usa una palabra ajena y nada se le parece', async () => {
    expect(await ajena(0.3)).toBe(false);
  });
  it('ante la duda, sí', async () => {
    expect(await ajena(0.6)).toBe(true);
    expect(await ajena(0)).toBe(true);
    expect(await ajena(0.3, [termino('astronautas', 1)])).toBe(true);
  });
});
