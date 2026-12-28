import { createHash } from 'node:crypto';
import type { RepositorioAjustes } from '../dominio/ajustes.ts';
import { llano } from '../dominio/palabras.ts';
import type { Ollama } from '../ia/ollama.ts';

/** Formato que pide EmbeddingGemma; a otros modelos no les perjudica. */
export const comoDocumento = (titulo: string, texto: string) => `title: ${titulo} | text: ${texto}`;
/** Dos textos que solo cambian en signos o tildes significan lo mismo: no hay que recalcular. */
export const huellaDe = (texto: string) => createHash('sha256').update(llano(texto)).digest('hex');
export const comoConsulta = (texto: string) => `task: search result | query: ${texto}`;

export const producto = (a: Float32Array, b: Float32Array) => {
  let suma = 0;
  for (let i = 0; i < a.length; i++) suma += (a[i] ?? 0) * (b[i] ?? 0);
  return suma;
};

export interface Vectorizador {
  /** El modelo en uso; nulo si la búsqueda por significado está desactivada. */
  modelo(): string | null;
  /** Nulo si no se pudo a tiempo: quien llama sigue solo con palabras. */
  consulta(texto: string): Promise<Float32Array | null>;
  documentos(textos: string[]): Promise<Float32Array[]>;
}

/** Si el modelo tarda más, se responde solo con palabras. */
const ESPERA_CONSULTA = 8000;
const ESPERA_DOCUMENTOS = 120_000;
/** Una misma pregunta se busca a la vez en el Catecismo y en el cuaderno: se calcula una vez. */
const RECIENTES = 20;

export function crearVectorizador(
  ollama: Pick<Ollama, 'vectorizar'>,
  ajustes: RepositorioAjustes,
): Vectorizador {
  const recientes = new Map<string, Promise<Float32Array | null>>();
  const modelo = () => {
    const { busquedaPorSignificado, modeloEmbeddings } = ajustes.leer();
    return busquedaPorSignificado ? modeloEmbeddings : null;
  };

  return {
    modelo,
    consulta(texto) {
      const nombre = modelo();
      if (!nombre) return Promise.resolve(null);
      const clave = `${nombre}\n${texto}`;
      const conocido = recientes.get(clave);
      if (conocido) return conocido;
      const pedido = ollama
        .vectorizar(nombre, [comoConsulta(texto)], AbortSignal.timeout(ESPERA_CONSULTA))
        .then(([v]) => v ?? null)
        .catch(() => {
          recientes.delete(clave);
          return null;
        });
      recientes.set(clave, pedido);
      const [antigua] = recientes.keys();
      if (recientes.size > RECIENTES && antigua) recientes.delete(antigua);
      return pedido;
    },
    async documentos(textos) {
      const nombre = modelo();
      if (!nombre) return [];
      return ollama.vectorizar(nombre, textos, AbortSignal.timeout(ESPERA_DOCUMENTOS));
    },
  };
}
