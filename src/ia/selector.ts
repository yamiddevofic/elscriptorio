import Anthropic from '@anthropic-ai/sdk';
import { compartirCuaderno, type RepositorioAjustes } from '../dominio/ajustes.ts';
import type { AlmacenDeClaves } from '../persistencia/claves.ts';
import { type Modelo, modeloClaude } from './claude.ts';
import { type Conexion, listarCompatible, modeloCompatible } from './compatible.ts';
import type { Ollama } from './ollama.ts';
import { type Proveedor, proveedorDe } from './proveedores.ts';
import { ErrorModelo, type ModeloDeRespuesta } from './puerto.ts';

interface Dependencias {
  ajustes: RepositorioAjustes;
  claves: Pick<AlmacenDeClaves, 'leer'>;
  ollama: Ollama;
  /** Modelo de Claude mientras la persona no elija otro. */
  modeloClaudeInicial: Modelo;
}

export interface Destino {
  local: boolean;
  /** La instalación pública avisa de otra manera: el equipo no es de quien pregunta. */
  publico: boolean;
  proveedor: string;
  modelo: string | null;
  /** Si la pregunta va acompañada de lo relacionado del cuaderno. */
  conCuaderno: boolean;
}

/** Decide qué modelo responde según Configuración. Se consulta en cada pregunta. */
export interface Selector extends ModeloDeRespuesta {
  esLocal(): boolean;
  destino(): Promise<Destino>;
  modeloNube(proveedor: Proveedor): string | null;
  /** Comprueba la conexión y devuelve los modelos que ofrece. Lanza `ErrorModelo` si falla. */
  probarNube(proveedor: Proveedor): Promise<string[]>;
}

export function crearSelector(d: Dependencias): Selector {
  const clienteClaude = (timeout: number) => {
    const apiKey = d.claves.leer('anthropic');
    return new Anthropic({ timeout, ...(apiKey && { apiKey }) });
  };
  const conexion = (p: Proveedor): Conexion => ({
    url: (p.id === 'otro' ? d.ajustes.leer().urlPropia : p.url).replace(/\/+$/, ''),
    clave: d.claves.leer(p.id),
  });
  const modeloNube = (p: Proveedor) =>
    d.ajustes.leer().modelosNube[p.id] ?? (p.id === 'anthropic' ? d.modeloClaudeInicial : null);
  const modeloLocal = async () => {
    const elegido = d.ajustes.leer().modeloLocal;
    if (elegido) return elegido;
    return (await d.ollama.detectar()).modelos.find((m) => m.redacta)?.nombre ?? null;
  };
  const proveedorActual = () => proveedorDe(d.ajustes.leer().proveedor);
  const esLocal = () => d.ajustes.leer().origen === 'local';

  const elegir = async (): Promise<ModeloDeRespuesta> => {
    if (esLocal()) {
      const nombre = await modeloLocal();
      if (nombre) return d.ollama.modelo(nombre);
      const { disponible } = await d.ollama.detectar();
      throw new ErrorModelo(disponible ? 'sin-modelo' : 'sin-conexion', 'Ollama');
    }
    const p = proveedorActual();
    const nombre = p && modeloNube(p);
    if (!p || !nombre) throw new ErrorModelo('sin-modelo', 'sin elegir');
    if (p.id === 'anthropic') return modeloClaude(nombre, clienteClaude(120_000));
    const { url, clave } = conexion(p);
    if (!url || (!clave && p.id !== 'otro')) throw new ErrorModelo('sin-credencial', p.id);
    return modeloCompatible({ url, clave }, nombre);
  };

  return {
    esLocal,
    modeloNube,
    async destino() {
      const conCuaderno = compartirCuaderno(d.ajustes.leer());
      if (esLocal()) {
        return {
          local: true,
          publico: false,
          proveedor: 'Ollama',
          modelo: await modeloLocal(),
          conCuaderno,
        };
      }
      const p = proveedorActual();
      const modelo = p ? modeloNube(p) : null;
      return { local: false, publico: false, proveedor: p?.nombre ?? '', modelo, conCuaderno };
    },
    async probarNube(p) {
      if (p.id === 'anthropic') {
        await modeloClaude(d.modeloClaudeInicial, clienteClaude(15_000)).comprobar();
        return [...(p.modelos ?? [])];
      }
      const { url, clave } = conexion(p);
      if (!url || (!clave && p.id !== 'otro')) throw new ErrorModelo('sin-credencial', p.id);
      return listarCompatible({ url, clave }, p.rutaClave);
    },
    async *responder(...argumentos) {
      yield* (await elegir()).responder(...argumentos);
    },
  };
}
