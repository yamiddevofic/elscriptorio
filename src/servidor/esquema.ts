import SchemaBuilder from '@pothos/core';
import { GraphQLError } from 'graphql';
import type { Buscador } from '../conocimiento/buscador.ts';
import type { ReferenciaOficial } from '../conocimiento/fuentes-locales.ts';
import type { Orientacion, Orientador } from '../conocimiento/orientador.ts';
import type { PasajesAntiguos } from '../conocimiento/pasajes-antiguos.ts';
import { type Sugerencia, sugerir } from '../conocimiento/sugerencias.ts';
import { type Adjunto, adjuntoValido, MAX_ADJUNTO } from '../dominio/adjunto.ts';
import {
  type LugarAntiguo,
  type Numeral,
  puedeMostrarTexto,
  type RepositorioCatecismo,
  TOTAL_NUMERALES,
} from '../dominio/catecismo.ts';
import { paginaOficial } from '../dominio/cita.ts';
import type { Cita } from '../dominio/delicados.ts';
import { MAX_RANGO, MAX_TEXTO } from '../dominio/intencion.ts';
import type { MaterialCitable } from '../dominio/notas.ts';
import type { RepositorioSecciones, Seccion } from '../dominio/seccion.ts';
import type { Asistente, SucesoRespuesta } from '../ia/asistente.ts';
import type { ConexionPropia, IaPropia } from '../ia/propia.ts';
import type { Proveedor } from '../ia/proveedores.ts';
import type { Prueba } from '../ia/prueba.ts';
import type { Vuelta } from '../ia/puerto.ts';
import type { Destino } from '../ia/selector.ts';
import { huellaDeVisitante } from '../seguridad/visitantes.ts';

export interface Contexto {
  secciones: RepositorioSecciones;
  catecismo: RepositorioCatecismo;
  buscador: Buscador;
  orientador: Orientador;
  asistente: Asistente;
  /** Quién responderá la próxima pregunta. */
  destino(): Promise<Destino>;
  modoLocal: boolean;
  /**
   * El libro que se busca y se cita donde no se puede mostrar el Catecismo actual (ADR-013). Su
   * texto es de dominio público y se entrega entero.
   */
  antiguo?: { id: string; pasajes: PasajesAntiguos } | null;
  /** Deja que cada visitante responda con su propia IA. Solo en público (ADR-013). */
  iaPropia?: IaPropia | null;
  /** Secciones de la biblioteca que tratan de lo mismo que el numeral. */
  seccionesAfines(numero: number): Promise<Seccion[]>;
}

/** Lo que añade el servidor GraphQL a cada petición. */
interface ContextoPeticion extends Contexto {
  request: Request;
}

const MAX_RESULTADOS = 20;
const MAX_RELACIONADOS = 5;
const MAX_HISTORIAL = 4;
const MAX_RESPUESTA = 6000;
const TIEMPO_MAXIMO = 600_000;
/** Un modelo grande en un equipo modesto tarda, pero responde: quien espera puede detenerlo. */
const TIEMPO_MAXIMO_LOCAL = 1_800_000;

const esquema = new SchemaBuilder<{
  Context: ContextoPeticion;
  DefaultFieldNullability: false;
  Inputs: { VueltaEntrada: Vuelta; ConexionEntrada: ConexionPropia; AdjuntoEntrada: Adjunto };
}>({ defaultFieldNullability: false });

const TipoSeccion = esquema.objectRef<Seccion>('Seccion').implement({
  description: 'Una de las siete áreas de la biblioteca.',
  fields: (t) => ({
    slug: t.exposeID('slug'),
    nombre: t.exposeString('nombre'),
    resumen: t.exposeString('resumen'),
    temas: t.exposeStringList('temas'),
  }),
});

const TipoSugerencia = esquema.objectRef<Sugerencia>('Sugerencia').implement({
  fields: (t) => ({
    tipo: t.exposeString('tipo'),
    titulo: t.exposeString('titulo'),
    detalle: t.exposeString('detalle'),
    ruta: t.exposeString('ruta'),
  }),
});

const seMuestra = ({ catecismo, modoLocal }: Contexto) => {
  const fuente = catecismo.fuente();
  return !!fuente && puedeMostrarTexto(fuente.derechos, modoLocal);
};

const TipoLugarAntiguo = esquema.objectRef<LugarAntiguo>('LugarAntiguo').implement({
  description: 'Dónde está un pasaje de un catecismo antiguo de dominio público.',
  fields: (t) => ({ libro: t.exposeString('libro'), ruta: t.exposeString('ruta') }),
});

const TipoNumeral = esquema.objectRef<Numeral>('Numeral').implement({
  description: 'Un numeral del Catecismo de la Iglesia Católica.',
  fields: (t) => ({
    numero: t.exposeInt('numero'),
    parte: t.exposeInt('parte', { description: '0 es el prólogo; de 1 a 4, las partes.' }),
    titulo: t.exposeString('titulo'),
    epigrafe: t.exposeString('epigrafe', { nullable: true }),
    texto: t.string({
      nullable: true,
      description: 'Nulo cuando los derechos de la fuente no permiten mostrarlo.',
      resolve: (n, _, contexto) => (n.antiguo || seMuestra(contexto) ? n.texto : null),
    }),
    antiguo: t.field({
      type: TipoLugarAntiguo,
      nullable: true,
      description: 'Presente si no es un numeral del Catecismo actual, sino un pasaje antiguo.',
      resolve: (n) => n.antiguo ?? null,
    }),
    fragmento: t.string({
      nullable: true,
      description:
        'Cita breve. Solo acompaña a una respuesta, cuando el texto no se puede mostrar.',
      resolve: (n) => n.fragmento ?? null,
    }),
    previo: t.string({
      nullable: true,
      description: 'Texto sin número que lo antecede. Las líneas con «# » son títulos.',
      resolve: (n, _, contexto) => (seMuestra(contexto) ? n.previo : null),
    }),
    pagina: t.string({
      description: 'Dirección del numeral en la edición oficial.',
      resolve: (n) => paginaOficial(n.pagina),
    }),
  }),
});

const TipoCatecismo = esquema
  .objectRef<{ titulo: string; edicion: string; institucion: string; url: string }>('Fuente')
  .implement({
    description: 'La edición de la que proviene el texto.',
    fields: (t) => ({
      titulo: t.exposeString('titulo'),
      edicion: t.exposeString('edicion'),
      institucion: t.exposeString('institucion'),
      url: t.exposeString('url'),
    }),
  });

const TipoCita = esquema.objectRef<Cita>('Cita').implement({
  description: 'Unas palabras copiadas de la fuente y el numeral del que salen.',
  fields: (t) => ({ numero: t.exposeInt('numero'), texto: t.exposeString('texto') }),
});

const TipoOrientacion = esquema.objectRef<Orientacion>('Orientacion').implement({
  description: 'Quién debe atender lo que se escribe: un texto, Antonio o la búsqueda.',
  fields: (t) => ({
    destino: t.exposeString('destino', { description: 'texto, antonio o resultados.' }),
    certeza: t.exposeFloat('certeza', { description: 'De 0 a 1, si ese texto es la respuesta.' }),
    numeral: t.field({ type: TipoNumeral, nullable: true, resolve: (o) => o.numeral }),
    hasta: t.exposeInt('hasta', { description: 'Hasta qué numeral conviene leer.' }),
    citas: t.field({
      type: [TipoCita],
      description: 'Las frases que responden. Vacío si la fuente no se puede mostrar.',
      resolve: (o, _, contexto) => (o.numeral?.antiguo || seMuestra(contexto) ? o.citas : []),
    }),
  }),
});

/** Lo mínimo para mostrar y enlazar algo del cuaderno; el contenido completo tiene su propia API. */
const TipoMencion = esquema.objectRef<MaterialCitable>('Mencion').implement({
  description: 'Contenido del cuaderno que la IA tuvo en cuenta.',
  fields: (t) => ({
    etiqueta: t.exposeString('etiqueta', {
      nullable: true,
      description: 'Con la que la respuesta cita una nota; nula si solo dio contexto.',
    }),
    clase: t.exposeString('clase'),
    id: t.exposeString('id'),
    titulo: t.exposeString('titulo'),
    texto: t.exposeString('texto'),
    numero: t.exposeInt('numero', { nullable: true }),
  }),
});

const TipoDocumento = esquema.objectRef<ReferenciaOficial>('DocumentoRelacionado').implement({
  fields: (t) => ({
    etiqueta: t.exposeString('etiqueta'),
    titulo: t.exposeString('titulo'),
    institucion: t.exposeString('institucion'),
    tipo: t.exposeString('tipo'),
    referencia: t.exposeString('referencia'),
    url: t.exposeString('url'),
  }),
});

const TipoSuceso = esquema.objectRef<SucesoRespuesta>('SucesoRespuesta').implement({
  description: 'Un paso de la respuesta del asistente, en el orden en que ocurre.',
  fields: (t) => ({
    tipo: t.exposeString('tipo', {
      description: 'consulta, contexto, equipo, leyendo, texto, cita, borrador, fuentes o fin.',
    }),
    texto: t.string({ nullable: true, resolve: (s) => ('texto' in s ? s.texto : null) }),
    motivo: t.string({ nullable: true, resolve: (s) => ('motivo' in s ? s.motivo : null) }),
    cuantos: t.int({ nullable: true, resolve: (s) => ('cuantos' in s ? s.cuantos : null) }),
    respaldada: t.boolean({
      nullable: true,
      resolve: (s) => ('respaldada' in s ? s.respaldada : null),
    }),
    literal: t.boolean({
      nullable: true,
      description: 'No la redactó una IA: son frases copiadas de la fuente.',
      resolve: (s) => (s.tipo === 'fin' ? (s.literal ?? false) : null),
    }),
    numerales: t.field({
      type: [TipoNumeral],
      resolve: (s) => (s.tipo === 'cita' ? [s.numeral] : s.tipo === 'fuentes' ? s.numerales : []),
    }),
    materiales: t.field({
      type: [TipoMencion],
      resolve: (s) => (s.tipo === 'contexto' ? s.materiales : []),
    }),
    documentos: t.field({
      type: [TipoDocumento],
      resolve: (s) => (s.tipo === 'documentos' ? s.documentos : []),
    }),
    ocupado: t.boolean({
      description: 'El equipo atiende a otros programas: se espera a que se libere.',
      resolve: (s) => s.tipo === 'equipo' && s.ocupado,
    }),
    avisos: t.stringList({
      description: 'Lo que en el equipo puede frenar a un modelo local.',
      resolve: (s) => (s.tipo === 'equipo' ? s.avisos : []),
    }),
    consultados: t.boolean({
      nullable: true,
      resolve: (s) => (s.tipo === 'documentos' ? s.consultados : null),
    }),
  }),
});

const TipoDestino = esquema.objectRef<Destino>('Destino').implement({
  description: 'El modelo que responde las preguntas, para avisar de adónde van.',
  fields: (t) => ({
    local: t.exposeBoolean('local'),
    publico: t.exposeBoolean('publico', {
      description: 'Si responde un servidor abierto a cualquiera y no el equipo de la persona.',
    }),
    proveedor: t.exposeString('proveedor'),
    modelo: t.exposeString('modelo', { nullable: true }),
    conCuaderno: t.exposeBoolean('conCuaderno', {
      description: 'Si la pregunta va acompañada de lo relacionado del cuaderno.',
    }),
  }),
});

const TipoRelacionados = esquema
  .objectRef<{ numerales: Numeral[]; secciones: Seccion[] }>('Relacionados')
  .implement({
    fields: (t) => ({
      numerales: t.field({ type: [TipoNumeral], resolve: (r) => r.numerales }),
      secciones: t.field({ type: [TipoSeccion], resolve: (r) => r.secciones }),
    }),
  });

const VueltaEntrada = esquema.inputType('VueltaEntrada', {
  description: 'Una pregunta anterior de esta conversación, con su respuesta.',
  fields: (t) => ({
    pregunta: t.string({ required: true }),
    respuesta: t.string({ required: true }),
  }),
});

function textoValido(texto: string, nombre: string): string {
  const limpio = texto.trim();
  if (limpio.length < 1 || limpio.length > MAX_TEXTO) {
    throw new GraphQLError(`${nombre} debe tener entre 1 y ${MAX_TEXTO} caracteres.`);
  }
  return limpio;
}

const AdjuntoEntrada = esquema.inputType('AdjuntoEntrada', {
  description: 'El fragmento o la nota que se seleccionó para preguntar sobre ello.',
  fields: (t) => ({
    origen: t.string({ required: true }),
    texto: t.string({ required: true }),
    numero: t.int(),
  }),
});

function adjuntoDe(adjunto: Adjunto | null | undefined): Adjunto | null {
  if (!adjunto) return null;
  if (!adjuntoValido(adjunto))
    throw new GraphQLError(`El texto seleccionado debe tener entre 1 y ${MAX_ADJUNTO} caracteres.`);
  return adjunto;
}

const TipoProveedorPublico = esquema.objectRef<Proveedor>('ProveedorPublico').implement({
  description: 'Un servicio de IA que quien visita puede conectar con su propia clave.',
  fields: (t) => ({
    id: t.exposeString('id'),
    nombre: t.exposeString('nombre'),
    paginaClaves: t.exposeString('paginaClaves', { nullable: true }),
  }),
});

const TipoPruebaConexion = esquema.objectRef<Prueba>('PruebaConexion').implement({
  fields: (t) => ({
    bien: t.exposeBoolean('bien'),
    motivo: t.exposeString('motivo', { nullable: true }),
    modelos: t.exposeStringList('modelos'),
    ms: t.exposeInt('ms'),
  }),
});

const ConexionEntrada = esquema.inputType('ConexionEntrada', {
  description: 'La IA de quien pregunta. Se usa en esta petición y no se guarda.',
  fields: (t) => ({
    proveedor: t.string({ required: true }),
    modelo: t.string({ required: true }),
    clave: t.string({ required: true }),
  }),
});

const sinIaPropia = () => new GraphQLError('Aquí no se puede conectar otra IA.');

/** Si la conexión no sirve se dice: la pregunta no debe acabar en otro proveedor sin avisar. */
function modeloDe(conexion: ConexionPropia | null | undefined, iaPropia: Contexto['iaPropia']) {
  if (!conexion) return undefined;
  if (!iaPropia) throw sinIaPropia();
  const modelo = iaPropia.modelo(conexion);
  if (!modelo) throw new GraphQLError('Esa conexión con IA no es válida.');
  return modelo;
}

esquema.queryType({
  fields: (t) => ({
    proveedores: t.field({
      type: [TipoProveedorPublico],
      description: 'Las IA que quien visita puede conectar. Vacío donde no se permite.',
      resolve: (_, __, { iaPropia }) => [...(iaPropia?.proveedores ?? [])],
    }),
    probarConexion: t.field({
      type: TipoPruebaConexion,
      description:
        'Lista los modelos del proveedor: valida la clave sin gastar saldo ni guardarla.',
      args: {
        proveedor: t.arg.string({ required: true }),
        clave: t.arg.string({ required: true }),
      },
      resolve: (_, conexion, { iaPropia, request }) => {
        if (!iaPropia) throw sinIaPropia();
        return iaPropia.probar(conexion, huellaDeVisitante(request));
      },
    }),
    secciones: t.field({
      type: [TipoSeccion],
      description: 'Las siete secciones, en su orden.',
      resolve: (_, __, { secciones }) => secciones.todas(),
    }),
    fuente: t.field({
      type: TipoCatecismo,
      nullable: true,
      description: 'La edición del Catecismo instalada. Nulo si todavía no se ha preparado.',
      resolve: (_, __, { catecismo }) => catecismo.fuente(),
    }),
    libroPublico: t.string({
      nullable: true,
      description: 'El catecismo antiguo que se busca y se cita aquí. Nulo si es el actual.',
      resolve: (_, __, { antiguo }) => antiguo?.id ?? null,
    }),
    destino: t.field({ type: TipoDestino, resolve: (_, __, { destino }) => destino() }),
    cuaderno: t.boolean({
      description: 'Si esta instalación tiene el cuaderno local de un usuario (ADR-008).',
      resolve: (_, __, { modoLocal }) => modoLocal,
    }),
    relacionados: t.field({
      type: TipoRelacionados,
      description: 'Otros lugares del Catecismo y de la biblioteca que tratan de lo mismo.',
      args: { numero: t.arg.int({ required: true }) },
      resolve: async (_, { numero }, { buscador, seccionesAfines }) => ({
        numerales: buscador.relacionados(numero, MAX_RELACIONADOS),
        secciones: await seccionesAfines(numero),
      }),
    }),
    sugerencias: t.field({
      type: [TipoSugerencia],
      args: { consulta: t.arg.string({ required: true }) },
      resolve: (_, { consulta }, { catecismo, secciones, antiguo }) =>
        sugerir(textoValido(consulta, 'La consulta'), antiguo?.pasajes ?? catecismo, secciones),
    }),
    orientacion: t.field({
      type: TipoOrientacion,
      description: 'Si un texto responde por sí solo a lo escrito, o si le toca a Antonio.',
      args: {
        consulta: t.arg.string({ required: true }),
        aFondo: t.arg.boolean({ required: true, description: 'Buscar también por significado.' }),
      },
      resolve: (_, { consulta, aFondo }, { orientador }) =>
        orientador.orientar(textoValido(consulta, 'La consulta'), aFondo),
    }),
    buscar: t.field({
      type: [TipoNumeral],
      description: 'Numerales por palabras y significado, los más pertinentes primero.',
      args: { consulta: t.arg.string({ required: true }) },
      resolve: (_, { consulta }, { buscador, antiguo }) =>
        (antiguo?.pasajes ?? buscador).buscar(textoValido(consulta, 'La consulta'), MAX_RESULTADOS),
    }),
    numerales: t.field({
      type: [TipoNumeral],
      description: `Numerales consecutivos, ${MAX_RANGO} como máximo.`,
      args: { desde: t.arg.int({ required: true }), hasta: t.arg.int({ required: true }) },
      resolve: (_, { desde, hasta }, { catecismo }) => {
        if (desde < 1 || hasta < desde || hasta > TOTAL_NUMERALES || hasta - desde >= MAX_RANGO) {
          throw new GraphQLError('Ese rango de numerales no es válido.');
        }
        return catecismo.rango(desde, hasta);
      },
    }),
  }),
});

esquema.subscriptionType({
  fields: (t) => ({
    preguntar: t.field({
      type: TipoSuceso,
      description: 'Responde una pregunta con apoyo en el Catecismo. Esta API no guarda nada.',
      args: {
        pregunta: t.arg.string({ required: true }),
        historial: t.arg({ type: [VueltaEntrada], defaultValue: [] }),
        seccion: t.arg.string(),
        conexion: t.arg({ type: ConexionEntrada }),
        adjunto: t.arg({ type: AdjuntoEntrada }),
      },
      subscribe: (
        _,
        { pregunta, historial, seccion, conexion, adjunto },
        { asistente, iaPropia, modoLocal, request },
      ) =>
        asistente.preguntar(
          textoValido(pregunta, 'La pregunta'),
          (historial ?? []).slice(-MAX_HISTORIAL).map((v) => ({
            pregunta: textoValido(v.pregunta, 'Cada pregunta anterior'),
            respuesta: v.respuesta.slice(0, MAX_RESPUESTA),
          })),
          AbortSignal.any([
            request.signal,
            AbortSignal.timeout(modoLocal ? TIEMPO_MAXIMO_LOCAL : TIEMPO_MAXIMO),
          ]),
          seccion ?? undefined,
          huellaDeVisitante(request),
          modeloDe(conexion, iaPropia),
          adjuntoDe(adjunto),
        ),
      resolve: (suceso) => suceso,
    }),
  }),
});

/** Esquema público: solo lectura. La administración tendrá el suyo, separado (ADR-002). */
export const esquemaPublico = esquema.toSchema();
