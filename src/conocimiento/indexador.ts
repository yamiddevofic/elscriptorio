import { type Numeral, type RepositorioCatecismo, TOTAL_NUMERALES } from '../dominio/catecismo.ts';
import { textoCompleto } from '../dominio/cita.ts';
import type { Ollama } from '../ia/ollama.ts';
import type { AlmacenDeVectores } from '../persistencia/vectores.ts';
import { comoDocumento, huellaDe } from './vectorizador.ts';

const LOTE = 4;

/** «(cf. Jn 3, 16)» no dice de qué trata el numeral y desviaría el parecido. */
const REFERENCIA = /\s*\((?=[^()]*\d)[^()]*\)/g;
export const documentoDe = (n: Numeral) =>
  comoDocumento(n.epigrafe ?? n.titulo, textoCompleto(n).replace(REFERENCIA, ''));

export interface EstadoIndice {
  hechos: number;
  total: number;
  enMarcha: boolean;
  fallo: boolean;
}

export interface Indexador {
  estado(modelo: string): EstadoIndice;
  /** Calcula lo que falte. Se puede interrumpir: al volver sigue donde iba. */
  iniciar(modelo: string): Promise<void>;
  detener(): void;
}

export function crearIndexador(
  catecismo: RepositorioCatecismo,
  vectores: AlmacenDeVectores,
  ollama: Pick<Ollama, 'vectorizar'>,
): Indexador {
  let marcha: { modelo: string; control: AbortController } | null = null;
  let fallo = false;

  const pendientes = (modelo: string) => {
    const huellas = vectores.huellas(modelo);
    return catecismo
      .rango(1, TOTAL_NUMERALES)
      .map((n) => ({ numero: n.numero, texto: documentoDe(n) }))
      .map((d) => ({ ...d, huella: huellaDe(d.texto) }))
      .filter((d) => huellas.get(d.numero) !== d.huella);
  };

  return {
    estado(modelo) {
      const total = catecismo.total();
      return {
        total,
        hechos: total - pendientes(modelo).length,
        enMarcha: marcha?.modelo === modelo,
        fallo,
      };
    },
    async iniciar(modelo) {
      if (marcha) return;
      const control = new AbortController();
      marcha = { modelo, control };
      fallo = false;
      try {
        const cola = pendientes(modelo);
        for (let i = 0; i < cola.length; i += LOTE) {
          const lote = cola.slice(i, i + LOTE);
          const senal = AbortSignal.any([control.signal, AbortSignal.timeout(180_000)]);
          const valores = await ollama.vectorizar(
            modelo,
            lote.map((d) => d.texto),
            senal,
          );
          lote.forEach((d, j) => {
            const v = valores[j];
            if (v) vectores.guardar(modelo, d.numero, d.huella, v);
          });
        }
      } catch (error) {
        if (!control.signal.aborted) {
          fallo = true;
          throw error;
        }
      } finally {
        marcha = null;
      }
    },
    detener() {
      marcha?.control.abort();
    },
  };
}
