import { describe, expect, it } from 'vitest';
import { componer, reunirPasajes, separarCitas, sinPensar } from '../../src/ia/pasajes.ts';
import { NUMERALES, reunir } from '../ayudas.ts';

async function* de(...trozos: string[]) {
  yield* trozos;
}
/** Texto unido y citas en su sitio, para comparar sin depender de cómo se parte el texto. */
const leer = async (...trozos: string[]) =>
  (await reunir(separarCitas(de(...trozos))))
    .map((s) => (s.tipo === 'cita' ? `<${s.numero}>` : s.tipo === 'texto' ? s.texto : ''))
    .join('');

describe('separarCitas', () => {
  it.each([
    ['una marca', ['Hay un jardín [3].'], 'Hay un jardín<3>.'],
    [
      'partida en trozos',
      ['Hay un jardín', ' ', '[12', '50', '] y más'],
      'Hay un jardín<1250> y más',
    ],
    ['varias juntas', ['Fin [1, 2][3]'], 'Fin<1><2><3>'],
    ['numerales y etiquetas mezclados', ['Fin [3, N1; F', '2].'], 'Fin<3>[N1][F2].'],
    ['un corchete que no es cita', ['dice [sic] y sigue'], 'dice [sic] y sigue'],
    ['referencia no verificable', ['La liturgia [SC,', ' 7] [F2].'], 'La liturgia [F2].'],
    ['un corchete sin cerrar', [`a [${'b'.repeat(60)}`, ' c'], `a [${'b'.repeat(60)} c`],
    ['conserva párrafos', ['Uno.\n', '\nDos [2]'], 'Uno.\n\nDos<2>'],
    ['nada', [], ''],
  ])('%s', async (_, trozos, esperado) => {
    expect(await leer(...trozos)).toBe(esperado);
  });
});

it('componer entrega los numerales con su número antes de la pregunta', () => {
  const mensajes = componer(
    '¿Y la fuente?',
    [{ pregunta: 'a', respuesta: 'b' }],
    NUMERALES.slice(0, 1),
  );
  expect(mensajes.map((m) => m.role)).toEqual(['system', 'user', 'assistant', 'user']);
  expect(mensajes.at(-1)?.content).toContain('[1] El jardín tiene una fuente antigua.');
  // La pregunta va tras los textos, y lo último es el recordatorio de ceñirse a ellos.
  expect(mensajes.at(-1)?.content).toMatch(/¿Y la fuente\?\n\nAntes de responder: usa solo/);
});

it('con el catecismo antiguo, dice de qué sección es cada pasaje y recuerda nombrar la época', () => {
  const uno = NUMERALES.slice(0, 1).map((n) => ({ ...n, titulo: 'Dones y frutos' }));
  const ultimo = componer('¿Y la fuente?', [], uno, '', true).at(-1)?.content;
  expect(ultimo).toContain('[1] (De la sección «Dones y frutos») El jardín');
  expect(ultimo).toContain('empieza por «Según el catecismo de Astete, de 1787,»');
});

describe('reunirPasajes', () => {
  const temas = [1, 2, 3, 4].map((numero) => ({
    ...(NUMERALES[0] as (typeof NUMERALES)[number]),
    numero,
    epigrafe: numero < 3 ? 'El jardín' : 'La casa',
  }));
  const reunir = async (...hallados: number[]) => {
    const pasos = reunirPasajes(
      '¿Y la fuente?',
      [],
      {
        buscar: async () => hallados.flatMap((n) => temas.filter((t) => t.numero === n)),
        abrir: (desde, hasta) => temas.filter((t) => t.numero >= desde && t.numero <= hasta),
      },
      2,
    );
    let paso = await pasos.next();
    while (!paso.done) paso = await pasos.next();
    return paso.value.map((n) => n.numero);
  };
  it.each([
    ['añade el que sigue al mejor si es del mismo tema', [1, 4], [1, 2, 4]],
    ['no lo repite si ya estaba', [1, 2], [1, 2]],
    ['no cruza a otro tema', [2, 4], [2, 4]],
    ['al final del libro no hay siguiente', [4, 1], [4, 1]],
    ['sin hallazgos no inventa', [], []],
  ])('%s', async (_, hallados, esperado) => {
    expect(await reunir(...hallados)).toEqual(esperado);
  });
});

describe('sinPensar', () => {
  const pasar = async (...trozos: string[]) => {
    let salida = '';
    for await (const t of sinPensar(de(...trozos))) salida += t;
    return salida;
  };
  it.each([
    [
      'lo que piensa, aunque la marca llegue partida',
      ['<th', 'ink>dudo', '…</thi', 'nk>Sí.'],
      'Sí.',
    ],
    ['nada, si no piensa', ['Hay ', 'un < b.'], 'Hay un < b.'],
  ])('quita %s', async (_, trozos, esperado) => {
    expect((await pasar(...trozos)).trim()).toBe(esperado);
  });
});
