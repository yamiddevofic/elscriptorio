import { gql } from '@urql/core';
import type { Adjunto } from '../dominio/adjunto.ts';
import type { Clase } from '../dominio/cuaderno.ts';

export interface SeccionVista {
  slug: string;
  nombre: string;
  resumen: string;
  temas: string[];
}

export interface NumeralVista {
  numero: number;
  parte: number;
  titulo: string;
  epigrafe: string | null;
  /** Texto sin número que lo antecede. Las líneas con «# » son títulos. */
  previo: string | null;
  /** Nulo cuando los derechos de la fuente no permiten mostrarlo. */
  texto: string | null;
  /** Cita breve que acompaña a una respuesta cuando el texto entero no se puede mostrar. */
  fragmento?: string | null;
  /** Dirección en la edición oficial. */
  pagina: string;
  /** Presente si es un pasaje de un catecismo antiguo, y no un numeral del actual. */
  antiguo?: { libro: string; ruta: string } | null;
}

/** Algo del cuaderno o de los recursos propios, con lo justo para mostrarlo y abrirlo. */
export interface MaterialVista {
  /** Solo en lo que una respuesta puede citar. */
  etiqueta?: string | null;
  clase: Clase;
  id: string;
  titulo: string;
  texto: string;
  numero: number | null;
}

export interface FuenteVista {
  titulo: string;
  edicion: string;
  institucion: string;
  url: string;
}

export interface SucesoVista {
  tipo: string;
  texto: string | null;
  motivo: string | null;
  cuantos: number | null;
  avisos?: string[];
  ocupado?: boolean;
  respaldada: boolean | null;
  literal?: boolean | null;
  numerales: NumeralVista[];
  materiales: MaterialVista[];
  documentos?: DocumentoVista[];
  consultados?: boolean | null;
}

export interface DocumentoVista {
  etiqueta: string;
  titulo: string;
  institucion: string;
  tipo: string;
  referencia: string;
  url: string;
}

const NUMERAL = gql`
  fragment CamposNumeral on Numeral {
    numero
    parte
    titulo
    epigrafe
    previo
    texto
    fragmento
    pagina
    antiguo {
      libro
      ruta
    }
  }
`;

/** Las pruebas de integración validan estas consultas contra el esquema real. */
export const SECCIONES = gql<{ secciones: SeccionVista[] }, Record<string, never>>`
  query Secciones {
    secciones {
      slug
      nombre
      resumen
      temas
    }
  }
`;

export const FUENTE = gql<{ fuente: FuenteVista | null }, Record<string, never>>`
  query Fuente {
    fuente {
      titulo
      edicion
      institucion
      url
    }
  }
`;

export interface DestinoVista {
  local: boolean;
  /** Si responde un servidor abierto a cualquiera y no el equipo de la persona. */
  publico: boolean;
  proveedor: string;
  modelo: string | null;
  /** Si la pregunta va acompañada de lo relacionado del cuaderno. */
  conCuaderno: boolean;
}

export const DESTINO = gql<{ destino: DestinoVista }, Record<string, never>>`
  query Destino {
    destino {
      local
      publico
      proveedor
      modelo
      conCuaderno
    }
  }
`;

export const BUSCAR = gql<{ buscar: NumeralVista[] }, { consulta: string }>`
  query Buscar($consulta: String!) {
    buscar(consulta: $consulta) {
      ...CamposNumeral
    }
  }
  ${NUMERAL}
`;

export interface SugerenciaVista {
  tipo: 'seccion' | 'numeral' | 'documento';
  titulo: string;
  detalle: string;
  ruta: string;
}

export const SUGERENCIAS = gql<{ sugerencias: SugerenciaVista[] }, { consulta: string }>`
  query Sugerencias($consulta: String!) {
    sugerencias(consulta: $consulta) {
      tipo
      titulo
      detalle
      ruta
    }
  }
`;

export interface OrientacionVista {
  destino: 'texto' | 'antonio' | 'resultados';
  certeza: number;
  numeral: Pick<NumeralVista, 'numero' | 'parte' | 'titulo' | 'epigrafe' | 'antiguo'> | null;
  hasta: number;
  citas: { numero: number; texto: string }[];
}

/** Si un texto responde por sí solo a lo escrito, o si le toca a Antonio. */
export const ORIENTACION = gql<
  { orientacion: OrientacionVista },
  { consulta: string; aFondo: boolean }
>`
  query Orientacion($consulta: String!, $aFondo: Boolean!) {
    orientacion(consulta: $consulta, aFondo: $aFondo) {
      destino
      certeza
      numeral {
        numero
        parte
        titulo
        epigrafe
        antiguo {
          libro
          ruta
        }
      }
      hasta
      citas {
        numero
        texto
      }
    }
  }
`;

export const NUMERALES = gql<{ numerales: NumeralVista[] }, { desde: number; hasta: number }>`
  query Numerales($desde: Int!, $hasta: Int!) {
    numerales(desde: $desde, hasta: $hasta) {
      ...CamposNumeral
    }
  }
  ${NUMERAL}
`;

export interface PruebaVista {
  bien: boolean;
  motivo: string | null;
  modelos: string[];
  ms: number;
}

export interface ProveedorPublicoVista {
  id: string;
  nombre: string;
  paginaClaves: string | null;
}

/** Las IA que quien visita puede conectar con su clave. */
export const PROVEEDORES = gql<{ proveedores: ProveedorPublicoVista[] }, Record<string, never>>`
  query Proveedores {
    proveedores {
      id
      nombre
      paginaClaves
    }
  }
`;

export const PROBAR_CONEXION = gql<
  { probarConexion: PruebaVista },
  { proveedor: string; clave: string }
>`
  query ProbarConexion($proveedor: String!, $clave: String!) {
    probarConexion(proveedor: $proveedor, clave: $clave) {
      bien
      motivo
      modelos
      ms
    }
  }
`;

export const PREGUNTAR = gql<
  { preguntar: SucesoVista },
  {
    pregunta: string;
    historial: { pregunta: string; respuesta: string }[];
    seccion?: string;
    conexion?: { proveedor: string; modelo: string; clave: string } | null;
    adjunto?: Adjunto | null;
  }
>`
  subscription Preguntar(
    $pregunta: String!
    $historial: [VueltaEntrada!]
    $seccion: String
    $conexion: ConexionEntrada
    $adjunto: AdjuntoEntrada
  ) {
    preguntar(
      pregunta: $pregunta
      historial: $historial
      seccion: $seccion
      conexion: $conexion
      adjunto: $adjunto
    ) {
      tipo
      texto
      motivo
      cuantos
      avisos
      ocupado
      respaldada
      literal
      numerales {
        ...CamposNumeral
      }
      materiales {
        etiqueta
        clase
        id
        titulo
        texto
        numero
      }
      documentos {
        etiqueta
        titulo
        institucion
        tipo
        referencia
        url
      }
      consultados
    }
  }
  ${NUMERAL}
`;

/** Si esta instalación tiene cuaderno: solo en el equipo de la persona. */
export const CUADERNO = gql<{ cuaderno: boolean }, Record<string, never>>`
  query Cuaderno {
    cuaderno
  }
`;

/** El catecismo antiguo que se busca y se cita en esta instalación. Nulo si es el actual. */
export const LIBRO_PUBLICO = gql<{ libroPublico: string | null }, Record<string, never>>`
  query LibroPublico {
    libroPublico
  }
`;

export interface RelacionadosVista {
  numerales: NumeralVista[];
  secciones: Pick<SeccionVista, 'slug' | 'nombre'>[];
}

export const RELACIONADOS = gql<{ relacionados: RelacionadosVista }, { numero: number }>`
  query Relacionados($numero: Int!) {
    relacionados(numero: $numero) {
      numerales {
        ...CamposNumeral
      }
      secciones {
        slug
        nombre
      }
    }
  }
  ${NUMERAL}
`;
