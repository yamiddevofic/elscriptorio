import { gql } from '@urql/core';
import type { EstadoInvestigacion, Investigacion } from '../dominio/investigacion.ts';
import { clienteCuaderno } from './consultas-cuaderno.ts';

export type InvestigacionVista = Omit<Investigacion, 'creado'>;
type Cambios = Pick<InvestigacionVista, 'pregunta' | 'respuesta' | 'fuentes' | 'estado'>;
const CAMPOS = gql`fragment CamposInvestigacion on Investigacion {
  id pregunta respuesta fuentes estado actualizado
}`;
export const INVESTIGACIONES = gql<
  { investigaciones: InvestigacionVista[] },
  Record<string, never>
>`
  query Investigaciones { investigaciones { ...CamposInvestigacion } } ${CAMPOS}
`;
const CREAR = gql<{ crearInvestigacion: InvestigacionVista }, { pregunta: string }>`
  mutation CrearInvestigacion($pregunta: String!) {
    crearInvestigacion(pregunta: $pregunta) { ...CamposInvestigacion }
  } ${CAMPOS}
`;
const CAMBIAR = gql<{ cambiarInvestigacion: InvestigacionVista }, Cambios & { id: number }>`
  mutation CambiarInvestigacion($id: Int!, $pregunta: String!, $respuesta: String!, $fuentes: String!, $estado: String!) {
    cambiarInvestigacion(id: $id, pregunta: $pregunta, respuesta: $respuesta, fuentes: $fuentes, estado: $estado) { ...CamposInvestigacion }
  } ${CAMPOS}
`;
const BORRAR = gql<{ borrarInvestigacion: number }, { id: number }>`
  mutation BorrarInvestigacion($id: Int!) { borrarInvestigacion(id: $id) }
`;

export async function crearInvestigacion(pregunta: string) {
  const { data } = await clienteCuaderno.mutation(CREAR, { pregunta }).toPromise();
  return data?.crearInvestigacion ?? null;
}
export async function cambiarInvestigacion(id: number, cambios: Cambios) {
  const { data } = await clienteCuaderno.mutation(CAMBIAR, { id, ...cambios }).toPromise();
  return data?.cambiarInvestigacion ?? null;
}
export async function borrarInvestigacion(id: number) {
  const { error } = await clienteCuaderno.mutation(BORRAR, { id }).toPromise();
  return !error;
}
export const NOMBRES_ESTADO: Record<EstadoInvestigacion, string> = {
  pendiente: 'Pendiente',
  investigando: 'Investigando',
  respondida: 'Respondida',
};
