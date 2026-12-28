import { type CombinedError, gql } from '@urql/core';
import { useQuery } from 'urql';
import type { DatosRecurso, Recurso, TipoRecurso } from '../dominio/recurso.ts';
import { clienteCuaderno } from './consultas-cuaderno.ts';

export type RecursoVista = Omit<Recurso, 'creado'>;

/** Con la lista vacía urql no sabe qué contiene: así la relee cuando se añade el primero. */
const CONTEXTO = { additionalTypenames: ['Recurso'] };

const CAMPOS = gql`fragment CamposRecurso on Recurso {
  id tipo titulo autor enlace texto investigacionId actualizado
}`;
const RECURSOS = gql<{ recursos: RecursoVista[] }, Record<string, never>>`
  query Recursos { recursos { ...CamposRecurso } } ${CAMPOS}
`;
const CREAR = gql<{ recurso: RecursoVista }, { datos: DatosRecurso }>`
  mutation CrearRecurso($datos: RecursoEntrada!) {
    recurso: crearRecurso(datos: $datos) { ...CamposRecurso }
  } ${CAMPOS}
`;
const CAMBIAR = gql<{ recurso: RecursoVista }, { id: number; datos: DatosRecurso }>`
  mutation CambiarRecurso($id: Int!, $datos: RecursoEntrada!) {
    recurso: cambiarRecurso(id: $id, datos: $datos) { ...CamposRecurso }
  } ${CAMPOS}
`;
const BORRAR = gql<{ borrarRecurso: number }, { id: number }>`
  mutation BorrarRecurso($id: Int!) { borrarRecurso(id: $id) }
`;

export function useRecursos() {
  const [{ data, error }, consultar] = useQuery({
    query: RECURSOS,
    requestPolicy: 'cache-and-network',
    context: CONTEXTO,
  });
  return {
    recursos: data?.recursos,
    fallo: !data && !!error,
    reintentar: () => consultar({ requestPolicy: 'network-only' }),
  };
}

/** El motivo que da el servidor, o uno general si no llegó a responder. */
const motivoDe = (error?: CombinedError) =>
  error && (error.graphQLErrors[0]?.message ?? 'No se pudo guardar. Inténtalo de nuevo.');

/** Crea el recurso, o cambia el que tenga ese `id`. Devuelve el motivo si no se pudo. */
export async function guardarRecurso(datos: DatosRecurso, id?: number) {
  const { error } = await (id === undefined
    ? clienteCuaderno.mutation(CREAR, { datos }, CONTEXTO).toPromise()
    : clienteCuaderno.mutation(CAMBIAR, { id, datos }, CONTEXTO).toPromise());
  return motivoDe(error);
}

export async function borrarRecurso(id: number) {
  const { error } = await clienteCuaderno.mutation(BORRAR, { id }, CONTEXTO).toPromise();
  return !error;
}

export const NOMBRES_TIPO: Record<TipoRecurso, string> = {
  libro: 'Libro o documento',
  articulo: 'Artículo',
  pagina: 'Página web',
  video: 'Video',
  audio: 'Audio',
  otro: 'Otro',
};

export const detalleDe = ({ tipo, autor }: Pick<RecursoVista, 'tipo' | 'autor'>) =>
  autor ? `${NOMBRES_TIPO[tipo]} · ${autor}` : NOMBRES_TIPO[tipo];

export const rutaDeRecurso = (id: number | string) => `/biblioteca/recursos?ver=${id}`;
