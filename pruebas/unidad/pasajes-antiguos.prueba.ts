import { describe, expect, it } from 'vitest';
import { catecismoAntiguo } from '../../src/conocimiento/catecismos-antiguos.ts';
import {
  type ContenidoAntiguo,
  comun,
  crearPasajesAntiguos,
} from '../../src/conocimiento/pasajes-antiguos.ts';
import astete from '../../src/contenido/astete-1787.json' with { type: 'json' };

const contenido = astete as unknown as ContenidoAntiguo;
const libro = catecismoAntiguo('astete');
if (!libro) throw new Error('Falta el Astete.');
const pasajes = crearPasajesAntiguos(libro, contenido);
const todos = pasajes.rango(1, pasajes.total());
const bloquesDe = Object.values(contenido).flat();

describe('pasajes del catecismo antiguo', () => {
  it('reúnen el libro entero, letra por letra y en su orden', () => {
    expect(todos.map((p) => p.texto).join('\n')).toBe(bloquesDe.map(([, t]) => t).join('\n'));
    expect(todos.map((p) => p.numero)).toEqual(todos.map((_, i) => i + 1));
  });
  it('cada uno lleva al bloque del libro donde empieza', () => {
    for (const { antiguo, texto } of todos) {
      const [, seccion = '', bloque] =
        antiguo?.ruta.match(/^\/biblioteca\/antiguos\/astete\/(\w+)#p-(\d+)$/) ?? [];
      expect(contenido[seccion]?.[Number(bloque)]?.[1]).toBe(texto.split('\n')[0]);
      expect(antiguo?.libro).toBe('Gaspar Astete, 1787');
    }
  });
  it('ninguna respuesta se queda sin su pregunta', () => {
    const respuestas = new Set(bloquesDe.filter(([t]) => t === 'respuesta').map(([, t]) => t));
    const preguntas = new Set(bloquesDe.filter(([t]) => t === 'pregunta').map(([, t]) => t));
    for (const { texto } of todos) {
      const lineas = texto.split('\n');
      expect(respuestas.has(lineas[0] ?? ''), texto).toBe(false);
      expect(preguntas.has(lineas.at(-1) ?? ''), texto).toBe(false);
    }
  });
  it.each([
    ['Christo', 'cristo'],
    ['muger', 'mujer'],
    ['haver', 'haber'],
    ['quatro', 'cuatro'],
    ['dixo', 'dijo'],
    ['Baptismo', 'bautismo'],
  ])('%s y %s son la misma palabra', (antigua, actual) => {
    expect(comun(antigua.toLowerCase())).toBe(comun(actual));
  });
  it.each([
    ['¿Qué es el bautismo?', 'Qué cosa es el Sacramento del Bautismo?'],
    ['¿Por qué bautizamos a los niños?', 'Qué cosa es el Sacramento del Bautismo?'],
    ['¿Qué es el pecado mortal?', 'Que es pecado mortal?'],
    ['¿Cuáles son las obras de misericordia?', 'Las Obras de Misericordia son catorce'],
    ['matrimonio', 'Qué cosa es el Sacramento del Matrimonio?'],
    ['¿Qué es la fe?', 'Què cosa es Fé?'],
    ['Cita textualmente qué es la fe', 'Què cosa es Fé?'],
    ['¿Quién es Dios?', 'Quien es Dios nuestro Señor?'],
    ['¿Qué es la Iglesia?', 'Quién es la Iglesia?'],
    ['¿Qué es la Trinidad?', 'La Santísima Trinidad quien es?'],
    ['¿Quién es la Virgen María?', 'Quièn es Nuestra Señora la Virgen Maria?'],
    ['¿Cuántos sacramentos hay?', 'Los Sacramentos de la Santa Madre Iglesia son siete'],
    ['¿Quién es Jesucristo?', 'quien es Jesu-Christo?'],
    ['¿Es pecado robar?', 'No hurtar.'],
    ['infierno', 'Qué cosa es el Infierno de los condenados?'],
  ])('«%s» encuentra lo que toca', (consulta, esperado) => {
    const hallados = pasajes.buscar(consulta, 5).map((p) => p.texto);
    expect(
      hallados.some((t) => t.includes(esperado)),
      hallados.join('\n---\n'),
    ).toBe(true);
  });
  it('lo que no está no se inventa, y los tramos no se salen del libro', () => {
    expect(pasajes.buscar('computadora', 5)).toEqual([]);
    expect(pasajes.rango(0, 2)).toHaveLength(2);
    expect(pasajes.rango(9000, 9010)).toEqual([]);
  });
});
