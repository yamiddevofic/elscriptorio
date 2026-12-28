import { afterEach, describe, expect, it } from 'vitest';
import { lineas, pedir } from '../../src/ia/red.ts';
import { reunir } from '../ayudas.ts';
import { abrirServicio, type Contestacion } from '../servicio.ts';

let servicio: Awaited<ReturnType<typeof abrirServicio>> | undefined;
afterEach(() => servicio?.cerrar());

const abrir = async (contestacion: Contestacion) => {
  servicio = await abrirServicio(() => contestacion);
  return servicio.url;
};
const senal = () => AbortSignal.timeout(5000);

describe.each([true, false])('pedir (sinPrisa: %s)', (sinPrisa) => {
  it('entrega la respuesta según llega', async () => {
    const url = await abrir({ lineas: ['uno', 'dos'] });
    const respuesta = await pedir(url, { senal: senal(), sinPrisa, cuerpo: { hola: 'ñ' } });
    expect(await reunir(lineas(respuesta))).toEqual(['uno', 'dos']);
    expect(servicio?.llamadas[0]?.cuerpo).toEqual({ hola: 'ñ' });
  });

  it('si nadie escucha, no hay conexión', async () => {
    await expect(pedir('http://127.0.0.1:1', { senal: senal(), sinPrisa })).rejects.toMatchObject({
      motivo: 'sin-conexion',
    });
  });

  it('si se agota el tiempo, es lenta: no se dice que falte conexión', async () => {
    servicio = await abrirServicio(() => ({ lineas: ['nunca'] }));
    await expect(
      pedir(servicio.url, { senal: AbortSignal.timeout(0), sinPrisa }),
    ).rejects.toMatchObject({ motivo: 'lenta' });
  });
});

describe('motivos', () => {
  const motivoDe = async (estado: number, error: string, sinPrisa: boolean) => {
    const url = await abrir({ estado, json: { error } });
    return pedir(url, { senal: senal(), sinPrisa, cuerpo: {} }).then(
      () => null,
      (e) => e.motivo,
    );
  };

  it.each([
    [500, 'model requires more system memory (9.8 GiB) than is available (4.1 GiB)', 'sin-memoria'],
    [500, 'llama runner process has terminated', 'averiado'],
    [404, 'model "x" not found, try pulling it first', 'sin-modelo'],
    [503, 'server busy', 'saturado'],
  ])('de este equipo, %i «%s»', async (estado, error, motivo) => {
    expect(await motivoDe(estado, error, true)).toBe(motivo);
  });

  it.each([
    [500, 'internal error', 'saturado'],
    [400, 'The model `viejo` has been decommissioned', 'sin-modelo'],
    [429, 'You exceeded your insufficient_quota', 'sin-saldo'],
    [401, 'bad', 'sin-credencial'],
  ])('de la nube, %i «%s»', async (estado, error, motivo) => {
    expect(await motivoDe(estado, error, false)).toBe(motivo);
  });
});
