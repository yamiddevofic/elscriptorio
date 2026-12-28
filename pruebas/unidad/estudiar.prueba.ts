import { describe, expect, it } from 'vitest';
import { actitudEnRuta } from '../../src/dominio/contexto-pagina.ts';
import { esDeEstudio } from '../../src/dominio/estudiar.ts';

describe('esDeEstudio', () => {
  it.each([
    '¿Cómo estudio mejor el catecismo?',
    'métodos de estudio',
    '¿cuál es la mejor forma de memorizar los mandamientos?',
    '¿Por dónde empiezo a leer el Catecismo?',
    'dame un plan para repasar',
    'consejos para estudiar en grupo',
  ])('«%s» pide un método', (pregunta) => {
    expect(esDeEstudio(pregunta)).toBe(true);
  });

  it.each([
    '¿Qué es la oración?',
    '¿Cómo empezar a orar?',
    '¿Cómo se celebra el bautismo?',
    '¿Qué dice la Iglesia del estudio?',
    '¿Cómo puedo confesarme mejor?',
  ])('«%s» pide una enseñanza', (pregunta) => {
    expect(esDeEstudio(pregunta)).toBe(false);
  });
});

describe('actitudEnRuta', () => {
  it.each([
    ['/catecismo', 'leer'],
    ['/catecismo/2559', 'leer'],
    ['/biblioteca/antiguos/astete/credo', 'leer'],
    ['/', 'descansar'],
    ['/biblioteca', 'descansar'],
    ['/biblioteca/santos', 'descansar'],
    ['/biblioteca/recursos', 'atender'],
    ['/cuaderno', 'atender'],
    ['/cuaderno/ensayos/3', 'atender'],
    ['/estudio', 'atender'],
  ])('en %s, Antonio está para %s', (ruta, actitud) => {
    expect(actitudEnRuta(ruta)).toBe(actitud);
  });
});
