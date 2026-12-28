import type { Clase, Material } from '../dominio/cuaderno.ts';
import { raiz, terminos } from '../dominio/palabras.ts';
import type { AlmacenDeMateriales } from '../persistencia/vectores.ts';
import { comoDocumento, huellaDe, producto, type Vectorizador } from './vectorizador.ts';

/**
 * Relaciona lo que la persona escribió, subrayó o preguntó, y las secciones de la biblioteca, con
 * lo que está leyendo o preguntando. Los numerales tienen su propio índice en `buscador.ts`.
 */
export interface Memoria {
  /** Vectoriza lo nuevo y olvida lo borrado. Si Ollama no está, lo intenta otra vez después. */
  actualizar(): Promise<void>;
  parecidos(busqueda: Busqueda, clases: readonly Clase[], limite: number): Promise<Material[]>;
}

export interface Busqueda {
  texto: string;
  /** El de un texto ya indexado; sin él, `texto` se trata como una pregunta. */
  vector?: Float32Array | null;
}

const LOTE = 4;
/**
 * Por debajo, el parecido es casual. Una pregunta corta se parece menos a cualquier texto que dos
 * textos entre sí. Medido con embeddinggemma (ADR-008).
 */
const MINIMO_PREGUNTA = 0.33;
const MINIMO_TEXTO = 0.45;
/** Parte de las palabras buscadas que debe aparecer cuando no hay vectores. */
const COINCIDENCIA_MINIMA = 0.5;

const claveDe = (m: Material) => `${m.clase}:${m.id}:${m.trozo}`;
const documentoDe = (m: Material) => comoDocumento(m.titulo, m.texto);
const raicesDe = (texto: string) => terminos(texto, Number.POSITIVE_INFINITY).map(raiz);

export function crearMemoria(
  materiales: () => Material[],
  almacen: AlmacenDeMateriales,
  vectorizador: Vectorizador,
): Memoria {
  let marcha: Promise<void> | null = null;
  let otraVez = false;

  const vectorizar = async () => {
    const modelo = vectorizador.modelo();
    if (!modelo) return;
    const actuales = materiales().map((m) => {
      const texto = documentoDe(m);
      return { clave: claveDe(m), texto, huella: huellaDe(texto) };
    });
    const guardados = almacen.todos(modelo);
    const vigentes = new Set(actuales.map((m) => m.clave));
    for (const clave of guardados.keys()) if (!vigentes.has(clave)) almacen.borrar(modelo, clave);
    const cola = actuales.filter((m) => guardados.get(m.clave)?.huella !== m.huella);
    for (let i = 0; i < cola.length; i += LOTE) {
      const lote = cola.slice(i, i + LOTE);
      const valores = await vectorizador.documentos(lote.map((m) => m.texto));
      lote.forEach((m, j) => {
        const v = valores[j];
        if (v) almacen.guardar(modelo, m.clave, m.huella, v);
      });
    }
  };

  return {
    actualizar() {
      if (marcha) {
        otraVez = true;
        return marcha;
      }
      marcha = (async () => {
        try {
          do {
            otraVez = false;
            await vectorizar();
          } while (otraVez);
        } catch {
          // Sin Ollama se busca por palabras; lo pendiente se recalcula en el próximo cambio.
        } finally {
          marcha = null;
        }
      })();
      return marcha;
    },

    async parecidos({ texto, vector }, clases, limite) {
      const candidatos = materiales().filter((m) => clases.includes(m.clase));
      if (candidatos.length === 0) return [];
      const modelo = vectorizador.modelo();
      const v = vector ?? (await vectorizador.consulta(texto));
      const guardados = modelo && v ? almacen.todos(modelo) : null;
      const minimo = vector ? MINIMO_TEXTO : MINIMO_PREGUNTA;
      const buscadas = [...new Set(raicesDe(texto))];

      const puntuar = (m: Material) => {
        const propio = guardados?.get(claveDe(m));
        if (v && propio) return producto(v, propio.valores);
        const suyas = new Set(raicesDe(`${m.titulo} ${m.texto}`));
        const comunes = buscadas.filter((r) => suyas.has(r)).length / (buscadas.length || 1);
        return comunes >= COINCIDENCIA_MINIMA ? minimo + comunes / 10 : 0;
      };

      const vistos = new Set<string>();
      return candidatos
        .map((material) => ({ material, puntos: puntuar(material) }))
        .filter((c) => c.puntos >= minimo)
        .sort((a, b) => b.puntos - a.puntos)
        .map((c) => c.material)
        .filter((m) => {
          // De un ensayo basta el trozo más cercano.
          const contenido = `${m.clase}:${m.id}`;
          return !vistos.has(contenido) && vistos.add(contenido);
        })
        .slice(0, limite);
    },
  };
}
