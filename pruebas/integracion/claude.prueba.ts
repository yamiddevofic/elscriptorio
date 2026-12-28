import type { Server } from 'node:http';
import Anthropic from '@anthropic-ai/sdk';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { costo, modeloClaude } from '../../src/ia/claude.ts';
import { ErrorModelo, type Herramientas } from '../../src/ia/puerto.ts';
import { NUMERALES, reunir } from '../ayudas.ts';
import {
  abrirProveedor,
  cierre,
  type Guion,
  herramienta,
  inicio,
  type Peticion,
  texto,
} from '../proveedor.ts';

let servidor: Server;
let cliente: Anthropic;
let guiones: Guion[] = [];
let peticiones: Peticion[] = [];

beforeAll(async () => {
  const proveedor = await abrirProveedor((peticion) => {
    peticiones.push(peticion);
    return guiones.shift() ?? {};
  });
  servidor = proveedor.servidor;
  cliente = new Anthropic({ baseURL: proveedor.url, apiKey: 'clave-de-prueba', maxRetries: 0 });
});
afterAll(() => {
  servidor.closeAllConnections();
  servidor.close();
});
beforeEach(() => {
  guiones = [];
  peticiones = [];
});

const herramientas: Herramientas = {
  buscar: async () => NUMERALES.slice(2, 3),
  abrir: () => [],
};
const responder = (senal = new AbortController().signal) =>
  modeloClaude('claude-opus-5-6', cliente).responder('¿Qué es?', [], herramientas, senal);

describe('modeloClaude', () => {
  it('busca, descarta el borrador y responde con citas detrás de su frase', async () => {
    guiones = [
      {
        sucesos: [
          inicio,
          ...texto(0, 'Voy a buscar.'),
          ...herramienta(1, 'buscar_catecismo', { palabras: 'jardín' }),
          ...cierre('tool_use'),
        ],
      },
      {
        sucesos: [
          inicio,
          ...texto(0, 'Hay un jardín.', 'catecismo:3', 'catecismo:3', 'https://otra.test'),
          ...texto(1, ' Nada más.'),
          ...cierre('end_turn'),
        ],
      },
    ];
    const sucesos = await reunir(responder());
    expect(sucesos.filter((s) => s.tipo !== 'consumo')).toEqual([
      { tipo: 'texto', texto: 'Voy a buscar.' },
      { tipo: 'borrador' },
      { tipo: 'consulta', texto: 'jardín' },
      { tipo: 'texto', texto: 'Hay un jardín.' },
      { tipo: 'cita', numero: 3 },
      { tipo: 'texto', texto: ' Nada más.' },
      { tipo: 'fin', motivo: 'completa' },
    ]);
    expect(sucesos.filter((s) => s.tipo === 'consumo')).toHaveLength(2);

    const [primera, segunda] = peticiones;
    expect(primera?.beta).toContain('server-side-fallback-2026-07-01');
    expect(primera?.cuerpo).toMatchObject({
      model: 'claude-opus-5-6',
      stream: true,
      fallbacks: 'default',
      output_config: { effort: 'medium' },
    });
    // El numeral viaja con su origen y un bloque por párrafo.
    const resultado = segunda?.cuerpo.messages.at(-1).content[0];
    expect(resultado).toMatchObject({ type: 'tool_result', tool_use_id: 'toolu_1' });
    expect(resultado.content[0]).toMatchObject({
      type: 'search_result',
      source: 'catecismo:3',
      citations: { enabled: true },
    });
    expect(resultado.content[0].content).toHaveLength(2);
  });

  it.each([
    ['refusal', 'rechazada'],
    ['max_tokens', 'cortada'],
  ])('%s termina como «%s»', async (motivo, esperado) => {
    guiones = [{ sucesos: [inicio, ...texto(0, 'Algo'), ...cierre(motivo)] }];
    expect((await reunir(responder())).at(-1)).toEqual({ tipo: 'fin', motivo: esperado });
  });

  it.each([
    [401, 'authentication_error', 'sin-credencial'],
    [403, 'permission_error', 'sin-credencial'],
    [402, 'billing_error', 'sin-saldo'],
    [429, 'rate_limit_error', 'saturado'],
    [529, 'overloaded_error', 'saturado'],
    [400, 'invalid_request_error', 'otro'],
  ])('un %i se explica como «%s» → %s', async (estado, tipoError, motivo) => {
    guiones = [{ estado, tipoError }];
    const error = await reunir(responder()).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorModelo);
    expect((error as ErrorModelo).motivo).toBe(motivo);
  });

  it('sin red lo dice', async () => {
    const aislado = new Anthropic({ baseURL: 'http://127.0.0.1:1', apiKey: 'x', maxRetries: 0 });
    const flujo = modeloClaude('claude-opus-5-6', aislado).responder(
      '¿?',
      [],
      herramientas,
      new AbortController().signal,
    );
    await expect(reunir(flujo)).rejects.toMatchObject({ motivo: 'sin-conexion' });
  });

  it('al detenerla, calla sin error', async () => {
    guiones = [{ sucesos: [inicio, ...texto(0, 'Empiezo')], colgar: true }];
    const control = new AbortController();
    const recibidos: string[] = [];
    for await (const s of responder(control.signal)) {
      recibidos.push(s.tipo);
      control.abort();
    }
    expect(recibidos).toEqual(['texto']);
  });
});

describe('costo', () => {
  const uso = {
    input_tokens: 1_000_000,
    output_tokens: 1_000_000,
    cache_creation_input_tokens: 1_000_000,
    cache_read_input_tokens: 1_000_000,
  } as Anthropic.Beta.BetaUsage;
  it('suma entrada, escritura y lectura de caché, y salida', () => {
    expect(costo('claude-opus-5-6', uso).usd).toBeCloseTo(4 + 4 * 1.25 + 0.2 + 20);
  });
  it('un modelo desconocido se cuenta caro, nunca gratis', () => {
    expect(costo('otro', uso).usd).toBeGreaterThan(costo('claude-opus-5-6', uso).usd);
  });
});
