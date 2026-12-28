import type { Numeral } from '../dominio/catecismo.ts';

/** Una vuelta anterior de la conversación. Vive en la pestaña: el servidor no la guarda. */
export interface Vuelta {
  pregunta: string;
  respuesta: string;
}

export interface Consumo {
  modelo: string;
  entrada: number;
  salida: number;
  cache: number;
  usd: number;
  ms: number;
}

export interface LibroDeConsumo {
  anotar(consumo: Consumo): void;
  gastadoEsteMes(): number;
  /** Respuestas de este modelo desde la medianoche UTC. */
  usadasHoy(modelo: string): number;
}

/** Lo único que el modelo puede hacer con la biblioteca: leerla. */
export interface Herramientas {
  /** Se consulta un catecismo antiguo y no el actual: cambia lo que se le pide al modelo (ADR-013). */
  antiguo?: boolean;
  /** Con qué se busca cuando la pregunta trata de un texto seleccionado (`adjunto.ts`). */
  busqueda?: string | undefined;
  /** Lo que la persona aprobó en su diccionario, por si ningún pasaje responde. */
  definicion?: string | undefined;
  buscar(consulta: string): Promise<Numeral[]>;
  abrir(desde: number, hasta: number): Numeral[];
}

export type SucesoModelo =
  | { tipo: 'consulta'; texto: string }
  /** Un modelo local empieza a leer: puede tardar un rato en escribir. */
  | { tipo: 'leyendo'; cuantos: number }
  | { tipo: 'texto'; texto: string }
  /** El modelo se apoyó en este numeral. Falta comprobar que se haya consultado. */
  | { tipo: 'cita'; numero: number }
  /** Lo escrito hasta ahora era un borrador previo a otra búsqueda. */
  | { tipo: 'borrador' }
  | { tipo: 'consumo'; consumo: Consumo }
  | { tipo: 'fin'; motivo: 'completa' | 'cortada' | 'rechazada' };

export type FalloModelo =
  | 'sin-credencial'
  | 'sin-saldo'
  | 'sin-modelo'
  /** El modelo no cabe en la memoria libre del equipo. */
  | 'sin-memoria'
  /** Ollama está abierto, pero no pudo usar el modelo. */
  | 'averiado'
  | 'saturado'
  | 'sin-conexion'
  /** Está conectada, pero no contestó en el tiempo que se le dio. */
  | 'lenta'
  | 'otro';

export class ErrorModelo extends Error {
  readonly motivo: FalloModelo;
  constructor(motivo: FalloModelo, causa: unknown) {
    super(`El proveedor de IA falló: ${motivo}.`, { cause: causa });
    this.motivo = motivo;
  }
}

/** Puerto hacia el proveedor (ADR-004). El resto de la aplicación no sabe cuál es. */
export interface ModeloDeRespuesta {
  responder(
    pregunta: string,
    historial: Vuelta[],
    herramientas: Herramientas,
    senal: AbortSignal,
    /** Lo que se sabe de la persona, ya redactado (`contexto.ts`). Vacío si no hay nada. */
    contexto?: string,
    /** Hay textos complementarios disponibles en el contexto de esta pregunta. */
    conFuentes?: boolean,
  ): AsyncIterable<SucesoModelo>;
}
