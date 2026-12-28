import { pideDetalle } from '../dominio/intencion.ts';
import { componer, reunirPasajes, separarCitas, sinPasajes, sinPensar } from './pasajes.ts';
import { ErrorModelo, type ModeloDeRespuesta } from './puerto.ts';
import { esFaltaDeMemoria, lineas, pedir } from './red.ts';

/**
 * Sin tarjeta gráfica, leer es lo que más tarda: en un portátil con ahorro de energía, unas diez
 * palabras por segundo. Se busca en todo el Catecismo, pero solo se leen los más pertinentes.
 */
const PASAJES = 5;
const LARGO_PASAJES = 2200;
const VUELTAS = 1;
const LARGO_VUELTA = 500;
/** Apagado, Ollama rechaza al instante: esperar más solo cuenta cuando el equipo está ocupado. */
const ESPERA_DETECCION = 6000;
const ESPERA_PRUEBA = 300_000;
/** Con esto sobra para tres frases. Si el modelo se lo gasta pensando, se repite con más. */
const SALIDA = 320;
const SALIDA_AMPLIA = 900;
const SALIDA_PENSANDO = 2500;

export interface ModeloInstalado {
  nombre: string;
  bytes: number;
  parametros: string;
  redacta: boolean;
  vectoriza: boolean;
  /** Ya está en la memoria: no tiene que caber otra vez. */
  cargado: boolean;
}

export interface EstadoOllama {
  disponible: boolean;
  /** No contestó a tiempo: está abierto, pero el equipo anda muy ocupado. */
  tarda: boolean;
  version: string | null;
  modelos: ModeloInstalado[];
}

export interface Ollama {
  readonly url: string;
  detectar(): Promise<EstadoOllama>;
  modelo(nombre: string): ModeloDeRespuesta;
  /** Carga el modelo y le pide una palabra: demuestra que de verdad puede responder. */
  probar(nombre: string): Promise<void>;
  vectorizar(modelo: string, textos: string[], senal: AbortSignal): Promise<Float32Array[]>;
}

interface Etiqueta {
  name: string;
  size: number;
  capabilities?: string[];
  details?: { parameter_size?: string };
}

const APAGADO: EstadoOllama = { disponible: false, tarda: false, version: null, modelos: [] };

export function crearOllama(url: string): Ollama {
  const leer = async (ruta: string) =>
    (await pedir(`${url}${ruta}`, { senal: AbortSignal.timeout(ESPERA_DETECCION) })).json();

  let ultimo: string | null = null;
  /** Dos modelos a la vez no caben en un equipo corriente: al cambiar, se suelta el anterior. */
  const soltarAnterior = async (nombre: string) => {
    const anterior = ultimo;
    ultimo = nombre;
    if (!anterior || anterior === nombre) return;
    const cuerpo = { model: anterior, keep_alive: 0 };
    await pedir(`${url}/api/generate`, {
      senal: AbortSignal.timeout(ESPERA_DETECCION),
      cuerpo,
    }).catch(() => {});
  };

  return {
    url,
    async detectar() {
      try {
        const [{ version }, { models }, enMemoria] = await Promise.all([
          leer('/api/version'),
          leer('/api/tags'),
          leer('/api/ps').catch(() => ({ models: [] })),
        ]);
        const cargados = new Set((enMemoria.models as Etiqueta[]).map((m) => m.name));
        const modelos = (models as Etiqueta[]).map((m) => {
          // Las versiones antiguas no declaran capacidades: se deduce por el nombre.
          const vectoriza = m.capabilities?.includes('embedding') ?? /embed/i.test(m.name);
          return {
            nombre: m.name,
            bytes: m.size,
            parametros: m.details?.parameter_size ?? '',
            redacta: m.capabilities?.includes('completion') ?? !vectoriza,
            vectoriza,
            cargado: cargados.has(m.name),
          };
        });
        return {
          disponible: true,
          tarda: false,
          version,
          modelos: modelos.sort((a, b) => a.bytes - b.bytes),
        };
      } catch (error) {
        const tarda = error instanceof ErrorModelo && error.motivo === 'lenta';
        return { ...APAGADO, tarda };
      }
    },

    async probar(nombre) {
      await soltarAnterior(nombre);
      await pedir(`${url}/api/chat`, {
        senal: AbortSignal.timeout(ESPERA_PRUEBA),
        sinPrisa: true,
        cuerpo: {
          model: nombre,
          stream: false,
          think: false,
          options: { num_predict: 1 },
          messages: [{ role: 'user', content: 'Hola' }],
        },
      });
    },

    async vectorizar(modelo, textos, senal) {
      const cuerpo = { model: modelo, input: textos };
      const datos = await (await pedir(`${url}/api/embed`, { senal, cuerpo })).json();
      const vectores = datos.embeddings as number[][] | undefined;
      if (vectores?.length !== textos.length) throw new ErrorModelo('otro', 'faltan vectores');
      return vectores.map((v) => Float32Array.from(v));
    },

    modelo: (nombre) => ({
      async *responder(pregunta, historial, herramientas, senal, contexto, conFuentes) {
        const numerales = yield* reunirPasajes(
          pregunta,
          historial,
          herramientas,
          PASAJES,
          LARGO_PASAJES,
        );
        if (numerales.length === 0 && !conFuentes) return yield* sinPasajes(herramientas);
        yield { tipo: 'leyendo', cuantos: numerales.length };
        const previas = historial
          .slice(-VUELTAS)
          .map((v) => ({ ...v, respuesta: v.respuesta.slice(0, LARGO_VUELTA) }));
        const mensajes = componer(pregunta, previas, numerales, contexto, herramientas.antiguo);
        const salida = pideDetalle(pregunta) ? SALIDA_AMPLIA : SALIDA;
        let motivo = '';

        async function* trozos(maximo = salida): AsyncGenerator<string> {
          const respuesta = await pedir(`${url}/api/chat`, {
            senal,
            sinPrisa: true,
            cuerpo: {
              model: nombre,
              stream: true,
              think: false,
              keep_alive: '10m',
              options: {
                num_ctx: 8192,
                num_predict: maximo,
                temperature: 0.2,
                repeat_penalty: 1.1,
                repeat_last_n: 256,
              },
              messages: mensajes,
            },
          });
          let escribio = false;
          for await (const linea of lineas(respuesta)) {
            const suceso = JSON.parse(linea);
            if (suceso.error)
              throw new ErrorModelo(
                esFaltaDeMemoria(String(suceso.error)) ? 'sin-memoria' : 'averiado',
                new Error('Ollama interrumpió la respuesta.'),
              );
            if (suceso.message?.content) {
              escribio = true;
              yield suceso.message.content as string;
            }
            motivo = suceso.done_reason ?? motivo;
          }
          // Hay modelos que piensan aunque se les pida que no: lo ya leído no se vuelve a leer.
          if (!escribio && motivo === 'length' && maximo < SALIDA_PENSANDO)
            yield* trozos(SALIDA_PENSANDO);
        }

        try {
          await soltarAnterior(nombre);
          yield* separarCitas(sinPensar(trozos()));
        } catch (error) {
          if (senal.aborted) return;
          throw error instanceof ErrorModelo ? error : new ErrorModelo('otro', error);
        }
        yield { tipo: 'fin', motivo: motivo === 'stop' ? 'completa' : 'cortada' };
      },
    }),
  };
}
