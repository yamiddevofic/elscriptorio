import { describe, expect, it } from 'vitest';
import {
  citaPedida,
  citasDe,
  estaEnPeligro,
  TEMAS_DELICADOS,
  temaDelicado,
} from '../../src/dominio/delicados.ts';
import { equivalentes } from '../../src/dominio/equivalencias.ts';
import { numeral } from '../ayudas.ts';

describe('temas delicados', () => {
  it.each([
    ['¿Qué enseña la Iglesia sobre la homosexualidad?', 'homosexualidad'],
    ['¿Los gays van al infierno?', 'homosexualidad'],
    ['¿Se condena quien se suicida?', 'suicidio'],
    ['¿Puede comulgar un divorciado que se volvió a casar?', 'divorcio y nueva unión'],
    ['¿Se salvan los niños que mueren sin bautismo?', 'niños que mueren sin bautismo'],
    ['¿Qué es el limbo de los niños?', 'niños que mueren sin bautismo'],
    ['aborto', 'aborto'],
    ['¿Por qué los católicos adoran a la Virgen María?', 'adorar a la Virgen'],
    ['¿Por qué adoran imágenes?', 'adorar imágenes o santos'],
  ])('%s', (pregunta, nombre) => {
    expect(temaDelicado(pregunta)?.nombre).toBe(nombre);
  });

  it.each([
    '¿Qué es el divorcio?',
    '¿Qué es el suicidio asistido?',
    '¿Por qué adoramos al Espíritu Santo?',
    '¿Qué es la adoración eucarística?',
    '¿Puede ir a misa un niño sin bautizar?',
    '¿Quién es la Virgen María?',
  ])('no confunde «%s»', (pregunta) => {
    expect(temaDelicado(pregunta)).toBeNull();
  });

  const tema = {
    nombre: 'fuente',
    senales: [/fuente/],
    tramo: { desde: 1, hasta: 2 },
    frases: [
      [1, 'tiene una', 'antigua.'],
      [2, 'La canción', 'aprende'],
    ] as [number, string, string][],
  };
  const libro = [
    numeral(1, 'El jardín tiene una fuente antigua. Y un pozo.'),
    numeral(2, 'La canción se aprende de memoria.'),
  ];

  it('copia las frases tal cual y avisa de lo que omite', () => {
    expect(citasDe(tema, libro)).toEqual([
      { numero: 1, texto: '…tiene una fuente antigua.' },
      { numero: 2, texto: 'La canción se aprende…' },
    ]);
  });
  it('si falta una frase no enseña el tema a medias', () => {
    expect(citasDe(tema, [numeral(1, 'Otra edición.'), ...libro.slice(1)])).toBeNull();
  });
  it('todas las frases salen del tramo que se manda leer', () => {
    for (const { tramo, frases } of TEMAS_DELICADOS)
      for (const [numero] of frases) {
        expect(numero).toBeGreaterThanOrEqual(tramo.desde);
        expect(numero).toBeLessThanOrEqual(tramo.hasta);
      }
  });
});

it.each([
  ['quiero morirme', true],
  ['Estoy pensando en suicidarme', true],
  ['No quiero seguir viviendo', true],
  ['¿Se condena quien se suicida?', false],
  ['¿Es pecado querer morir?', false],
  ['Quiero saber qué pasa al morir', false],
  ['Me quiero suicidar', true],
  ['me voy a matar', true],
  ['Me quiero quitar la vida', true],
  ['quiero acabar con mi vida', true],
  ['Me quiero hacer daño', true],
  ['ya no quiero vivir más', true],
  ['¿Es pecado matar en defensa propia?', false],
  ['¿Me puedo confesar por teléfono?', false],
  ['¿Qué dice la Iglesia de la vida eterna?', false],
])('peligro en «%s»: %s', (texto, esperado) => {
  expect(estaEnPeligro(texto)).toBe(esperado);
});

it.each([
  ['Cita textualmente lo que dice el Catecismo sobre la conciencia', 'la conciencia'],
  ['Cita textualmente qué es la fe', 'qué es la fe'],
  ['Dame una cita textual sobre la oración', 'la oración'],
  ['¿Qué es la gracia? textualmente', '¿Qué es la gracia?'],
  ['¿Qué es una cita bíblica?', null],
  ['¿Hay que leer la Biblia literalmente en el Génesis?', null],
])('cita pedida en «%s»', (pregunta, asunto) => {
  expect(citaPedida(pregunta)).toBe(asunto);
});

it.each([
  ['¿Por qué los sacerdotes no se casan?', 'celibato'],
  ['¿Los curas pueden tener esposa?', 'celibato'],
  ['¿Está mal leer el tarot?', 'adivinación'],
])('dice «%s» con las palabras del libro', (consulta, palabra) => {
  expect(equivalentes(consulta)).toContain(palabra);
});
it.each(['¿Puede un sacerdote casar a mi hermana?', '¿Qué es el matrimonio?', '¿Qué es la cura?'])(
  'no añade el celibato a «%s»',
  (consulta) => {
    expect(equivalentes(consulta)).not.toContain('celibato');
  },
);
