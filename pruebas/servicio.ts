import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';

/** Un servicio HTTP simulado en este equipo: sirve de Ollama y de proveedor de nube. */
export interface Llamada {
  ruta: string;
  // biome-ignore lint/suspicious/noExplicitAny: cuerpo tal como llega por la red.
  cuerpo: any;
  cabeceras: IncomingHttpHeaders;
}
export interface Contestacion {
  estado?: number;
  json?: unknown;
  /** Una respuesta que llega por líneas. */
  lineas?: string[];
  cabeceras?: Record<string, string>;
}

export async function abrirServicio(manejar: (l: Llamada) => Contestacion, puerto = 0) {
  const llamadas: Llamada[] = [];
  const servidor = createServer(async (peticion, respuesta) => {
    const trozos: Buffer[] = [];
    for await (const t of peticion) trozos.push(t);
    const crudo = Buffer.concat(trozos).toString();
    const llamada = {
      ruta: peticion.url ?? '/',
      cuerpo: crudo ? JSON.parse(crudo) : null,
      cabeceras: peticion.headers,
    };
    llamadas.push(llamada);
    const { estado = 200, json, lineas, cabeceras = {} } = manejar(llamada);
    respuesta.writeHead(estado, { 'Content-Type': 'application/json', ...cabeceras });
    for (const linea of lineas ?? []) {
      respuesta.write(`${linea}\n`);
      await new Promise((listo) => setTimeout(listo, 5));
    }
    respuesta.end(json === undefined ? undefined : JSON.stringify(json));
  });
  await new Promise<void>((listo) => servidor.listen(puerto, '127.0.0.1', listo));
  const url = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
  return { url, llamadas, cerrar: () => servidor.close() };
}

const trozosDe = (texto: string) => texto.match(/.{1,7}/gs) ?? [];

/** Un vector distinto según hable o no de música: basta para comprobar el orden. */
const vectorDe = (texto: string) => (/música|canción|melodía/i.test(texto) ? [1, 0] : [0, 1]);

export function comoOllama({ ruta, cuerpo }: Llamada, respuesta: string): Contestacion {
  if (ruta === '/api/version') return { json: { version: '9.9.9' } };
  if (ruta === '/api/tags') {
    const modelo = (name: string, size: number, capacidad: string) => ({
      name,
      size,
      capabilities: [capacidad],
      details: { parameter_size: '3B' },
    });
    return {
      json: {
        models: [
          modelo('grande:9b', 9e9, 'completion'),
          modelo('ligero:3b', 2e9, 'completion'),
          modelo('embeddinggemma:latest', 6e8, 'embedding'),
        ],
      },
    };
  }
  if (ruta === '/api/embed') return { json: { embeddings: cuerpo.input.map(vectorDe) } };
  if (ruta === '/api/chat' && cuerpo.model === 'ausente') {
    return { estado: 404, json: { error: 'model not found' } };
  }
  if (ruta === '/api/chat' && !cuerpo.stream) return { json: { done: true } };
  if (ruta === '/api/chat') {
    return {
      lineas: [
        ...trozosDe(respuesta).map((content) => JSON.stringify({ message: { content } })),
        JSON.stringify({ message: { content: '' }, done: true, done_reason: 'stop' }),
      ],
    };
  }
  return { estado: 404 };
}

export const CLAVE_BUENA = 'clave-buena-de-prueba';

export function comoNube(l: Llamada, respuesta: string): Contestacion {
  if (l.cabeceras.authorization !== `Bearer ${CLAVE_BUENA}`) {
    return { estado: 401, json: { error: { message: `mala: ${l.cabeceras.authorization}` } } };
  }
  if (l.ruta === '/v1/models') {
    return { json: { data: [{ id: 'redactor-2' }, { id: 'redactor-1' }, { id: 'text-embed' }] } };
  }
  return {
    cabeceras: { 'Content-Type': 'text/event-stream' },
    lineas: [
      ': latido',
      ...trozosDe(respuesta).map(
        (content) => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}`,
      ),
      `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 50, completion_tokens: 7 } })}`,
      'data: [DONE]',
    ],
  };
}
