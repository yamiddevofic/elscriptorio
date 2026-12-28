import Anthropic from '@anthropic-ai/sdk';
import { betaZodTool } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { type Numeral, TOTAL_NUMERALES } from '../dominio/catecismo.ts';
import { textoCompleto } from '../dominio/cita.ts';
import { INSTRUCCIONES, INSTRUCCIONES_ANTIGUAS } from './instrucciones.ts';
import {
  type Consumo,
  ErrorModelo,
  type FalloModelo,
  type Herramientas,
  type ModeloDeRespuesta,
  type SucesoModelo,
  type Vuelta,
} from './puerto.ts';

export const MODELOS = ['claude-opus-5-6', 'claude-sonnet-5-6'] as const;
export type Modelo = (typeof MODELOS)[number];

/** Dólares por millón de tokens: entrada, salida y lectura de caché. Revisado: 2026-12-25. */
const PRECIOS: Record<string, [entrada: number, salida: number, cache: number]> = {
  'claude-opus-5-6': [4, 20, 0.2],
  'claude-sonnet-5-6': [2, 10, 0.1],
};
/** Si contesta un modelo de respaldo sin precio conocido, se cuenta el más caro posible. */
const PRECIO_MAXIMO: [number, number, number] = [5, 25, 0.5];

const PREFIJO = 'catecismo:';
const MAX_VUELTAS = 6;

/** Cada párrafo va en su bloque para que la cita señale el párrafo y no el numeral entero. */
const comoResultados = (numerales: Numeral[]) =>
  numerales.length === 0
    ? 'No se encontró ningún numeral. Prueba con otras palabras.'
    : numerales.map((n) => ({
        type: 'search_result' as const,
        source: `${PREFIJO}${n.numero}`,
        title: n.antiguo
          ? `Catecismo de ${n.antiguo.libro}. ${n.titulo}`
          : `Catecismo, numeral ${n.numero}. ${n.epigrafe ?? n.titulo}`,
        content: textoCompleto(n)
          .split('\n')
          .map((text) => ({ type: 'text' as const, text })),
        citations: { enabled: true },
      }));

export function costo(modelo: string, uso: Anthropic.Beta.BetaUsage): Omit<Consumo, 'ms'> {
  const [entrada, salida, cache] = PRECIOS[modelo] ?? PRECIO_MAXIMO;
  const escrita = uso.cache_creation_input_tokens ?? 0;
  const leida = uso.cache_read_input_tokens ?? 0;
  return {
    modelo,
    entrada: uso.input_tokens + escrita,
    salida: uso.output_tokens,
    cache: leida,
    usd:
      (uso.input_tokens * entrada +
        escrita * entrada * 1.25 +
        leida * cache +
        uso.output_tokens * salida) /
      1_000_000,
  };
}

function clasificar(error: unknown): FalloModelo {
  if (error instanceof Anthropic.CredentialsError) return 'sin-credencial';
  if (error instanceof Anthropic.AuthenticationError) return 'sin-credencial';
  if (error instanceof Anthropic.PermissionDeniedError) return 'sin-credencial';
  if (error instanceof Anthropic.PaymentRequiredError) return 'sin-saldo';
  if (error instanceof Anthropic.RateLimitError) return 'saturado';
  if (error instanceof Anthropic.OverloadedError) return 'saturado';
  if (error instanceof Anthropic.APIConnectionError) return 'sin-conexion';
  return 'otro';
}

/** Adaptador de Claude. La credencial la resuelve el SDK: variable de entorno o sesión de `ant`. */
export function modeloClaude(
  modelo: string,
  cliente = new Anthropic({ timeout: 120_000 }),
): ModeloDeRespuesta & { comprobar(): Promise<void> } {
  return {
    /** Lista los modelos: valida la credencial sin gastar tokens. */
    async comprobar() {
      try {
        await cliente.models.list({ limit: 1 });
      } catch (error) {
        throw new ErrorModelo(clasificar(error), error);
      }
    },
    async *responder(pregunta, historial, herramientas, senal, contexto) {
      try {
        yield* conversar(cliente, modelo, pregunta, historial, herramientas, senal, contexto);
      } catch (error) {
        if (senal.aborted) return;
        throw new ErrorModelo(clasificar(error), error);
      }
    },
  };
}

async function* conversar(
  cliente: Anthropic,
  modelo: string,
  pregunta: string,
  historial: Vuelta[],
  { buscar, abrir, antiguo = false }: Herramientas,
  senal: AbortSignal,
  contexto = '',
): AsyncGenerator<SucesoModelo> {
  const numero = z.number().int().min(1).max(TOTAL_NUMERALES);
  const ejecutor = cliente.beta.messages.toolRunner(
    {
      model: modelo,
      max_tokens: 16_000,
      max_iterations: MAX_VUELTAS,
      stream: true,
      // Sin hilo en el proveedor: no se guarda allí más de lo imprescindible.
      thread: false,
      output_config: { effort: 'medium' },
      cache_control: { type: 'ephemeral' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: antiguo ? INSTRUCCIONES_ANTIGUAS : INSTRUCCIONES,
      tools: [
        betaZodTool({
          name: 'buscar_catecismo',
          description:
            `Busca ${antiguo ? 'pasajes del catecismo de Astete (1787)' : 'numerales del Catecismo de la Iglesia Católica'} por palabras. Usa de una a cuatro ` +
            'palabras del vocabulario del Catecismo («bautismo niños», no «por qué bautizan bebés»). ' +
            'Puedes hacer varias búsquedas a la vez.',
          inputSchema: z.object({ palabras: z.string().min(2).max(120) }),
          run: async ({ palabras }) => comoResultados(await buscar(palabras)),
        }),
        betaZodTool({
          name: 'abrir_numerales',
          description:
            `Lee ${antiguo ? 'pasajes' : 'numerales'} consecutivos del Catecismo, hasta doce. Úsala cuando la persona cite un ` +
            'numeral o para leer el contexto de uno que ya encontraste.',
          inputSchema: z.object({ desde: numero, hasta: numero }),
          run: ({ desde, hasta }) => comoResultados(abrir(desde, hasta)),
        }),
      ],
      messages: [
        ...historial.flatMap((v): Anthropic.Beta.BetaMessageParam[] => [
          { role: 'user', content: v.pregunta },
          { role: 'assistant', content: v.respuesta },
        ]),
        { role: 'user', content: contexto ? `${contexto}\n\nPregunta: ${pregunta}` : pregunta },
      ],
    },
    { signal: senal },
  );

  let ultima: Anthropic.Beta.BetaMessage | undefined;
  for await (const flujo of ejecutor) {
    const inicio = performance.now();
    let escribio = false;
    // Las citas de un bloque se entregan al cerrarlo, detrás de la frase que respaldan.
    const citados = new Set<number>();
    for await (const suceso of flujo) {
      if (suceso.type === 'content_block_stop') {
        for (const numero of citados) yield { tipo: 'cita', numero };
        citados.clear();
      }
      if (suceso.type !== 'content_block_delta') continue;
      if (suceso.delta.type === 'text_delta' && suceso.delta.text) {
        escribio = true;
        yield { tipo: 'texto', texto: suceso.delta.text };
      } else if (
        suceso.delta.type === 'citations_delta' &&
        suceso.delta.citation.type === 'search_result_location'
      ) {
        const { source } = suceso.delta.citation;
        if (source.startsWith(PREFIJO)) citados.add(Number(source.slice(PREFIJO.length)));
      }
    }
    ultima = await flujo.finalMessage();
    const ms = Math.round(performance.now() - inicio);
    yield { tipo: 'consumo', consumo: { ...costo(ultima.model, ultima.usage), ms } };

    if (ultima.stop_reason !== 'tool_use') break;
    if (escribio) yield { tipo: 'borrador' };
    for (const bloque of ultima.content) {
      if (bloque.type !== 'tool_use') continue;
      const entrada = bloque.input as { palabras?: unknown; desde?: unknown };
      yield { tipo: 'consulta', texto: String(entrada.palabras ?? `numeral ${entrada.desde}`) };
    }
  }

  const motivo = ultima?.stop_reason;
  yield {
    tipo: 'fin',
    motivo: motivo === 'end_turn' ? 'completa' : motivo === 'refusal' ? 'rechazada' : 'cortada',
  };
}
