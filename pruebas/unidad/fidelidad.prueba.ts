import { describe, expect, it } from 'vitest';
import { conFidelidad } from '../../src/ia/fidelidad.ts';
import type { SucesoModelo } from '../../src/ia/puerto.ts';
import { reunir } from '../ayudas.ts';

const FUENTE =
  'El río baja del monte (cf. Mt 5, 3-6; 6,9.13) y riega el huerto viejo. La acequia, en cambio, «nunca se seca» (1 Co 13,12).';

async function pasar(respuesta: string, trozo = 7, fuente = FUENTE) {
  async function* sucesos(): AsyncGenerator<SucesoModelo> {
    for (let i = 0; i < respuesta.length; i += trozo)
      yield { tipo: 'texto', texto: respuesta.slice(i, i + trozo) };
    yield { tipo: 'fin', motivo: 'completa' };
  }
  const salida = await reunir(conFidelidad(sucesos(), () => [fuente]));
  expect(salida.at(-1)).toEqual({ tipo: 'fin', motivo: 'completa' });
  return salida.map((s) => (s.tipo === 'texto' ? s.texto : '')).join('');
}

/** Da lo mismo cómo llegue partida la respuesta. */
async function siempre(respuesta: string, esperada: string) {
  for (const trozo of [1, 3, 7, 500]) expect(await pasar(respuesta, trozo)).toBe(esperada);
}

describe('las comillas', () => {
  it('se quedan si las palabras son del texto, aunque cambien tildes, signos o se salte una referencia', async () => {
    for (const cita of [
      '«riega el huerto viejo»',
      '“El rio baja del monte y riega el huerto”',
      '"baja del monte […] riega el huerto"',
    ])
      await siempre(`El texto dice ${cita}, y basta.`, `El texto dice ${cita}, y basta.`);
  });
  it('se quitan si esas palabras no están en lo consultado', async () => {
    await siempre(
      'El texto dice: «el río sube hasta la cima del monte». Nada más.',
      'El texto dice: el río sube hasta la cima del monte. Nada más.',
    );
  });
  it('no se juntan frases separadas como si fueran una', async () => {
    await siempre('«el río riega la acequia vieja»', 'el río riega la acequia vieja');
  });
  it('se respetan en un término y si nunca se cierran', async () => {
    await siempre('Se llama «riego por goteo».', 'Se llama «riego por goteo».');
    await siempre('Empieza «una frase que nadie cerró', 'Empieza «una frase que nadie cerró');
  });
  it('conservan el orden de las citas que llegan dentro', async () => {
    async function* sucesos(): AsyncGenerator<SucesoModelo> {
      yield { tipo: 'texto', texto: 'Dice «algo que no está' };
      yield { tipo: 'cita', numero: 3 };
      yield { tipo: 'texto', texto: ' en el libro». Fin.' };
      yield { tipo: 'fin', motivo: 'completa' };
    }
    const salida = await reunir(conFidelidad(sucesos(), () => [FUENTE]));
    const cita = salida.findIndex((s) => s.tipo === 'cita');
    const texto = (de: SucesoModelo[]) =>
      de.map((s) => (s.tipo === 'texto' ? s.texto : '')).join('');
    expect(texto(salida.slice(0, cita))).toBe('Dice algo que no está');
    expect(texto(salida.slice(cita))).toBe(' en el libro. Fin.');
  });
  it('olvidan lo que era un borrador', async () => {
    async function* sucesos(): AsyncGenerator<SucesoModelo> {
      yield { tipo: 'texto', texto: 'Voy a buscar «algo' };
      yield { tipo: 'borrador' };
      yield { tipo: 'texto', texto: 'El huerto se riega.' };
    }
    const salida = await reunir(conFidelidad(sucesos(), () => [FUENTE]));
    expect(salida.at(-1)).toEqual({ tipo: 'texto', texto: 'El huerto se riega.' });
  });
});

describe('los versículos', () => {
  it('se quedan si constan en lo consultado, con cualquier forma de escribirlos', async () => {
    for (const cita of ['(Mt 5,4)', '(cf. Mateo 6, 13)', '(1 Corintios 13:12)', '(Mt 5, 3-6)'])
      await siempre(`Así es el río ${cita}.`, `Así es el río ${cita}.`);
  });
  it('se quitan si no constan', async () => {
    await siempre('Así es el río (Jn 3,16).', 'Así es el río.');
    await siempre('Así es el río (cf. Mt 5,3; Lc 1, 2) siempre.', 'Así es el río siempre.');
    await siempre('Según Juan 3, 16-18, hay un río.', 'Según Juan, hay un río.');
  });
  it('no confunden otras cifras ni otros paréntesis', async () => {
    const texto = 'En 1787 (Valladolid) costaba 3,50 y Pedro llegó a las 5:30 (eran 2, 3 o 4).';
    await siempre(texto, texto);
  });
});
