import { componer, reunirPasajes, separarCitas, sinPasajes, sinPensar } from './pasajes.ts';
import { ErrorModelo, type ModeloDeRespuesta } from './puerto.ts';
import { lineas, pedir } from './red.ts';

const PASAJES = 8;
const ESPERA_LISTA = 15_000;

export interface Conexion {
  url: string;
  clave: string | undefined;
}

/** Adaptador para los proveedores que hablan el protocolo de OpenAI. */
export function modeloCompatible(
  { url, clave }: Conexion,
  modelo: string,
  /** Parámetros propios de un proveedor, como el largo máximo. */
  extras: Record<string, unknown> = {},
): ModeloDeRespuesta {
  return {
    async *responder(pregunta, historial, herramientas, senal, contexto, conFuentes) {
      const numerales = yield* reunirPasajes(pregunta, historial, herramientas, PASAJES);
      if (numerales.length === 0 && !conFuentes) return yield* sinPasajes(herramientas);
      const inicio = performance.now();
      let final = '';
      let entrada = 0;
      let salida = 0;

      async function* trozos() {
        const respuesta = await pedir(`${url}/chat/completions`, {
          clave,
          senal,
          cuerpo: {
            model: modelo,
            stream: true,
            ...extras,
            messages: componer(pregunta, historial, numerales, contexto, herramientas.antiguo),
          },
        });
        for await (const linea of lineas(respuesta)) {
          if (!linea.startsWith('data:')) continue;
          const dato = linea.slice(5).trim();
          if (dato === '[DONE]') return;
          const suceso = JSON.parse(dato);
          if (suceso.error) throw new Error('El proveedor interrumpió la respuesta.');
          entrada = suceso.usage?.prompt_tokens ?? entrada;
          salida = suceso.usage?.completion_tokens ?? salida;
          const opcion = suceso.choices?.[0];
          final = opcion?.finish_reason ?? final;
          if (opcion?.delta?.content) yield opcion.delta.content as string;
        }
      }

      try {
        yield* separarCitas(sinPensar(trozos()));
      } catch (error) {
        if (senal.aborted) return;
        throw error instanceof ErrorModelo ? error : new ErrorModelo('otro', error);
      }
      const ms = Math.round(performance.now() - inicio);
      // Cada proveedor tiene sus precios: el gasto en dólares solo se calcula con Claude.
      yield { tipo: 'consumo', consumo: { modelo, entrada, salida, cache: 0, usd: 0, ms } };
      yield {
        tipo: 'fin',
        motivo:
          final === 'stop' ? 'completa' : final === 'content_filter' ? 'rechazada' : 'cortada',
      };
    },
  };
}

const NO_CONVERSAN =
  /embed|whisper|tts|speech|audio|transcri|dall-e|image|imagen|veo|moderation|rerank|realtime|guard|ocr/i;

/** Los modelos disponibles con esta clave. Si `rutaClave` existe, comprueba antes la clave. */
export async function listarCompatible(
  { url, clave }: Conexion,
  rutaClave?: string,
): Promise<string[]> {
  const senal = AbortSignal.timeout(ESPERA_LISTA);
  if (rutaClave) await pedir(`${url}${rutaClave}`, { clave, senal });
  const datos = await (await pedir(`${url}/models`, { clave, senal })).json();
  const lista: { id?: unknown }[] = Array.isArray(datos) ? datos : (datos.data ?? []);
  return lista
    .map((m) => String(m.id ?? '').replace(/^models\//, ''))
    .filter((id) => id && !NO_CONVERSAN.test(id))
    .sort();
}
