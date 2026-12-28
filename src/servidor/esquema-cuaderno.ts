import { GraphQLError } from 'graphql';
import type { ContenidoAntiguo } from '../conocimiento/pasajes-antiguos.ts';
import astete from '../contenido/astete-1787.json' with { type: 'json' };
import {
  type AnotacionAstete,
  type RangoAstete,
  rangoAsteteValido,
} from '../dominio/anotacion-astete.ts';
import { TOTAL_NUMERALES } from '../dominio/catecismo.ts';
import {
  type Apunte,
  CLASES,
  type Clase,
  type Ensayo,
  type Entrada,
  type Material,
  type ParteRespuesta,
  TIPOS_DE_ENTRADA,
} from '../dominio/cuaderno.ts';
import {
  type Imagen,
  MAX_BYTES_IMAGEN,
  MAX_DESCRIPCION,
  MAX_IMAGENES,
  tipoDeImagen,
} from '../dominio/imagen.ts';
import { MAX_TEXTO } from '../dominio/intencion.ts';
import { ESTADOS_INVESTIGACION, type Investigacion } from '../dominio/investigacion.ts';
import { entre, esquema, hasta, MAX_APUNTE, MAX_TITULO, oFalla } from './constructor-cuaderno.ts';
import './esquema-diccionario.ts';
import './esquema-recursos.ts';

const MAX_CITA = 6000;
const MAX_CITA_ASTETE = 6000;
export const MAX_ENSAYO = 100_000;
const MAX_PARTES = 400;
const PAGINA = 30;
const MAX_PARECIDOS = 12;

const MAX_LADO = 10_000;

/** Comprueba el ancla y el texto contra la transcripción local, sin confiar en el navegador. */
function coincideConAstete(rango: RangoAstete, cita: string): boolean {
  const bloques = (astete as unknown as ContenidoAntiguo)[rango.seccion];
  if (!bloques) return false;
  const primero = bloques[rango.desdeBloque];
  const ultimo = bloques[rango.hastaBloque];
  if (!primero || !ultimo || rango.desde > primero[1].length || rango.hasta > ultimo[1].length)
    return false;
  const fragmento = bloques
    .slice(rango.desdeBloque, rango.hastaBloque + 1)
    .map(([_, texto], indice) => {
      const desde = indice === 0 ? rango.desde : 0;
      const hasta = rango.desdeBloque + indice === rango.hastaBloque ? rango.hasta : texto.length;
      return texto.slice(desde, hasta).replace(/\s+/gu, ' ').trim();
    })
    .filter(Boolean)
    .join('\n\n');
  return fragmento === cita.trim();
}

const TipoImagen = esquema.objectRef<Imagen>('Imagen').implement({
  description: 'Una imagen de un apunte. Se ve en `/cuaderno/imagenes/<id>`.',
  fields: (t) => ({
    id: t.exposeInt('id'),
    ancho: t.exposeInt('ancho'),
    alto: t.exposeInt('alto'),
    descripcion: t.exposeString('descripcion'),
  }),
});

const TipoApunte = esquema.objectRef<Apunte>('Apunte').implement({
  description: 'Un subrayado, un comentario o una nota suelta.',
  fields: (t) => ({
    id: t.exposeInt('id'),
    numero: t.exposeInt('numero', { nullable: true }),
    cita: t.exposeString('cita', { nullable: true }),
    inicio: t.exposeInt('inicio', { nullable: true }),
    texto: t.exposeString('texto'),
    imagenes: t.field({ type: [TipoImagen], resolve: (a) => a.imagenes }),
    actualizado: t.exposeString('actualizado'),
  }),
});

const TipoAnotacionAstete = esquema.objectRef<AnotacionAstete>('AnotacionAstete').implement({
  description: 'Un subrayado o comentario privado sobre una selección de Astete.',
  fields: (t) => ({
    id: t.exposeInt('id'),
    seccion: t.exposeString('seccion'),
    desdeBloque: t.exposeInt('desdeBloque'),
    desde: t.exposeInt('desde'),
    hastaBloque: t.exposeInt('hastaBloque'),
    hasta: t.exposeInt('hasta'),
    cita: t.exposeString('cita'),
    texto: t.exposeString('texto'),
    creado: t.exposeString('creado'),
    actualizado: t.exposeString('actualizado'),
  }),
});

const TipoEnsayo = esquema.objectRef<Ensayo>('Ensayo').implement({
  fields: (t) => ({
    id: t.exposeInt('id'),
    titulo: t.exposeString('titulo'),
    cuerpo: t.exposeString('cuerpo'),
    actualizado: t.exposeString('actualizado'),
  }),
});

const TipoInvestigacion = esquema.objectRef<Investigacion>('Investigacion').implement({
  fields: (t) => ({
    id: t.exposeInt('id'),
    pregunta: t.exposeString('pregunta'),
    respuesta: t.exposeString('respuesta'),
    fuentes: t.exposeString('fuentes'),
    estado: t.exposeString('estado'),
    actualizado: t.exposeString('actualizado'),
  }),
});

const TipoParte = esquema.objectRef<ParteRespuesta>('ParteRespuesta').implement({
  description: 'Un tramo de texto o la cita de un numeral.',
  fields: (t) => ({
    texto: t.string({ nullable: true, resolve: (p) => (p.tipo === 'texto' ? p.texto : null) }),
    numero: t.int({ nullable: true, resolve: (p) => (p.tipo === 'cita' ? p.numero : null) }),
  }),
});

const TipoEntrada = esquema.objectRef<Entrada>('Entrada').implement({
  description: 'Algo que se preguntó, se buscó o se abrió.',
  fields: (t) => ({
    id: t.exposeInt('id'),
    tipo: t.exposeString('tipo'),
    texto: t.exposeString('texto'),
    partes: t.field({ type: [TipoParte], resolve: (e) => e.partes }),
    veces: t.exposeInt('veces'),
    fecha: t.exposeString('fecha'),
  }),
});

const TipoMaterial = esquema.objectRef<Material>('Material').implement({
  description: 'Contenido relacionado con lo que se lee o se escribe.',
  fields: (t) => ({
    clase: t.exposeString('clase'),
    id: t.exposeString('id'),
    titulo: t.exposeString('titulo'),
    texto: t.exposeString('texto'),
    numero: t.exposeInt('numero', { nullable: true }),
  }),
});

const ParteEntrada = esquema.inputType('ParteEntrada', {
  fields: (t) => ({ texto: t.string(), numero: t.int() }),
});

esquema.queryFields((t) => ({
  investigaciones: t.field({
    type: [TipoInvestigacion],
    resolve: (_, __, { investigaciones }) => investigaciones.listar(),
  }),
  apuntes: t.field({
    type: [TipoApunte],
    resolve: (_, __, { cuaderno }) => cuaderno.apuntes(),
  }),
  anotacionesAstete: t.field({
    type: [TipoAnotacionAstete],
    description: 'Subrayados y comentarios de Astete, aislados por cuenta.',
    resolve: (_, __, { cuaderno }) => cuaderno.anotacionesAstete(),
  }),
  ensayos: t.field({ type: [TipoEnsayo], resolve: (_, __, { cuaderno }) => cuaderno.ensayos() }),
  ensayo: t.field({
    type: TipoEnsayo,
    nullable: true,
    args: { id: t.arg.int({ required: true }) },
    resolve: (_, { id }, { cuaderno }) => cuaderno.ensayo(id),
  }),
  historial: t.field({
    type: [TipoEntrada],
    description: `Lo más reciente primero, de ${PAGINA} en ${PAGINA}.`,
    args: {
      tipo: t.arg.string(),
      contiene: t.arg.string(),
      trasId: t.arg.int(),
      trasFecha: t.arg.string(),
    },
    resolve: (_, { tipo, contiene, trasId, trasFecha }, { cuaderno }) =>
      cuaderno.historial(
        {
          tipo: tipo ? entre(tipo, TIPOS_DE_ENTRADA) : null,
          contiene: contiene ? hasta(contiene, MAX_TEXTO, 'El filtro') : null,
          tras: trasId && trasFecha ? { id: trasId, fecha: trasFecha } : null,
        },
        PAGINA,
      ),
  }),
  parecidos: t.field({
    type: [TipoMaterial],
    description: 'Lo del cuaderno que se relaciona con un texto o con un numeral.',
    args: {
      texto: t.arg.string(),
      numero: t.arg.int(),
      clases: t.arg.stringList(),
    },
    resolve: (_, { texto, numero, clases }, { memoria, catecismo, buscador }) => {
      const buscadas: Clase[] = clases
        ? clases.map((c) => entre(c, CLASES))
        : ['apunte', 'ensayo', 'pregunta'];
      const numeral = numero ? catecismo.numeral(numero) : undefined;
      const busqueda = numeral
        ? { texto: numeral.epigrafe ?? numeral.titulo, vector: buscador.vectorDe(numeral.numero) }
        : { texto: hasta(texto?.trim() ?? '', MAX_CITA, 'El texto') };
      return busqueda.texto ? memoria.parecidos(busqueda, buscadas, MAX_PARECIDOS) : [];
    },
  }),
}));

esquema.mutationFields((t) => ({
  crearInvestigacion: t.field({
    type: TipoInvestigacion,
    args: { pregunta: t.arg.string({ required: true }) },
    resolve: (_, { pregunta }, { investigaciones }) => {
      const limpia = hasta(pregunta.trim(), MAX_TEXTO, 'La pregunta');
      if (!limpia) throw new GraphQLError('Escribe una pregunta.');
      return investigaciones.crear(limpia);
    },
  }),
  cambiarInvestigacion: t.field({
    type: TipoInvestigacion,
    args: {
      id: t.arg.int({ required: true }),
      pregunta: t.arg.string({ required: true }),
      respuesta: t.arg.string({ required: true }),
      fuentes: t.arg.string({ required: true }),
      estado: t.arg.string({ required: true }),
    },
    resolve: (_, { id, pregunta, respuesta, fuentes, estado }, { investigaciones, memoria }) => {
      const limpia = hasta(pregunta.trim(), MAX_TEXTO, 'La pregunta');
      if (!limpia) throw new GraphQLError('Escribe una pregunta.');
      const situacion = entre(estado, ESTADOS_INVESTIGACION);
      if (situacion === 'respondida' && !respuesta.trim())
        throw new GraphQLError('Escribe una respuesta antes de marcarla como respondida.');
      const cambiada = oFalla(
        investigaciones.cambiar(id, {
          pregunta: limpia,
          respuesta: hasta(respuesta, MAX_APUNTE, 'La respuesta'),
          fuentes: hasta(fuentes, MAX_APUNTE, 'Las fuentes'),
          estado: situacion,
        }),
      );
      memoria.actualizar();
      return cambiada;
    },
  }),
  borrarInvestigacion: t.int({
    args: { id: t.arg.int({ required: true }) },
    resolve: (_, { id }, { investigaciones, memoria }) => {
      investigaciones.borrar(id);
      memoria.actualizar();
      return id;
    },
  }),
  crearApunte: t.field({
    type: TipoApunte,
    args: {
      numero: t.arg.int(),
      cita: t.arg.string(),
      inicio: t.arg.int(),
      texto: t.arg.string({ required: true }),
    },
    resolve: (_, { numero, cita, inicio, texto }, { cuaderno, memoria }) => {
      const limpio = hasta(texto.trim(), MAX_APUNTE, 'El apunte');
      const conCita = !!cita && inicio != null;
      if (numero != null && (numero < 1 || numero > TOTAL_NUMERALES))
        throw new GraphQLError('Ese numeral no existe.');
      if (cita && (numero == null || inicio == null || inicio < 0))
        throw new GraphQLError('Falta decir de qué numeral es la cita.');
      if (!limpio && !conCita) throw new GraphQLError('El apunte está vacío.');
      const apunte = cuaderno.crearApunte({
        numero: numero ?? null,
        cita: conCita ? hasta(cita, MAX_CITA, 'El pasaje') : null,
        inicio: conCita ? inicio : null,
        texto: limpio,
      });
      memoria.actualizar();
      return apunte;
    },
  }),
  cambiarApunte: t.field({
    type: TipoApunte,
    args: { id: t.arg.int({ required: true }), texto: t.arg.string({ required: true }) },
    resolve: (_, { id, texto }, { cuaderno, memoria }) => {
      const limpio = hasta(texto.trim(), MAX_APUNTE, 'El apunte');
      const actual = oFalla(cuaderno.apuntes().find((a) => a.id === id));
      if (!limpio && !actual.cita) throw new GraphQLError('El apunte está vacío.');
      const apunte = oFalla(cuaderno.cambiarApunte(id, limpio));
      memoria.actualizar();
      return apunte;
    },
  }),
  borrarApunte: t.int({
    args: { id: t.arg.int({ required: true }) },
    resolve: (_, { id }, { cuaderno, memoria }) => {
      cuaderno.borrarApunte(id);
      memoria.actualizar();
      return id;
    },
  }),
  crearAnotacionAstete: t.field({
    type: TipoAnotacionAstete,
    args: {
      seccion: t.arg.string({ required: true }),
      desdeBloque: t.arg.int({ required: true }),
      desde: t.arg.int({ required: true }),
      hastaBloque: t.arg.int({ required: true }),
      hasta: t.arg.int({ required: true }),
      cita: t.arg.string({ required: true }),
      texto: t.arg.string(),
    },
    resolve: (_, args, { cuaderno }) => {
      const rango = {
        seccion: args.seccion,
        desdeBloque: args.desdeBloque,
        desde: args.desde,
        hastaBloque: args.hastaBloque,
        hasta: args.hasta,
      };
      if (!rangoAsteteValido(rango)) throw new GraphQLError('La ubicación de Astete no es válida.');
      const cita = hasta(args.cita.trim(), MAX_CITA_ASTETE, 'El fragmento');
      if (cita.length < 2) throw new GraphQLError('Selecciona un fragmento de Astete.');
      if (!coincideConAstete(rango, cita))
        throw new GraphQLError('El fragmento ya no coincide con esa ubicación de Astete.');
      return cuaderno.crearAnotacionAstete({
        ...rango,
        cita,
        texto: hasta(args.texto ?? '', MAX_APUNTE, 'El comentario').trim(),
      });
    },
  }),
  cambiarAnotacionAstete: t.field({
    type: TipoAnotacionAstete,
    args: { id: t.arg.int({ required: true }), texto: t.arg.string({ required: true }) },
    resolve: (_, { id, texto }, { cuaderno }) =>
      oFalla(cuaderno.cambiarAnotacionAstete(id, hasta(texto.trim(), MAX_APUNTE, 'El comentario'))),
  }),
  borrarAnotacionAstete: t.int({
    args: { id: t.arg.int({ required: true }) },
    resolve: (_, { id }, { cuaderno }) => {
      cuaderno.borrarAnotacionAstete(id);
      return id;
    },
  }),
  ponerImagen: t.field({
    type: TipoImagen,
    description: 'Añade una imagen a un apunte. `datos` va en base64.',
    args: {
      apunteId: t.arg.int({ required: true }),
      datos: t.arg.string({ required: true }),
      ancho: t.arg.int({ required: true }),
      alto: t.arg.int({ required: true }),
      descripcion: t.arg.string({ required: true }),
    },
    resolve: (_, { apunteId, datos, ancho, alto, descripcion }, contexto) => {
      const { cuaderno, maximoEnImagenes = Number.POSITIVE_INFINITY } = contexto;
      const bytes = Buffer.from(datos, 'base64');
      const tipo = tipoDeImagen(bytes);
      if (!tipo) throw new GraphQLError('Ese archivo no es una imagen que se pueda guardar.');
      if (bytes.length > MAX_BYTES_IMAGEN) throw new GraphQLError('La imagen es demasiado grande.');
      if ([ancho, alto].some((lado) => lado < 1 || lado > MAX_LADO))
        throw new GraphQLError('El tamaño de la imagen no es válido.');
      const apunte = oFalla(cuaderno.apuntes().find((a) => a.id === apunteId));
      if (apunte.imagenes.length >= MAX_IMAGENES)
        throw new GraphQLError(`Un apunte admite hasta ${MAX_IMAGENES} imágenes.`);
      if (cuaderno.bytesEnImagenes() + bytes.length > maximoEnImagenes)
        throw new GraphQLError('Ya no queda espacio para más imágenes en tu cuaderno.');
      return oFalla(
        cuaderno.ponerImagen(apunteId, {
          tipo,
          datos: bytes,
          ancho,
          alto,
          descripcion: hasta(descripcion.trim(), MAX_DESCRIPCION, 'La descripción'),
        }),
      );
    },
  }),
  borrarImagen: t.int({
    args: { id: t.arg.int({ required: true }) },
    resolve: (_, { id }, { cuaderno }) => {
      cuaderno.borrarImagen(id);
      return id;
    },
  }),
  crearEnsayo: t.field({
    type: TipoEnsayo,
    args: { titulo: t.arg.string({ required: true }), cuerpo: t.arg.string({ required: true }) },
    resolve: (_, { titulo, cuerpo }, { cuaderno, memoria }) => {
      const ensayo = cuaderno.crearEnsayo(
        hasta(titulo.trim(), MAX_TITULO, 'El título'),
        hasta(cuerpo, MAX_ENSAYO, 'El ensayo'),
      );
      memoria.actualizar();
      return ensayo;
    },
  }),
  cambiarEnsayo: t.field({
    type: TipoEnsayo,
    args: {
      id: t.arg.int({ required: true }),
      titulo: t.arg.string({ required: true }),
      cuerpo: t.arg.string({ required: true }),
    },
    resolve: (_, { id, titulo, cuerpo }, { cuaderno, memoria }) => {
      const ensayo = oFalla(
        cuaderno.cambiarEnsayo(
          id,
          hasta(titulo.trim(), MAX_TITULO, 'El título'),
          hasta(cuerpo, MAX_ENSAYO, 'El ensayo'),
        ),
      );
      memoria.actualizar();
      return ensayo;
    },
  }),
  borrarEnsayo: t.int({
    args: { id: t.arg.int({ required: true }) },
    resolve: (_, { id }, { cuaderno, memoria }) => {
      cuaderno.borrarEnsayo(id);
      memoria.actualizar();
      return id;
    },
  }),
  recordar: t.field({
    type: TipoEntrada,
    nullable: true,
    description: 'Anota algo en el historial. No hace nada si la persona lo desactivó.',
    args: {
      tipo: t.arg.string({ required: true }),
      texto: t.arg.string({ required: true }),
      partes: t.arg({ type: [ParteEntrada] }),
    },
    resolve: (_, { tipo, texto, partes }, { cuaderno, memoria, ajustes }) => {
      if (!ajustes.leer().guardarHistorial) return null;
      const limpio = hasta(texto.trim(), MAX_TEXTO, 'El texto');
      if (!limpio) throw new GraphQLError('El texto está vacío.');
      const respuesta = partes?.slice(0, MAX_PARTES).flatMap((p): ParteRespuesta[] => {
        if (p.numero != null) return [{ tipo: 'cita', numero: p.numero }];
        return p.texto ? [{ tipo: 'texto', texto: p.texto }] : [];
      });
      const entrada = cuaderno.recordar(entre(tipo, TIPOS_DE_ENTRADA), limpio, respuesta);
      if (entrada.tipo === 'pregunta') memoria.actualizar();
      return entrada;
    },
  }),
  borrarEntrada: t.int({
    args: { id: t.arg.int({ required: true }) },
    resolve: (_, { id }, { cuaderno, memoria }) => {
      cuaderno.borrarEntrada(id);
      memoria.actualizar();
      return id;
    },
  }),
  borrarHistorial: t.boolean({
    resolve: (_, __, { cuaderno, memoria }) => {
      cuaderno.borrarHistorial();
      memoria.actualizar();
      return true;
    },
  }),
}));

export const esquemaCuaderno = esquema.toSchema();
