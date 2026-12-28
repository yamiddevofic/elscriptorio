import { GraphQLError } from 'graphql';
import { type DatosRecurso, leerEnlace, type Recurso, TIPOS_RECURSO } from '../dominio/recurso.ts';
import {
  type ContextoCuaderno,
  entre,
  esquema,
  hasta,
  MAX_APUNTE,
  MAX_TITULO,
  oFalla,
} from './constructor-cuaderno.ts';

const MAX_ENLACE = 2000;

const TipoRecurso = esquema.objectRef<Recurso>('Recurso').implement({
  description: 'Una fuente que la persona reunió por su cuenta.',
  fields: (t) => ({
    id: t.exposeInt('id'),
    tipo: t.exposeString('tipo'),
    titulo: t.exposeString('titulo'),
    autor: t.exposeString('autor'),
    enlace: t.exposeString('enlace', { nullable: true }),
    texto: t.exposeString('texto'),
    investigacionId: t.exposeInt('investigacionId', { nullable: true }),
    actualizado: t.exposeString('actualizado'),
  }),
});

interface Entrada {
  tipo: string;
  titulo: string;
  autor?: string | null;
  enlace?: string | null;
  texto?: string | null;
  investigacionId?: number | null;
}

const RecursoEntrada = esquema.inputRef<Entrada>('RecursoEntrada').implement({
  fields: (t) => ({
    tipo: t.string({ required: true }),
    titulo: t.string({ required: true }),
    autor: t.string(),
    enlace: t.string(),
    texto: t.string(),
    investigacionId: t.int(),
  }),
});

function validar(
  { tipo, titulo, autor, enlace, texto, investigacionId }: Entrada,
  { investigaciones }: ContextoCuaderno,
): DatosRecurso {
  const nombre = hasta(titulo.trim(), MAX_TITULO, 'El título');
  if (!nombre) throw new GraphQLError('Escribe el título.');
  const direccion = hasta(enlace?.trim() ?? '', MAX_ENLACE, 'El enlace');
  const url = direccion ? leerEnlace(direccion) : null;
  if (direccion && !url) throw new GraphQLError('El enlace no es una dirección web.');
  // La lista ya viene limitada a la cuenta: así no se enlaza con la investigación de otra persona.
  if (investigacionId != null && !investigaciones.listar().some((i) => i.id === investigacionId))
    throw new GraphQLError('Esa investigación ya no existe.');
  return {
    tipo: entre(tipo, TIPOS_RECURSO),
    titulo: nombre,
    autor: hasta(autor?.trim() ?? '', MAX_TITULO, 'El autor'),
    enlace: url,
    texto: hasta(texto?.trim() ?? '', MAX_APUNTE, 'El fragmento'),
    investigacionId: investigacionId ?? null,
  };
}

esquema.queryFields((t) => ({
  recursos: t.field({
    type: [TipoRecurso],
    resolve: (_, __, { recursos }) => recursos.listar(),
  }),
}));

esquema.mutationFields((t) => ({
  crearRecurso: t.field({
    type: TipoRecurso,
    args: { datos: t.arg({ type: RecursoEntrada, required: true }) },
    resolve: (_, { datos }, contexto) => {
      const recurso = contexto.recursos.crear(validar(datos, contexto));
      contexto.memoria.actualizar();
      return recurso;
    },
  }),
  cambiarRecurso: t.field({
    type: TipoRecurso,
    args: {
      id: t.arg.int({ required: true }),
      datos: t.arg({ type: RecursoEntrada, required: true }),
    },
    resolve: (_, { id, datos }, contexto) => {
      const recurso = oFalla(contexto.recursos.cambiar(id, validar(datos, contexto)));
      contexto.memoria.actualizar();
      return recurso;
    },
  }),
  borrarRecurso: t.int({
    args: { id: t.arg.int({ required: true }) },
    resolve: (_, { id }, { recursos, memoria }) => {
      recursos.borrar(id);
      memoria.actualizar();
      return id;
    },
  }),
}));
