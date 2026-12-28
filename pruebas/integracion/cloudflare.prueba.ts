import { afterEach, describe, expect, it, vi } from 'vitest';
import { modeloCompatible } from '../../src/ia/compatible.ts';
import { leerConfiguracion } from '../../src/servidor/config.ts';
import { NUMERALES, reunir } from '../ayudas.ts';

afterEach(() => vi.unstubAllGlobals());

const herramientas = { buscar: async () => NUMERALES.slice(0, 2), abrir: () => [] };

describe('proveedor público', () => {
  it('envía los límites y la clave, y anota el consumo sin la pregunta', async () => {
    let pedido: { url: string; opciones: RequestInit } | null = null;
    vi.stubGlobal('fetch', async (url: string, opciones: RequestInit) => {
      pedido = { url, opciones };
      const trozo = (datos: unknown) => `data: ${JSON.stringify(datos)}\n\n`;
      return new Response(
        trozo({ choices: [{ delta: { reasoning_content: 'Pienso…' } }] }) +
          trozo({ choices: [{ delta: { content: 'Hay una fuente [1].' } }] }) +
          trozo({ choices: [{ delta: {}, finish_reason: 'stop' }] }) +
          trozo({ choices: [], usage: { prompt_tokens: 900, completion_tokens: 40 } }) +
          'data: [DONE]\n\n',
      );
    });
    const modelo = modeloCompatible({ url: 'https://nube.test/v1', clave: 'secreta' }, 'm', {
      max_completion_tokens: 700,
      chat_template_kwargs: { enable_thinking: false },
    });
    const sucesos = await reunir(
      modelo.responder('¿Hay fuente?', [], herramientas, new AbortController().signal),
    );
    const { url, opciones } = pedido as unknown as { url: string; opciones: RequestInit };
    expect(url).toBe('https://nube.test/v1/chat/completions');
    expect(opciones.headers).toMatchObject({ Authorization: 'Bearer secreta' });
    expect(JSON.parse(String(opciones.body))).toMatchObject({
      model: 'm',
      max_completion_tokens: 700,
      chat_template_kwargs: { enable_thinking: false },
    });
    expect(sucesos).toContainEqual({ tipo: 'cita', numero: 1 });
    expect(JSON.stringify(sucesos)).not.toContain('Pienso');
    expect(sucesos.find((s) => s.tipo === 'consumo')).toMatchObject({
      consumo: { modelo: 'm', entrada: 900, salida: 40, usd: 0 },
    });
    expect(sucesos.at(-1)).toEqual({ tipo: 'fin', motivo: 'completa' });
  });
});

describe('configuración de la IA pública', () => {
  const claves = {
    CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32),
    CLOUDFLARE_API_TOKEN: 'clave-de-prueba-sin-valor',
  };
  it('está apagada mientras no se encienda, y nunca aplica en modo local', () => {
    expect(leerConfiguracion({ MODO: 'publico', ...claves }).iaPublica).toBeNull();
    expect(leerConfiguracion({ MODO: 'local', IA_PUBLICA: 'si', ...claves }).iaPublica).toBeNull();
  });
  it('necesita con qué responder, y no arranca con la mitad de los datos', () => {
    expect(leerConfiguracion({ IA_PUBLICA: 'si' }).iaPublica).toBeNull();
    expect(
      leerConfiguracion({ IA_PUBLICA: 'si', MODELO_RESPALDO: 'ligero:3b' }).iaPublica,
    ).toMatchObject({ cloudflare: null, respaldo: 'ligero:3b' });
    expect(leerConfiguracion({ IA_PUBLICA: 'si', ...claves }).iaPublica).toMatchObject({
      cloudflare: { cuenta: claves.CLOUDFLARE_ACCOUNT_ID },
      porVisitante: 10,
    });
    expect(() =>
      leerConfiguracion({ CLOUDFLARE_ACCOUNT_ID: claves.CLOUDFLARE_ACCOUNT_ID }),
    ).toThrow('CLOUDFLARE_API_TOKEN');
  });
});
