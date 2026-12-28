import { describe, expect, it } from 'vitest';
import { leerConfiguracion } from '../../src/servidor/config.ts';

describe('leerConfiguracion', () => {
  it('por defecto es pública y solo escucha en este equipo', () => {
    expect(leerConfiguracion({})).toMatchObject({
      modoLocal: false,
      anfitrion: '127.0.0.1',
      topeMensualUsd: 5,
    });
  });
  it('no permite servir el modo local a otros equipos', () => {
    expect(() => leerConfiguracion({ MODO: 'local', ANFITRION: '0.0.0.0' })).toThrow('ANFITRION');
    expect(leerConfiguracion({ MODO: 'local' }).modoLocal).toBe(true);
  });
  it('nombra la variable errónea sin mostrar su valor', () => {
    const leer = () => leerConfiguracion({ PUERTO: 'valor-secreto' });
    expect(leer).toThrow('PUERTO');
    expect(leer).not.toThrow('valor-secreto');
  });
});
