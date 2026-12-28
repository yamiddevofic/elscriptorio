import { describe, expect, it } from 'vitest';
import { etiquetarNotas } from '../../src/dominio/notas.ts';
import { leerEnlace, materialesDeRecursos, type Recurso } from '../../src/dominio/recurso.ts';
import { comoContexto } from '../../src/ia/contexto.ts';

const recurso: Recurso = {
  id: 7,
  tipo: 'libro',
  titulo: 'La huerta',
  autor: 'Ana Ruiz',
  enlace: null,
  texto: 'El riego se hace al amanecer.',
  investigacionId: null,
  creado: '',
  actualizado: '',
};

describe('enlace de un recurso', () => {
  it.each([
    ['https://huerta.test/a?b=1', 'https://huerta.test/a?b=1'],
    ['www.huerta.test', 'https://www.huerta.test/'],
    ['http://huerta.test', 'http://huerta.test/'],
  ])('acepta %s', (texto, esperado) => expect(leerEnlace(texto)).toBe(esperado));

  it.each([
    'javascript:alert(1)',
    'data:text/html,hola',
    'file:///etc/passwd',
    'JavaScript:alert(1)//huerta.test',
    'dos palabras',
    'huerta',
  ])('rechaza %s', (texto) => expect(leerEnlace(texto)).toBeNull());
});

describe('lo que la IA recibe de un recurso', () => {
  it('va con etiqueta de nota, título y autor, nunca como documento oficial', () => {
    const contexto = comoContexto(etiquetarNotas(materialesDeRecursos([recurso])));
    expect(contexto).toContain(
      '[N1] Guardó de «La huerta, de Ana Ruiz» este fragmento o resumen: El riego',
    );
    expect(contexto).toContain('no son enseñanza de la Iglesia');
    expect(contexto).not.toContain('[F');
  });

  it('sin fragmento ni resumen no se le presenta', () => {
    expect(materialesDeRecursos([{ ...recurso, texto: '' }])).toEqual([]);
  });
});
