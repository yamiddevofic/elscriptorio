import * as http from 'node:http';
import * as https from 'node:https';
import { Readable } from 'node:stream';
import { ErrorModelo, type FalloModelo } from './puerto.ts';

export const esFaltaDeMemoria = (detalle: string): boolean =>
  /system memory|out of memory|insufficient memory/i.test(detalle);

function motivoDe(estado: number, cuerpo: string, deEsteEquipo: boolean): FalloModelo {
  if (esFaltaDeMemoria(cuerpo)) return 'sin-memoria';
  // Un modelo propio no se satura por otros: si falla, es que Ollama no pudo con él.
  if (deEsteEquipo && estado >= 500 && estado !== 503) return 'averiado';
  if (/insufficient_quota|insufficient balance/i.test(cuerpo) || estado === 402) return 'sin-saldo';
  if (estado === 401 || estado === 403 || /api[ _-]?key/i.test(cuerpo)) return 'sin-credencial';
  if (estado === 404 || /model\S* .{0,80}(?:not found|not exist|decommissioned)/i.test(cuerpo))
    return 'sin-modelo';
  if (estado === 429 || estado >= 500) return 'saturado';
  return 'otro';
}

interface Peticion {
  method: string;
  headers: Record<string, string>;
  body?: string;
  signal: AbortSignal;
}

/**
 * `fetch` abandona a los cinco minutos si aún no llega la primera palabra, y un modelo sin tarjeta
 * gráfica puede tardar más en leer. Aquí solo decide la señal de quien llama.
 */
const pedirSinPrisa = (url: string, { body, ...opciones }: Peticion): Promise<Response> =>
  new Promise((listo, fallar) => {
    const { request } = url.startsWith('https:') ? https : http;
    const peticion = request(url, { ...opciones, agent: false }, (r) => {
      const estado = r.statusCode ?? 502;
      listo(new Response(Readable.toWeb(r) as unknown as BodyInit, { status: estado }));
    });
    peticion.on('error', fallar);
    peticion.end(body);
  });

/** Se acabó el tiempo que se le dio, que no es lo mismo que estar apagado. */
export const agotada = (senal: AbortSignal): boolean =>
  senal.aborted && senal.reason instanceof Error && senal.reason.name === 'TimeoutError';

interface Opciones {
  cuerpo?: unknown;
  clave?: string | undefined;
  senal: AbortSignal;
  /** Para un modelo en este equipo, que puede pasar minutos leyendo antes de contestar. */
  sinPrisa?: boolean;
}

/** Petición JSON a un servicio de IA. Convierte cualquier fallo en un motivo que la app entiende. */
export async function pedir(
  url: string,
  { cuerpo, clave, senal, sinPrisa = false }: Opciones,
): Promise<Response> {
  const peticion: Peticion = {
    method: cuerpo === undefined ? 'GET' : 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(clave && { Authorization: `Bearer ${clave}` }),
    },
    ...(cuerpo !== undefined && { body: JSON.stringify(cuerpo) }),
    signal: senal,
  };
  let respuesta: Response;
  try {
    // Una redirección podría llevar la clave a otro sitio; `node:http` nunca las sigue.
    respuesta = await (sinPrisa
      ? pedirSinPrisa(url, peticion)
      : fetch(url, { ...peticion, redirect: 'error' }));
  } catch (error) {
    throw new ErrorModelo(agotada(senal) ? 'lenta' : 'sin-conexion', error);
  }
  if (respuesta.ok) return respuesta;
  const detalle = (await respuesta.text().catch(() => '')).slice(0, 2000);
  throw new ErrorModelo(
    motivoDe(respuesta.status, detalle, sinPrisa),
    new Error(`HTTP ${respuesta.status}`),
  );
}

export async function* lineas(respuesta: Response): AsyncGenerator<string> {
  if (!respuesta.body) return;
  const texto = new TextDecoder();
  let resto = '';
  for await (const trozo of respuesta.body) {
    resto += texto.decode(trozo, { stream: true });
    const partes = resto.split('\n');
    resto = partes.pop() ?? '';
    for (const parte of partes) if (parte.trim()) yield parte.trim();
  }
  if (resto.trim()) yield resto.trim();
}
