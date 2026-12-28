import { describe, expect, it, vi } from 'vitest';
import { crearCupoDiario, crearModeloPublico } from '../../src/ia/publica.ts';
import {
  ErrorModelo,
  type Herramientas,
  type ModeloDeRespuesta,
  type SucesoModelo,
} from '../../src/ia/puerto.ts';
import { crearTurnos, huellaDeVisitante } from '../../src/seguridad/visitantes.ts';
import { reunir } from '../ayudas.ts';

const que = (texto: string, antes?: () => void): ModeloDeRespuesta => ({
  async *responder(): AsyncGenerator<SucesoModelo> {
    antes?.();
    yield { tipo: 'texto', texto };
  },
});
const falla = (trasEscribir = false): ModeloDeRespuesta => ({
  async *responder(): AsyncGenerator<SucesoModelo> {
    yield trasEscribir ? { tipo: 'texto', texto: 'A medias' } : { tipo: 'consulta', texto: '' };
    throw new ErrorModelo('saturado', 'HTTP 429');
  },
});
const nube = (modelo: ModeloDeRespuesta) => ({ proveedor: 'Nube', nombre: 'm', modelo });
const preguntar = (m: ModeloDeRespuesta) =>
  reunir(m.responder('¿Qué?', [], {} as Herramientas, new AbortController().signal));

describe('crearModeloPublico', () => {
  const comunes = { tomarCupo: () => true, alCambiar: () => {} };

  it('responde la nube, y el servidor si la nube falla o se agota', async () => {
    const respaldo = async () => que('Servidor');
    const alCambiar = vi.fn();
    const con = (cambios: object) =>
      preguntar(
        crearModeloPublico({
          ...comunes,
          nube: nube(que('Nube')),
          respaldo,
          alCambiar,
          ...cambios,
        }),
      );
    expect(await con({})).toEqual([{ tipo: 'texto', texto: 'Nube' }]);
    expect((await con({ nube: nube(falla()) })).at(-1)).toMatchObject({ texto: 'Servidor' });
    expect(alCambiar).toHaveBeenCalledOnce();
    expect(await con({ tomarCupo: () => false })).toMatchObject([{ texto: 'Servidor' }]);
    expect(await con({ nube: null })).toMatchObject([{ texto: 'Servidor' }]);
  });
  it('no empieza otra respuesta si la nube ya había escrito', async () => {
    const respaldo = vi.fn(async () => que('Servidor'));
    const modelo = crearModeloPublico({ ...comunes, nube: nube(falla(true)), respaldo });
    await expect(preguntar(modelo)).rejects.toThrow('saturado');
    expect(respaldo).not.toHaveBeenCalled();
  });
  it('en el servidor atiende de a una, y se libera al terminar', async () => {
    const modelo = crearModeloPublico({ ...comunes, nube: null, respaldo: async () => que('Uno') });
    const [primera, segunda] = await Promise.allSettled([preguntar(modelo), preguntar(modelo)]);
    expect(primera.status).toBe('fulfilled');
    expect(segunda.status).toBe('rejected');
    expect(await preguntar(modelo)).toHaveLength(1);
  });
  it('sin nube ni servidor lo dice como saturación', async () => {
    const modelo = crearModeloPublico({ ...comunes, nube: null, respaldo: async () => null });
    await expect(preguntar(modelo)).rejects.toMatchObject({ motivo: 'saturado' });
  });
});

describe('cupos', () => {
  it('el diario cuenta lo ya usado y se renueva a medianoche UTC', () => {
    let ahora = Date.UTC(2026, 11, 25, 23, 59);
    const tomar = crearCupoDiario(3, 1, () => ahora);
    expect([tomar(), tomar(), tomar()]).toEqual([true, true, false]);
    ahora += 60_000;
    expect(tomar()).toBe(true);
  });
  it('cada visitante tiene su cuenta y se le renueva en una hora', () => {
    let ahora = 0;
    const turnos = crearTurnos(2, () => ahora);
    expect([turnos.tomar('a'), turnos.tomar('a'), turnos.tomar('a')]).toEqual([true, true, false]);
    expect(turnos.tomar('b')).toBe(true);
    ahora = 3_600_000;
    expect(turnos.tomar('a')).toBe(true);
  });
  it('distingue visitantes sin revelar su dirección', () => {
    const de = (ip: string) =>
      huellaDeVisitante(new Request('https://x.test', { headers: { 'CF-Connecting-IP': ip } }));
    expect(de('203.0.113.7')).toBe(de('203.0.113.7'));
    expect(de('203.0.113.7')).not.toBe(de('203.0.113.8'));
    expect(de('203.0.113.7')).not.toContain('203');
    // La misma casa cambia de dirección dentro de su bloque IPv6.
    expect(de('2001:db8:1:2::1')).toBe(de('2001:db8:1:2:aaaa:bbbb:cccc:dddd'));
    expect(de('2001:db8:1:2::1')).not.toBe(de('2001:db8:1:3::1'));
  });
});
