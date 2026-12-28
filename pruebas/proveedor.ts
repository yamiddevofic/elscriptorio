import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

/**
 * Un proveedor simulado en este equipo, con el formato de sucesos de la API de mensajes.
 * Comprueba nuestro adaptador; no dice nada de la calidad de las respuestas de Claude.
 */
type Suceso = { type: string } & Record<string, unknown>;

export interface Guion {
  estado?: number;
  tipoError?: string;
  sucesos?: Suceso[];
  /** Milisegundos entre sucesos. */
  pausa?: number;
  /** Deja la respuesta abierta, como una IA que tarda. */
  colgar?: boolean;
}

export interface Peticion {
  // biome-ignore lint/suspicious/noExplicitAny: cuerpo tal como llega por la red.
  cuerpo: any;
  beta: string;
}

export async function abrirProveedor(
  guionDe: (peticion: Peticion) => Guion,
): Promise<{ url: string; servidor: Server }> {
  const servidor = createServer(async (peticion, respuesta) => {
    if (peticion.method === 'GET') {
      respuesta.writeHead(200, { 'Content-Type': 'application/json' });
      respuesta.end(JSON.stringify({ data: [], has_more: false }));
      return;
    }
    const trozos: Buffer[] = [];
    for await (const t of peticion) trozos.push(t);
    const guion = guionDe({
      cuerpo: JSON.parse(Buffer.concat(trozos).toString()),
      beta: String(peticion.headers['anthropic-beta'] ?? ''),
    });
    if (guion.estado) {
      respuesta.writeHead(guion.estado, { 'Content-Type': 'application/json' });
      const error = { type: guion.tipoError ?? 'api_error', message: 'simulado' };
      respuesta.end(JSON.stringify({ type: 'error', error }));
      return;
    }
    respuesta.writeHead(200, { 'Content-Type': 'text/event-stream' });
    for (const s of guion.sucesos ?? []) {
      respuesta.write(`event: ${s.type}\ndata: ${JSON.stringify(s)}\n\n`);
      if (guion.pausa) await new Promise((listo) => setTimeout(listo, guion.pausa));
    }
    if (!guion.colgar) respuesta.end();
  });
  await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
  return { url: `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`, servidor };
}

export const inicio: Suceso = {
  type: 'message_start',
  message: {
    id: 'msg_1',
    type: 'message',
    role: 'assistant',
    model: 'claude-opus-5-6',
    content: [],
    stop_reason: null,
    stop_sequence: null,
    usage: { input_tokens: 1000, output_tokens: 1 },
  },
};
export const cierre = (motivo: string): Suceso[] => [
  {
    type: 'message_delta',
    delta: { stop_reason: motivo, stop_sequence: null },
    usage: { output_tokens: 100 },
  },
  { type: 'message_stop' },
];
const bloque = (index: number, content_block: object, ...deltas: object[]): Suceso[] => [
  { type: 'content_block_start', index, content_block },
  ...deltas.map((delta) => ({ type: 'content_block_delta', index, delta })),
  { type: 'content_block_stop', index },
];
export const texto = (i: number, contenido: string, ...citas: string[]) =>
  bloque(
    i,
    { type: 'text', text: '', citations: [] },
    ...citas.map((source) => ({
      type: 'citations_delta',
      citation: {
        type: 'search_result_location',
        source,
        title: 't',
        cited_text: 'c',
        search_result_index: 0,
        start_block_index: 0,
        end_block_index: 1,
      },
    })),
    { type: 'text_delta', text: contenido },
  );
export const herramienta = (i: number, name: string, entrada: object) =>
  bloque(
    i,
    { type: 'tool_use', id: `toolu_${i}`, name, input: {} },
    { type: 'input_json_delta', partial_json: JSON.stringify(entrada) },
  );
