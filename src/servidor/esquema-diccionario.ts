import { GraphQLError } from 'graphql';
import { definicionesDe } from '../conocimiento/buscador.ts';
import { TOTAL_NUMERALES } from '../dominio/catecismo.ts';
import { claveDeTermino, type DatosTermino, esTema, type Termino } from '../dominio/diccionario.ts';
import { type ContextoCuaderno, esquema, hasta, oFalla } from './constructor-cuaderno.ts';

const MAX_TERMINO = 80;
const MAX_FORMAS = 12;
const MAX_NUMERALES = 8;
const MAX_DEFINICION = 1200;
/** Con más, la persona tendría que elegir entre numerales que ya no definen nada. */
const MAX_PROPUESTOS = 3;

const TipoTermino = esquema.objectRef<Termino>('Termino').implement({
  description: 'Una palabra del diccionario, con lo que significa y dónde lo dice el Catecismo.',
  fields: (t) => ({
    clave: t.exposeString('clave'),
    termino: t.exposeString('termino'),
    formas: t.exposeStringList('formas'),
    tema: t.exposeString('tema'),
    numerales: t.exposeIntList('numerales'),
    estado: t.exposeString('estado'),
    dePartida: t.exposeBoolean('dePartida'),
    escrita: t.exposeString('definicion', {
      description: 'Vacía si la definición es la frase literal del numeral.',
    }),
    definicion: t.string({
      resolve: (termino, _, { diccionario }) => diccionario.definicion(termino),
    }),
  }),
});

interface Propuesta {
  numerales: number[];
  definicion: string;
}
const TipoPropuesta = esquema.objectRef<Propuesta>('PropuestaTermino').implement({
  fields: (t) => ({
    numerales: t.exposeIntList('numerales'),
    definicion: t.exposeString('definicion'),
  }),
});

interface Entrada {
  termino: string;
  formas?: string[] | null;
  tema: string;
  numerales?: number[] | null;
  definicion?: string | null;
}
const TerminoEntrada = esquema.inputRef<Entrada>('TerminoEntrada').implement({
  fields: (t) => ({
    termino: t.string({ required: true }),
    formas: t.stringList(),
    tema: t.string({ required: true }),
    numerales: t.intList(),
    definicion: t.string(),
  }),
});

function validar({ termino, formas, tema, numerales, definicion }: Entrada): DatosTermino {
  const nombre = hasta(termino.trim(), MAX_TERMINO, 'El término');
  if (!claveDeTermino(nombre)) throw new GraphQLError('Escribe el término.');
  if (!esTema(tema)) throw new GraphQLError('Ese tema no existe.');
  const suyos = [...new Set(numerales ?? [])];
  if (suyos.some((n) => n < 1 || n > TOTAL_NUMERALES))
    throw new GraphQLError(`Los numerales van del 1 al ${TOTAL_NUMERALES}.`);
  const texto = hasta(definicion?.trim() ?? '', MAX_DEFINICION, 'La definición');
  if (!texto && suyos.length === 0)
    throw new GraphQLError('Escribe una definición o indica el numeral que lo define.');
  const claves = new Set([claveDeTermino(nombre)]);
  const otras = (formas ?? [])
    .map((f) => hasta(f.trim(), MAX_TERMINO, 'Cada nombre'))
    .filter((f) => {
      const clave = claveDeTermino(f);
      return clave && !claves.has(clave) && claves.add(clave);
    });
  if (otras.length > MAX_FORMAS || suyos.length > MAX_NUMERALES)
    throw new GraphQLError('Son demasiados nombres o numerales para un solo término.');
  return { termino: nombre, formas: otras, tema, numerales: suyos, definicion: texto };
}

const guardar = ({ diccionario }: ContextoCuaderno, datos: DatosTermino) =>
  oFalla(diccionario.guardar(datos));

esquema.queryFields((t) => ({
  diccionario: t.field({
    type: [TipoTermino],
    resolve: (_, __, { diccionario }) => diccionario.todos(),
  }),
  proponerTermino: t.field({
    type: TipoPropuesta,
    description: 'Los numerales que parecen definirlo. No lo redacta ninguna IA.',
    args: { termino: t.arg.string({ required: true }) },
    resolve: (_, { termino }, { catecismo, diccionario }) => {
      const nombre = hasta(termino.trim(), MAX_TERMINO, 'El término');
      const numerales = definicionesDe(`¿Qué es ${nombre}?`, catecismo).slice(0, MAX_PROPUESTOS);
      const datos = { termino: nombre, formas: [], tema: 'fe', numerales, definicion: '' } as const;
      return {
        numerales,
        definicion: numerales.length > 0 ? diccionario.definicion({ ...datos, formas: [] }) : '',
      };
    },
  }),
}));

esquema.mutationFields((t) => ({
  guardarTermino: t.field({
    type: TipoTermino,
    args: {
      datos: t.arg({ type: TerminoEntrada, required: true }),
      nuevo: t.arg.boolean({
        required: true,
        description: 'Si se añade: entonces no puede sustituir a otro que ya se llame igual.',
      }),
      anterior: t.arg.string({ description: 'La clave que tenía, por si le cambió el nombre.' }),
    },
    resolve: (_, { datos, nuevo, anterior }, contexto) => {
      const validos = validar(datos);
      const clave = claveDeTermino(validos.termino);
      const { diccionario } = contexto;
      if ((nuevo || clave !== anterior) && diccionario.termino(clave))
        throw new GraphQLError('Ese término ya está en el diccionario: búscalo y edítalo.');
      const guardado = guardar(contexto, validos);
      if (anterior && anterior !== clave) diccionario.borrar(anterior);
      return guardado;
    },
  }),
  aprobarTermino: t.field({
    type: TipoTermino,
    description: 'La persona leyó el borrador y lo da por bueno: desde ahora la IA puede usarlo.',
    args: { clave: t.arg.string({ required: true }) },
    resolve: (_, { clave }, contexto) =>
      guardar(contexto, oFalla(contexto.diccionario.termino(clave))),
  }),
  borrarTermino: t.string({
    description: 'Quita lo propio. Si el término venía con la aplicación, vuelve a verse como era.',
    args: { clave: t.arg.string({ required: true }) },
    resolve: (_, { clave }, { diccionario }) => {
      diccionario.borrar(clave);
      return clave;
    },
  }),
}));
