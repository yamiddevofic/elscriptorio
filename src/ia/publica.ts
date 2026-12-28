import { ErrorModelo, type ModeloDeRespuesta } from './puerto.ts';
import type { Destino } from './selector.ts';

interface Dependencias {
  /** El proveedor principal, con su nombre y modelo. Nulo si no hay clave. */
  nube: { proveedor: string; nombre: string; modelo: ModeloDeRespuesta } | null;
  /** Si aún queda cupo gratuito hoy. Contar y tomar son la misma operación. */
  tomarCupo(): boolean;
  /** Un modelo en el servidor, o nulo si no está encendido. */
  respaldo(): Promise<ModeloDeRespuesta | null>;
  alCambiar(causa: unknown): void;
}

/** La IA de la instalación pública: nube gratuita y, si falla o se agota, el propio servidor. */
export function crearModeloPublico(d: Dependencias): ModeloDeRespuesta & {
  destino(): Promise<Destino>;
} {
  // El servidor no tiene tarjeta gráfica: dos respuestas a la vez lo dejarían sin aire.
  let ocupado = false;
  return {
    destino: async () => ({
      local: false,
      publico: true,
      proveedor: d.nube?.proveedor ?? 'este servidor',
      modelo: d.nube?.nombre ?? null,
      conCuaderno: false,
    }),
    async *responder(...argumentos) {
      if (d.nube && d.tomarCupo()) {
        let escribio = false;
        try {
          for await (const s of d.nube.modelo.responder(...argumentos)) {
            escribio ||= s.tipo === 'texto';
            yield s;
          }
          return;
        } catch (error) {
          // A mitad de una respuesta no se empieza otra: se ofrecen las fuentes.
          if (escribio) throw error;
          d.alCambiar(error);
        }
      }
      if (ocupado) throw new ErrorModelo('saturado', 'respaldo ocupado');
      ocupado = true;
      try {
        const respaldo = await d.respaldo();
        if (!respaldo) throw new ErrorModelo('saturado', 'sin respaldo');
        yield* respaldo.responder(...argumentos);
      } finally {
        ocupado = false;
      }
    },
  };
}

const DIA = 86_400_000;

/** Cuenta las preguntas del día en UTC, que es cuando Cloudflare renueva el cupo. */
export function crearCupoDiario(
  maximo: number,
  usadasHoy: number,
  reloj: () => number = Date.now,
): () => boolean {
  let dia = Math.floor(reloj() / DIA);
  let usadas = usadasHoy;
  return () => {
    const hoy = Math.floor(reloj() / DIA);
    if (hoy !== dia) {
      dia = hoy;
      usadas = 0;
    }
    if (usadas >= maximo) return false;
    usadas += 1;
    return true;
  };
}
