import { describe, expect, it } from 'vitest';
import type { SucesoModelo } from '../../src/ia/puerto.ts';
import { sinRepetir } from '../../src/ia/repeticion.ts';

const fin = (motivo: 'completa' | 'cortada' = 'completa'): SucesoModelo => ({
  tipo: 'fin',
  motivo,
});

/** Reparte el texto como llega de un modelo: `<3>` es una cita. */
async function* deModelo(texto: string, final = fin()): AsyncGenerator<SucesoModelo> {
  for (const trozo of texto.split(/(<\d+>)/)) {
    const cita = /^<(\d+)>$/.exec(trozo);
    if (cita) yield { tipo: 'cita', numero: Number(cita[1]) };
    else for (const parte of trozo.match(/.{1,6}/gs) ?? []) yield { tipo: 'texto', texto: parte };
  }
  yield final;
}

async function pasar(texto: string, { final = fin(), detener = false } = {}) {
  let salida = '';
  let pedidos = 0;
  async function* contados() {
    for await (const s of deModelo(texto, final)) {
      pedidos += 1;
      yield s;
    }
  }
  const finales: SucesoModelo[] = [];
  for await (const s of sinRepetir(contados(), detener)) {
    if (s.tipo === 'texto') salida += s.texto;
    else if (s.tipo === 'cita') salida += `<${s.numero}>`;
    else finales.push(s);
  }
  return { salida, finales, pedidos };
}

const ORACION = 'La oración es la elevación del alma a Dios o la petición de bienes convenientes.';
const CORAZON = 'También es un impulso del corazón y una mirada hacia el cielo.';

describe('sinRepetir', () => {
  it('deja igual una respuesta que no se repite, con cada cita en su sitio', async () => {
    const texto = `${ORACION}<2559> ${CORAZON}<2558>\n\nPuedes rezar en silencio o cantando.<2700>`;
    expect((await pasar(texto)).salida).toBe(texto);
  });

  it('quita una frase ya dicha, aunque cambie el orden de las palabras', async () => {
    const otra = 'La petición de bienes convenientes a Dios es la oración, elevación del alma.';
    expect((await pasar(`${ORACION}<2559> ${otra}<2590> ${CORAZON}<2558>`)).salida).toBe(
      `${ORACION}<2559> ${CORAZON}<2558>`,
    );
  });

  it('conserva la que niega o hace una excepción: perder un matiz es peor que repetirse', async () => {
    const texto =
      'La Iglesia permite separarse a los esposos en casos graves. La Iglesia no permite separarse a los esposos sin casos graves.';
    expect((await pasar(texto)).salida).toBe(texto);
  });

  it('una frase corta no se juzga', async () => {
    const texto = 'El Hijo es Dios verdadero y es hombre verdadero. El Hijo es Dios.';
    expect((await pasar(texto)).salida).toBe(texto);
  });

  it('no parte una abreviatura ni una cita entre comillas', async () => {
    const texto = 'Lo dice S. Agustín: «Ama. Y haz lo que quieras. Ama siempre.» Y así cf. Jn 3.';
    expect((await pasar(texto)).salida).toBe(texto);
  });

  it('si la única cita viene en la frase repetida, la cita no se pierde', async () => {
    expect((await pasar(`${ORACION} ${ORACION}<2559>`)).salida).toBe(`${ORACION}<2559>`);
  });

  it('una frase que quedó a medias no se muestra', async () => {
    const { salida, finales } = await pasar(`${ORACION}<2559> Además, cuando el hombre se`, {
      final: fin('cortada'),
    });
    expect(salida.trim()).toBe(`${ORACION}<2559>`);
    expect(finales).toEqual([fin('cortada')]);
  });

  it('si el modelo entra en un bucle, deja de escucharlo', async () => {
    const bucle = `${ORACION}<2559> ${CORAZON}<2558> ${`${ORACION} ${CORAZON} `.repeat(20)}`;
    const entero = await pasar(bucle);
    const detenido = await pasar(bucle, { detener: true });
    expect(detenido.salida.trim()).toBe(entero.salida.trim());
    expect(detenido.finales).toEqual([fin()]);
    expect(detenido.pedidos).toBeLessThan(entero.pedidos / 4);
  });

  it('un borrador descartado no cuenta como ya dicho', async () => {
    async function* guion(): AsyncGenerator<SucesoModelo> {
      yield { tipo: 'texto', texto: `${ORACION} ` };
      yield { tipo: 'borrador' };
      yield { tipo: 'texto', texto: `${CORAZON} ${ORACION}` };
      yield fin();
    }
    const sucesos = [];
    for await (const s of sinRepetir(guion())) sucesos.push(s);
    const tras = sucesos.slice(sucesos.findIndex((s) => s.tipo === 'borrador'));
    expect(tras.map((s) => (s.tipo === 'texto' ? s.texto : '')).join('')).toBe(
      `${CORAZON} ${ORACION}`,
    );
  });
});
