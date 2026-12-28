import { describe, expect, it } from 'vitest';
import { fragmentoDe, LARGO_FRAGMENTO } from '../../src/dominio/fragmento.ts';
import { sinCopiar } from '../../src/ia/copia.ts';
import type { SucesoModelo } from '../../src/ia/puerto.ts';
import { reunir } from '../ayudas.ts';

const palabras = (cuantas: number, prefijo = 'hoja') =>
  Array.from({ length: cuantas }, (_, i) => `${prefijo}${i}`).join(' ');

async function pasar(respuesta: string, consultado: string, trozo = 7) {
  async function* sucesos(): AsyncGenerator<SucesoModelo> {
    for (let i = 0; i < respuesta.length; i += trozo)
      yield { tipo: 'texto', texto: respuesta.slice(i, i + trozo) };
    yield { tipo: 'fin', motivo: 'completa' };
  }
  const salida = await reunir(sinCopiar(sucesos(), () => [consultado]));
  expect(salida.at(-1)).toEqual({ tipo: 'fin', motivo: 'completa' });
  return salida.map((s) => (s.tipo === 'texto' ? s.texto : '')).join('');
}

describe('sinCopiar', () => {
  it('no toca una explicación propia ni una cita corta', async () => {
    const respuesta = `En resumen, «${palabras(12)}», y eso basta.\n\nOtro párrafo, aparte.`;
    for (const trozo of [1, 7, 500])
      expect(await pasar(respuesta, palabras(200), trozo)).toBe(respuesta);
  });
  it('corta una transcripción larga y sigue con lo que viene después', async () => {
    const salida = await pasar(`${palabras(120)} Hasta aquí llega el pasaje.`, palabras(200));
    expect(salida).toContain('[…] Hasta aquí llega el pasaje.');
    expect(salida.match(/hoja\d+/g)?.length).toBeLessThanOrEqual(30);
  });
  it('reconoce la copia aunque cambien las tildes, los signos o las mayúsculas', async () => {
    const original = palabras(80, 'razón');
    const salida = await pasar(original.toUpperCase().replaceAll(' ', ', '), original);
    expect(salida.match(/RAZÓN\d+/g)?.length).toBeLessThanOrEqual(30);
  });
  it('tampoco deja reunir el texto a pedazos', async () => {
    const original = palabras(400).split(' ');
    const respuesta = Array.from({ length: 16 }, (_, i) =>
      [...original.slice(i * 25, i * 25 + 25), 'aparte'].join(' '),
    ).join(' ');
    const copiadas = (await pasar(respuesta, original.join(' '))).match(/hoja\d+/g)?.length ?? 0;
    // Las primeras palabras de cada pedazo aún no se distinguen de una coincidencia.
    expect(copiadas).toBeLessThanOrEqual(90 + 12 * 7 + 7);
  });
});

describe('fragmentoDe', () => {
  const texto =
    'La primera frase habla del río (cf. San Juan 3, 16). El jardín tiene una fuente. Fin del texto.';
  it('elige la frase que responde a la consulta, sin partirla en las abreviaturas', () => {
    expect(fragmentoDe(texto, '¿Qué hay en el jardín?')).toBe('El jardín tiene una fuente.');
    expect(fragmentoDe(texto, 'el río')).toBe(
      'La primera frase habla del río (cf. San Juan 3, 16).',
    );
  });
  it('nunca pasa del largo de una cita breve', () => {
    const largo = fragmentoDe(`${palabras(300)}.`, 'nada');
    expect(largo.length).toBeLessThanOrEqual(LARGO_FRAGMENTO);
    expect(largo.endsWith('…')).toBe(true);
  });
});
