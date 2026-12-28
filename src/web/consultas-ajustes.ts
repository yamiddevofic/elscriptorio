import { gql } from '@urql/core';
import { Client, cacheExchange, fetchExchange } from 'urql';
import type { PruebaVista } from './consultas.ts';

/** Configuración tiene su propia API: solo existe cuando la aplicación corre en este equipo. */
export const clienteAjustes = new Client({
  url: '/ajustes/graphql',
  exchanges: [cacheExchange, fetchExchange],
  preferGetMethod: false,
});

export interface ProveedorVista {
  id: string;
  nombre: string;
  variable: string;
  paginaClaves: string | null;
  modelo: string | null;
  /** De dónde sale la clave. La clave misma nunca llega al navegador. */
  clave: 'guardada' | 'entorno' | 'ninguna';
}

export interface AjustesVista {
  origen: 'local' | 'nube';
  modeloLocal: string | null;
  proveedor: string;
  urlPropia: string;
  busquedaPorSignificado: boolean;
  modeloEmbeddings: string;
  guardarHistorial: boolean;
  usarCuaderno: boolean;
  cuadernoEnNube: boolean;
  proveedores: ProveedorVista[];
}

export interface ModeloVista {
  nombre: string;
  gigas: number;
  parametros: string;
  redacta: boolean;
  vectoriza: boolean;
}

export interface OllamaVista {
  url: string;
  disponible: boolean;
  version: string | null;
  modelos: ModeloVista[];
}

export interface IndiceVista {
  hechos: number;
  total: number;
  enMarcha: boolean;
  fallo: boolean;
}

type Nada = Record<string, never>;

const CAMPOS = gql`
  fragment CamposAjustes on Ajustes {
    origen
    modeloLocal
    proveedor
    urlPropia
    busquedaPorSignificado
    modeloEmbeddings
    guardarHistorial
    usarCuaderno
    cuadernoEnNube
    proveedores {
      id
      nombre
      variable
      paginaClaves
      modelo
      clave
    }
  }
`;

export const AJUSTES = gql<{ ajustes: AjustesVista }, Nada>`
  query Ajustes {
    ajustes {
      ...CamposAjustes
    }
  }
  ${CAMPOS}
`;

export const OLLAMA = gql<{ ollama: OllamaVista }, Nada>`
  query Ollama {
    ollama {
      url
      disponible
      version
      modelos {
        nombre
        gigas
        parametros
        redacta
        vectoriza
      }
    }
  }
`;

/** Lo que en el equipo puede frenar al modelo elegido. */
export const EQUIPO = gql<{ equipo: string[] }, { modelo: string | null }>`
  query Equipo($modelo: String) {
    equipo(modelo: $modelo)
  }
`;

export const INDICE = gql<{ indice: IndiceVista }, Nada>`
  query Indice {
    indice {
      hechos
      total
      enMarcha
      fallo
    }
  }
`;

export const ELEGIR_ORIGEN = gql<unknown, { origen: AjustesVista['origen'] }>`
  mutation ElegirOrigen($origen: String!) {
    elegirOrigen(origen: $origen) {
      ...CamposAjustes
    }
  }
  ${CAMPOS}
`;

export const ELEGIR_MODELO_LOCAL = gql<unknown, { modelo: string }>`
  mutation ElegirModeloLocal($modelo: String!) {
    elegirModeloLocal(modelo: $modelo) {
      ...CamposAjustes
    }
  }
  ${CAMPOS}
`;

export const ELEGIR_PROVEEDOR = gql<unknown, { proveedor: string }>`
  mutation ElegirProveedor($proveedor: String!) {
    elegirProveedor(proveedor: $proveedor) {
      ...CamposAjustes
    }
  }
  ${CAMPOS}
`;

export const ELEGIR_MODELO_NUBE = gql<unknown, { proveedor: string; modelo: string }>`
  mutation ElegirModeloNube($proveedor: String!, $modelo: String!) {
    elegirModeloNube(proveedor: $proveedor, modelo: $modelo) {
      ...CamposAjustes
    }
  }
  ${CAMPOS}
`;

export const GUARDAR_URL = gql<unknown, { url: string }>`
  mutation GuardarUrl($url: String!) {
    guardarUrl(url: $url) {
      ...CamposAjustes
    }
  }
  ${CAMPOS}
`;

export const GUARDAR_CLAVE = gql<unknown, { proveedor: string; clave: string }>`
  mutation GuardarClave($proveedor: String!, $clave: String!) {
    guardarClave(proveedor: $proveedor, clave: $clave) {
      ...CamposAjustes
    }
  }
  ${CAMPOS}
`;

export const BORRAR_CLAVE = gql<unknown, { proveedor: string }>`
  mutation BorrarClave($proveedor: String!) {
    borrarClave(proveedor: $proveedor) {
      ...CamposAjustes
    }
  }
  ${CAMPOS}
`;

export const PROBAR_NUBE = gql<{ prueba: PruebaVista }, { proveedor: string }>`
  mutation ProbarNube($proveedor: String!) {
    prueba: probarNube(proveedor: $proveedor) {
      bien
      motivo
      modelos
      ms
    }
  }
`;

export const PROBAR_LOCAL = gql<{ prueba: PruebaVista }, { modelo: string }>`
  mutation ProbarLocal($modelo: String!) {
    prueba: probarLocal(modelo: $modelo) {
      bien
      motivo
      modelos
      ms
    }
  }
`;

export const AJUSTAR_BUSQUEDA = gql<unknown, { activa: boolean; modelo: string }>`
  mutation AjustarBusqueda($activa: Boolean!, $modelo: String!) {
    ajustarBusqueda(activa: $activa, modelo: $modelo) {
      ...CamposAjustes
    }
  }
  ${CAMPOS}
`;

export const PREPARAR_INDICE = gql<{ prepararIndice: IndiceVista }, { enMarcha: boolean }>`
  mutation PrepararIndice($enMarcha: Boolean!) {
    prepararIndice(enMarcha: $enMarcha) {
      hechos
      total
      enMarcha
      fallo
    }
  }
`;

export const AJUSTAR_CUADERNO = gql<
  unknown,
  Pick<AjustesVista, 'guardarHistorial' | 'usarCuaderno' | 'cuadernoEnNube'>
>`
  mutation AjustarCuaderno(
    $guardarHistorial: Boolean!
    $usarCuaderno: Boolean!
    $cuadernoEnNube: Boolean!
  ) {
    ajustarCuaderno(
      guardarHistorial: $guardarHistorial
      usarCuaderno: $usarCuaderno
      cuadernoEnNube: $cuadernoEnNube
    ) {
      ...CamposAjustes
    }
  }
  ${CAMPOS}
`;
