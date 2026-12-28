import { describe, expect, it } from 'vitest';
import { AJUSTES_INICIALES, compartirCuaderno } from '../../src/dominio/ajustes.ts';
import { leerTramo } from '../../src/dominio/cita.ts';
import { claveDeEntrada, enTrozos, trocear, ubicar } from '../../src/dominio/cuaderno.ts';
import { leerEscrito, numeralesCitados, sinMarcas } from '../../src/dominio/escrito.ts';

describe('subrayados', () => {
  const texto = 'La fuente canta. La fuente calla.';

  it('la cita se encuentra donde estaba, o en su aparición más cercana', () => {
    expect(ubicar(texto, 'La fuente', 17)).toBe(17);
    expect(ubicar(texto, 'La fuente', 14)).toBe(17);
    expect(ubicar(texto, 'La fuente', 2)).toBe(0);
    expect(ubicar(texto, 'El río', 0)).toBeNull();
  });

  it('un párrafo se parte por los bordes de las marcas que lo cruzan', () => {
    const marcas = [
      { id: 1, inicio: 8, fin: 14 },
      { id: 2, inicio: 12, fin: 40 },
      { id: 3, inicio: 0, fin: 5 },
    ];
    expect(trocear('abcdefghij', 10, marcas).map((t) => [t.texto, t.marca])).toEqual([
      ['ab', 1],
      ['cd', 2],
      ['efghij', 2],
    ]);
    expect(trocear('abc', 100, marcas)).toEqual([{ inicio: 100, texto: 'abc', marca: null }]);
  });
});

describe('cuaderno', () => {
  it('la misma pregunta escrita de otro modo tiene la misma clave', () => {
    expect(claveDeEntrada('¿Qué es la Fe?')).toBe(claveDeEntrada('que es  la fe'));
  });

  it('un ensayo largo se reparte sin cortar párrafos', () => {
    expect(enTrozos('uno\n\ndos\ntres', 8)).toEqual(['uno\ndos', 'tres']);
  });

  it('solo llega a la nube si la persona lo permite', () => {
    const nube = { ...AJUSTES_INICIALES, origen: 'nube' as const };
    expect(compartirCuaderno(AJUSTES_INICIALES)).toBe(true);
    expect(compartirCuaderno(nube)).toBe(false);
    expect(compartirCuaderno({ ...nube, cuadernoEnNube: true })).toBe(true);
    expect(compartirCuaderno({ ...nube, cuadernoEnNube: true, usarCuaderno: false })).toBe(false);
  });
});

describe('ensayos', () => {
  const cuerpo =
    '# Título\n\nUn *jardín* **grande** (CEC 1213-1216).\n> Cita\n- uno CEC 3\n- dos CEC 9999';

  it('lee las marcas a un árbol', () => {
    expect(leerEscrito(cuerpo)).toEqual([
      { tipo: 'titulo', trozos: [{ tipo: 'texto', texto: 'Título' }] },
      {
        tipo: 'parrafo',
        trozos: [
          { tipo: 'texto', texto: 'Un ' },
          { tipo: 'enfasis', texto: 'jardín' },
          { tipo: 'texto', texto: ' ' },
          { tipo: 'fuerte', texto: 'grande' },
          { tipo: 'texto', texto: ' (' },
          { tipo: 'cita', desde: 1213, hasta: 1216, texto: 'CEC 1213-1216' },
          { tipo: 'texto', texto: ').' },
        ],
      },
      { tipo: 'cita', partes: [[{ tipo: 'texto', texto: 'Cita' }]] },
      {
        tipo: 'lista',
        partes: [
          [
            { tipo: 'texto', texto: 'uno ' },
            { tipo: 'cita', desde: 3, hasta: 3, texto: 'CEC 3' },
          ],
          [{ tipo: 'texto', texto: 'dos CEC 9999' }],
        ],
      },
    ]);
  });

  it('una cita de varios renglones es una sola; tras una línea en blanco empieza otra', () => {
    expect(leerEscrito('> uno\n> dos\n\n> tres')).toMatchObject([
      { tipo: 'cita', partes: [[{ texto: 'uno' }], [{ texto: 'dos' }]] },
      { tipo: 'cita', partes: [[{ texto: 'tres' }]] },
    ]);
  });

  it('el HTML escrito a mano es solo texto', () => {
    expect(leerEscrito('<img src=x onerror=alert(1)>')).toEqual([
      { tipo: 'parrafo', trozos: [{ tipo: 'texto', texto: '<img src=x onerror=alert(1)>' }] },
    ]);
  });

  it('reúne los numerales citados y quita las marcas para compartir', () => {
    expect(numeralesCitados(`${cuerpo}\nCEC 3`)).toEqual([
      { desde: 3, hasta: 3 },
      { desde: 1213, hasta: 1216 },
    ]);
    expect(sinMarcas(cuerpo)).toBe(
      'Título\n\nUn jardín grande (CEC 1213-1216).\n\nCita\n\n• uno CEC 3\n• dos CEC 9999',
    );
  });

  it.each([
    ['1213', { desde: 1213, hasta: 1213 }],
    ['1213-1216', { desde: 1213, hasta: 1216 }],
    ['0', null],
    ['1216-1213', null],
    ['2866', null],
    ['hola', null],
  ])('leerTramo(%s)', (texto, esperado) => expect(leerTramo(texto)).toEqual(esperado));
});
