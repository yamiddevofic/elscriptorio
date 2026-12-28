import { describe, expect, it } from 'vitest';
import {
  consultaDe,
  interpretar,
  MAX_RANGO,
  numeralesNombrados,
  pideDetalle,
  sinNombrados,
  terminoDefinido,
} from '../../src/dominio/intencion.ts';

describe('interpretar', () => {
  it.each([
    ['1213', 1213, 1213],
    [' 1213 ', 1213, 1213],
    ['n. 1213', 1213, 1213],
    ['CIC 1213-1216', 1213, 1216],
    ['numerales 27 a 30', 27, 30],
    ['Catecismo n.º 2865', 2865, 2865],
  ])('«%s» abre numerales', (texto, desde, hasta) => {
    expect(interpretar(texto)).toEqual({ tipo: 'numeral', desde, hasta });
  });

  it('acorta los rangos largos', () => {
    expect(interpretar('1-500')).toEqual({ tipo: 'numeral', desde: 1, hasta: MAX_RANGO });
  });

  it.each([
    '¿Por qué bautizamos a los niños?',
    'por qué bautizamos a los niños',
    'que es la gracia',
    'en qué consiste la confirmación',
    'explícame la Trinidad',
    'es pecado mentir',
    'bautismo?',
    'y qué pasa con los ángeles',
  ])('«%s» es una pregunta', (texto) => {
    expect(interpretar(texto).tipo).toBe('pregunta');
  });

  it.each([
    'misericordia',
    'bautismo de niños',
    'perdón de los pecados',
    'queja',
    'comodidad',
    'esperanza',
    'año 1992',
    '0',
    '2866',
    '30-20',
    '',
  ])('«%s» es una búsqueda', (texto) => {
    expect(interpretar(texto).tipo).toBe('consulta');
  });
});

describe('numeralesNombrados', () => {
  it.each([
    ['Explícame el numeral 2558', [[2558, 2558]]],
    [
      '¿Qué dicen CEC 1213-1216 y el numeral 30?',
      [
        [1213, 1216],
        [30, 30],
      ],
    ],
    [
      'los numerales 27, 30 y 35',
      [
        [27, 27],
        [30, 30],
        [35, 35],
      ],
    ],
    ['¿Qué dice el 2558?', [[2558, 2558]]],
    ['numerales 1 a 500', [[1, MAX_RANGO]]],
  ])('«%s»', (pregunta, tramos) => {
    expect(numeralesNombrados(pregunta).map((t) => [t.desde, t.hasta])).toEqual(tramos);
  });

  it.each(['¿Qué pasó en el año 1992?', 'los 10 mandamientos', 'numeral 2866', '¿Qué es la fe?'])(
    '«%s» no nombra ninguno',
    (pregunta) => {
      expect(numeralesNombrados(pregunta)).toEqual([]);
    },
  );

  it('deja aparte de qué más trata la pregunta', () => {
    expect(sinNombrados('¿Qué dice el 2558?')).toBe('');
    expect(sinNombrados('¿Qué relación hay entre el numeral 27 y la fe?')).toContain('la fe');
  });
});

describe('terminoDefinido', () => {
  it.each([
    ['¿qué es la oración?', 'oración'],
    ['¿Qué son los ángeles según el Catecismo?', 'ángeles'],
    ['¿Quién es el Espíritu Santo?', 'Espíritu Santo'],
    ['Hola, ¿qué significa la gracia?', 'gracia'],
  ])('«%s» define «%s»', (pregunta, termino) => {
    expect(terminoDefinido(pregunta)).toBe(termino);
  });

  it.each(['¿Por qué rezamos?', '¿Qué es lo que debe hacer un padrino antes del bautismo?'])(
    '«%s» no pide una definición',
    (pregunta) => {
      expect(terminoDefinido(pregunta)).toBeNull();
    },
  );
});

describe('consultaDe', () => {
  const ANTERIOR = '¿Qué es la oración?';
  it('un seguimiento se busca con la pregunta anterior', () => {
    expect(consultaDe('¿Y por qué?', ANTERIOR)).toBe(`¿Y por qué? ${ANTERIOR}`);
    expect(consultaDe('¿Dónde se dice eso?', ANTERIOR)).toContain(ANTERIOR);
  });
  it('una pregunta completa se busca sola: el tema anterior traería numerales ajenos', () => {
    for (const p of ['¿Qué es el bautismo?', 'Explícame el numeral 27', '¿Se puede perder la fe?'])
      expect(consultaDe(p, ANTERIOR)).toBe(p);
    expect(consultaDe('¿Y por qué?')).toBe('¿Y por qué?');
  });
});

it('pideDetalle distingue a quien quiere más que una respuesta breve', () => {
  expect(pideDetalle('Explícame la gracia a fondo')).toBe(true);
  expect(pideDetalle('¿Qué es la gracia?')).toBe(false);
});
