import { type CombinedError, gql } from '@urql/core';
import { useQuery } from 'urql';
import { type DatosTermino, TEMAS, type Tema, type Termino } from '../dominio/diccionario.ts';
import { llano } from '../dominio/palabras.ts';
import { clienteCuaderno } from './consultas-cuaderno.ts';

/** `escrita` es lo que redactó alguien; `definicion`, lo que se lee, aunque sea del Catecismo. */
export type TerminoVista = Omit<Termino, 'desde'> & { escrita: string };

const CONTEXTO = { additionalTypenames: ['Termino'] };

const CAMPOS = gql`fragment CamposTermino on Termino {
  clave termino formas tema numerales estado dePartida escrita definicion
}`;
const DICCIONARIO = gql<{ diccionario: TerminoVista[] }, Record<string, never>>`
  query Diccionario { diccionario { ...CamposTermino } } ${CAMPOS}
`;
const PROPONER = gql<
  { propuesta: Pick<TerminoVista, 'numerales' | 'definicion'> },
  { termino: string }
>`query ProponerTermino($termino: String!) {
  propuesta: proponerTermino(termino: $termino) { numerales definicion }
}`;
const GUARDAR = gql<
  { termino: TerminoVista },
  { datos: DatosTermino; nuevo: boolean; anterior: string | null }
>`
  mutation GuardarTermino($datos: TerminoEntrada!, $nuevo: Boolean!, $anterior: String) {
    termino: guardarTermino(datos: $datos, nuevo: $nuevo, anterior: $anterior) { ...CamposTermino }
  } ${CAMPOS}
`;
const APROBAR = gql<{ termino: TerminoVista }, { clave: string }>`
  mutation AprobarTermino($clave: String!) {
    termino: aprobarTermino(clave: $clave) { ...CamposTermino }
  } ${CAMPOS}
`;
const BORRAR = gql<{ borrarTermino: string }, { clave: string }>`
  mutation BorrarTermino($clave: String!) { borrarTermino(clave: $clave) }
`;

export function useDiccionario() {
  const [{ data, error }, consultar] = useQuery({
    query: DICCIONARIO,
    requestPolicy: 'cache-and-network',
    context: CONTEXTO,
  });
  return {
    terminos: data?.diccionario,
    fallo: !data && !!error,
    reintentar: () => consultar({ requestPolicy: 'network-only' }),
  };
}

/** El motivo que da el servidor, o uno general si no llegó a responder. */
const motivoDe = (error?: CombinedError) =>
  error && (error.graphQLErrors[0]?.message ?? 'No se pudo guardar. Inténtalo de nuevo.');

/** Añade un término, o cambia el que tenga la clave `anterior`. Devuelve el motivo si no se pudo. */
export async function guardarTermino(datos: DatosTermino, anterior: string | null) {
  const { error } = await clienteCuaderno
    .mutation(GUARDAR, { datos, nuevo: anterior === null, anterior }, CONTEXTO)
    .toPromise();
  return motivoDe(error);
}

export async function aprobarTermino(clave: string) {
  const { error } = await clienteCuaderno.mutation(APROBAR, { clave }, CONTEXTO).toPromise();
  return !error;
}

export async function borrarTermino(clave: string) {
  const { error } = await clienteCuaderno.mutation(BORRAR, { clave }, CONTEXTO).toPromise();
  return !error;
}

/** Los numerales que definen el término, o nulo si no se pudo preguntar. */
export async function proponerTermino(termino: string) {
  const { data } = await clienteCuaderno
    .query(PROPONER, { termino }, { requestPolicy: 'network-only' })
    .toPromise();
  return data?.propuesta ?? null;
}

export type Grupo = 'todos' | Tema | 'borrador' | 'revisado';
export const GRUPOS: [Grupo, string][] = [
  ['todos', 'Todos'],
  ...(Object.entries(TEMAS) as [Tema, string][]),
  ['borrador', 'Por revisar'],
  ['revisado', 'Revisados por ti'],
];

export const inicialDe = (termino: string): string => llano(termino).charAt(0).toUpperCase();

export const delGrupo = (terminos: TerminoVista[], grupo: Grupo): TerminoVista[] =>
  grupo === 'todos'
    ? terminos
    : terminos.filter((t) => t.tema === grupo || t.estado === (grupo as string));

/** Los que se llaman así primero; después, los que lo nombran en su definición. */
export function buscarTerminos(terminos: TerminoVista[], texto: string): TerminoVista[] {
  const buscado = llano(texto);
  if (!buscado) return [];
  const puntos = (t: TerminoVista) => {
    const nombres = [t.termino, ...t.formas].map(llano);
    if (nombres.includes(buscado)) return 4;
    if (nombres.some((n) => n.startsWith(buscado))) return 3;
    if (nombres.some((n) => n.includes(buscado))) return 2;
    return llano(t.definicion).includes(buscado) ? 1 : 0;
  };
  return terminos
    .map((termino) => ({ termino, puntos: puntos(termino) }))
    .filter((t) => t.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos)
    .map((t) => t.termino);
}

/** «1131, 1127» o «1131 y 1127»: solo importan los números. */
export const leerNumerales = (texto: string): number[] => (texto.match(/\d+/g) ?? []).map(Number);
export const leerFormas = (texto: string): string[] =>
  texto
    .split(/[,;\n]/)
    .map((f) => f.trim())
    .filter(Boolean);

export const rutaDeTermino = (clave: string) =>
  `/biblioteca/diccionario?busca=${encodeURIComponent(clave)}`;
