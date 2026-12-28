import { describe, expect, it, vi } from 'vitest';
import { crearLector } from '../../src/conocimiento/lector.ts';
import type { Numeral } from '../../src/dominio/catecismo.ts';
import { numeral } from '../ayudas.ts';

const en = (numero: number, pagina: string | null): Numeral => ({ ...numeral(numero, ''), pagina });
const html = (desde: number) =>
  `<p><b>${desde}</b> Texto del ${desde}.</p><p><b>${desde + 1}</b> Texto del ${desde + 1}.</p><p>LA SECCIÓN SIGUIENTE</p>`;

describe('crearLector', () => {
  it('lee cada página una sola vez y deja fuera los títulos', async () => {
    const traer = vi.fn(async () => html(10));
    const lector = crearLector([], { traer, pausa: 0 });
    const leidos = await lector.leer([en(10, 'a_sp.html'), en(11, 'a_sp.html')]);
    expect(leidos.map((n) => n.texto)).toEqual(['Texto del 10.', 'Texto del 11.']);
    await lector.leer([en(10, 'a_sp.html')]);
    expect(traer).toHaveBeenCalledOnce();
  });
  it('olvida la página al cabo de una hora', async () => {
    let ahora = 0;
    const traer = vi.fn(async () => html(10));
    const lector = crearLector([], { traer, pausa: 0, ahora: () => ahora });
    await lector.leer([en(10, 'a_sp.html')]);
    ahora = 60 * 60_000;
    await lector.leer([en(10, 'a_sp.html')]);
    expect(traer).toHaveBeenCalledTimes(2);
  });
  it('hace la pausa que pide vatican.va entre una página y otra', async () => {
    const momentos: number[] = [];
    const traer = async () => {
      momentos.push(performance.now());
      return html(10);
    };
    await crearLector([], { traer, pausa: 60 }).leer([en(10, 'a_sp.html'), en(10, 'b_sp.html')]);
    expect((momentos[1] ?? 0) - (momentos[0] ?? 0)).toBeGreaterThanOrEqual(55);
  });
  it('omite lo que falla o tarda, y vuelve a intentarlo la próxima vez', async () => {
    const traer = vi.fn(async (pagina: string) => {
      if (pagina === 'lenta_sp.html') return new Promise<string>(() => {});
      if (pagina === 'rota_sp.html') throw new Error('HTTP 500');
      return html(10);
    });
    const lector = crearLector([], { traer, pausa: 0, espera: 50 });
    const leidos = await lector.leer([
      en(10, 'a_sp.html'),
      en(10, 'rota_sp.html'),
      en(10, 'lenta_sp.html'),
      en(10, null),
    ]);
    expect(leidos).toHaveLength(1);
    await lector.leer([en(10, 'rota_sp.html')]);
    expect(traer.mock.calls.filter(([p]) => p === 'rota_sp.html')).toHaveLength(2);
  });
});
