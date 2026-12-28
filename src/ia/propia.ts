import Anthropic from '@anthropic-ai/sdk';
import { MODELOS, modeloClaude } from './claude.ts';
import { listarCompatible, modeloCompatible } from './compatible.ts';
import { esClave, esNombreDeModelo, PROVEEDORES, type Proveedor } from './proveedores.ts';
import { medir, type Prueba } from './prueba.ts';
import type { ModeloDeRespuesta } from './puerto.ts';

/** La IA que trae quien visita el sitio público. Llega con cada pregunta y no se guarda (ADR-013). */
export interface ConexionPropia {
  proveedor: string;
  modelo: string;
  clave: string;
}

export interface IaPropia {
  proveedores: readonly Proveedor[];
  /** Nulo si la conexión no es válida. No sale a la red. */
  modelo(conexion: ConexionPropia): ModeloDeRespuesta | null;
  probar(conexion: Omit<ConexionPropia, 'modelo'>, visitante: string): Promise<Prueba>;
}

/**
 * Solo direcciones conocidas: con una escrita por cualquiera, el servidor podría ser usado para
 * llegar a la red de la casa.
 */
export const PROVEEDORES_PUBLICOS = PROVEEDORES.filter((p) => p.id !== 'otro');

const fallida = (motivo: string): Prueba => ({ bien: false, motivo, modelos: [], ms: 0 });

export function crearIaPropia(permitirPrueba: (visitante: string) => boolean): IaPropia {
  const proveedorDe = (id: string) => PROVEEDORES_PUBLICOS.find((p) => p.id === id);
  // Sin `authToken: null` el SDK añadiría la credencial del servidor, si la hubiera.
  const claude = (apiKey: string, timeout: number) =>
    new Anthropic({ apiKey, authToken: null, timeout });

  return {
    proveedores: PROVEEDORES_PUBLICOS,
    modelo({ proveedor, modelo, clave }) {
      const p = proveedorDe(proveedor);
      if (!p || !esClave(clave) || !esNombreDeModelo(modelo)) return null;
      if (p.modelos && !p.modelos.includes(modelo)) return null;
      return p.id === 'anthropic'
        ? modeloClaude(modelo, claude(clave, 120_000))
        : modeloCompatible({ url: p.url, clave }, modelo);
    },
    async probar({ proveedor, clave }, visitante) {
      const p = proveedorDe(proveedor);
      if (!p || !esClave(clave)) return fallida('sin-credencial');
      // Sin límite, serviría para comprobar claves ajenas en serie.
      if (!permitirPrueba(visitante)) return fallida('limite');
      return medir(async () => {
        if (p.id !== 'anthropic') return listarCompatible({ url: p.url, clave }, p.rutaClave);
        await modeloClaude(MODELOS[0], claude(clave, 15_000)).comprobar();
        return [...MODELOS];
      });
    },
  };
}
