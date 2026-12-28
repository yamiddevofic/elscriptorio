import { gql } from '@urql/core';
import { Client, fetchExchange } from 'urql';
import type { AnotacionAstete } from '../dominio/anotacion-astete.ts';
import type { Imagen } from '../dominio/imagen.ts';
import type { MaterialVista } from './consultas.ts';

/** El servidor resuelve el cuaderno local o el de la cuenta de esta sesión. */
export const clienteCuaderno = new Client({
  url: '/cuaderno/graphql',
  // No se comparte una caché entre sesiones: cambiar de cuenta no debe mostrar notas ajenas.
  exchanges: [fetchExchange],
  preferGetMethod: false,
});

export interface ApunteVista {
  id: number;
  numero: number | null;
  cita: string | null;
  inicio: number | null;
  texto: string;
  imagenes: Imagen[];
  actualizado: string;
}

export type AnotacionAsteteVista = AnotacionAstete;

/** `datos` va en base64. */
export interface ImagenNueva extends Omit<Imagen, 'id'> {
  datos: string;
}

export interface EnsayoVista {
  id: number;
  titulo: string;
  cuerpo: string;
  actualizado: string;
}

export interface EntradaVista {
  id: number;
  tipo: 'pregunta' | 'consulta' | 'numeral';
  texto: string;
  partes: { texto: string | null; numero: number | null }[];
  veces: number;
  fecha: string;
}

type Nada = Record<string, never>;

const APUNTE = gql`
  fragment CamposApunte on Apunte {
    id
    numero
    cita
    inicio
    texto
    imagenes {
      id
      ancho
      alto
      descripcion
    }
    actualizado
  }
`;

export const APUNTES = gql<{ apuntes: ApunteVista[] }, Nada>`
  query Apuntes {
    apuntes {
      ...CamposApunte
    }
  }
  ${APUNTE}
`;

const ANOTACION_ASTETE = gql`
  fragment CamposAnotacionAstete on AnotacionAstete {
    id
    seccion
    desdeBloque
    desde
    hastaBloque
    hasta
    cita
    texto
    creado
    actualizado
  }
`;

export const ANOTACIONES_ASTETE = gql<{ anotacionesAstete: AnotacionAsteteVista[] }, Nada>`
  query AnotacionesAstete {
    anotacionesAstete {
      ...CamposAnotacionAstete
    }
  }
  ${ANOTACION_ASTETE}
`;

export const CREAR_ANOTACION_ASTETE = gql<
  { anotacion: AnotacionAsteteVista },
  Omit<AnotacionAsteteVista, 'id' | 'creado' | 'actualizado'>
>`
  mutation CrearAnotacionAstete(
    $seccion: String!
    $desdeBloque: Int!
    $desde: Int!
    $hastaBloque: Int!
    $hasta: Int!
    $cita: String!
    $texto: String
  ) {
    anotacion: crearAnotacionAstete(
      seccion: $seccion
      desdeBloque: $desdeBloque
      desde: $desde
      hastaBloque: $hastaBloque
      hasta: $hasta
      cita: $cita
      texto: $texto
    ) {
      ...CamposAnotacionAstete
    }
  }
  ${ANOTACION_ASTETE}
`;

export const CAMBIAR_ANOTACION_ASTETE = gql<
  { anotacion: AnotacionAsteteVista },
  { id: number; texto: string }
>`
  mutation CambiarAnotacionAstete($id: Int!, $texto: String!) {
    anotacion: cambiarAnotacionAstete(id: $id, texto: $texto) {
      ...CamposAnotacionAstete
    }
  }
  ${ANOTACION_ASTETE}
`;

export const BORRAR_ANOTACION_ASTETE = gql<{ borrarAnotacionAstete: number }, { id: number }>`
  mutation BorrarAnotacionAstete($id: Int!) {
    borrarAnotacionAstete(id: $id)
  }
`;

export const CREAR_APUNTE = gql<
  { apunte: ApunteVista },
  Pick<ApunteVista, 'numero' | 'cita' | 'inicio' | 'texto'>
>`
  mutation CrearApunte($numero: Int, $cita: String, $inicio: Int, $texto: String!) {
    apunte: crearApunte(numero: $numero, cita: $cita, inicio: $inicio, texto: $texto) {
      ...CamposApunte
    }
  }
  ${APUNTE}
`;

export const CAMBIAR_APUNTE = gql<{ apunte: ApunteVista }, { id: number; texto: string }>`
  mutation CambiarApunte($id: Int!, $texto: String!) {
    apunte: cambiarApunte(id: $id, texto: $texto) {
      ...CamposApunte
    }
  }
  ${APUNTE}
`;

export const BORRAR_APUNTE = gql<{ borrarApunte: number }, { id: number }>`
  mutation BorrarApunte($id: Int!) {
    borrarApunte(id: $id)
  }
`;

export const PONER_IMAGEN = gql<{ imagen: Imagen }, ImagenNueva & { apunteId: number }>`
  mutation PonerImagen(
    $apunteId: Int!
    $datos: String!
    $ancho: Int!
    $alto: Int!
    $descripcion: String!
  ) {
    imagen: ponerImagen(
      apunteId: $apunteId
      datos: $datos
      ancho: $ancho
      alto: $alto
      descripcion: $descripcion
    ) {
      id
      ancho
      alto
      descripcion
    }
  }
`;

export const BORRAR_IMAGEN = gql<{ borrarImagen: number }, { id: number }>`
  mutation BorrarImagen($id: Int!) {
    borrarImagen(id: $id)
  }
`;

export const ENSAYOS = gql<{ ensayos: EnsayoVista[] }, Nada>`
  query Ensayos {
    ensayos {
      id
      titulo
      cuerpo
      actualizado
    }
  }
`;

export const ENSAYO = gql<{ ensayo: EnsayoVista | null }, { id: number }>`
  query Ensayo($id: Int!) {
    ensayo(id: $id) {
      id
      titulo
      cuerpo
      actualizado
    }
  }
`;

export const CREAR_ENSAYO = gql<{ ensayo: { id: number } }, { titulo: string; cuerpo: string }>`
  mutation CrearEnsayo($titulo: String!, $cuerpo: String!) {
    ensayo: crearEnsayo(titulo: $titulo, cuerpo: $cuerpo) {
      id
    }
  }
`;

export const CAMBIAR_ENSAYO = gql<
  { ensayo: { id: number } },
  { id: number; titulo: string; cuerpo: string }
>`
  mutation CambiarEnsayo($id: Int!, $titulo: String!, $cuerpo: String!) {
    ensayo: cambiarEnsayo(id: $id, titulo: $titulo, cuerpo: $cuerpo) {
      id
    }
  }
`;

export const BORRAR_ENSAYO = gql<{ borrarEnsayo: number }, { id: number }>`
  mutation BorrarEnsayo($id: Int!) {
    borrarEnsayo(id: $id)
  }
`;

export const HISTORIAL = gql<
  { historial: EntradaVista[] },
  { tipo?: string; contiene?: string; trasId?: number; trasFecha?: string }
>`
  query Historial($tipo: String, $contiene: String, $trasId: Int, $trasFecha: String) {
    historial(tipo: $tipo, contiene: $contiene, trasId: $trasId, trasFecha: $trasFecha) {
      id
      tipo
      texto
      partes {
        texto
        numero
      }
      veces
      fecha
    }
  }
`;

export const RECORDAR = gql<
  { recordar: { id: number } | null },
  { tipo: string; texto: string; partes?: { texto?: string; numero?: number }[] }
>`
  mutation Recordar($tipo: String!, $texto: String!, $partes: [ParteEntrada!]) {
    recordar(tipo: $tipo, texto: $texto, partes: $partes) {
      id
    }
  }
`;

export const BORRAR_ENTRADA = gql<{ borrarEntrada: number }, { id: number }>`
  mutation BorrarEntrada($id: Int!) {
    borrarEntrada(id: $id)
  }
`;

export const BORRAR_HISTORIAL = gql<{ borrarHistorial: boolean }, Nada>`
  mutation BorrarHistorial {
    borrarHistorial
  }
`;

export const PARECIDOS = gql<
  { parecidos: MaterialVista[] },
  { texto?: string; numero?: number; clases?: string[] }
>`
  query Parecidos($texto: String, $numero: Int, $clases: [String!]) {
    parecidos(texto: $texto, numero: $numero, clases: $clases) {
      clase
      id
      titulo
      texto
      numero
    }
  }
`;
