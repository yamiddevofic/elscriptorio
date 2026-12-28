import SchemaBuilder from '@pothos/core';
import { GraphQLError } from 'graphql';
import type { EstadoIndice, Indexador } from '../conocimiento/indexador.ts';
import type { Ajustes, RepositorioAjustes } from '../dominio/ajustes.ts';
import type { EstadoOllama, ModeloInstalado, Ollama } from '../ia/ollama.ts';
import {
  esClave,
  esNombreDeModelo,
  PROVEEDORES,
  type Proveedor,
  proveedorDe,
} from '../ia/proveedores.ts';
import { medir, type Prueba } from '../ia/prueba.ts';
import type { Selector } from '../ia/selector.ts';
import type { AlmacenDeClaves } from '../persistencia/claves.ts';
import { esAnfitrionLocal } from './config.ts';

/** Todo lo que necesita Configuración. Solo existe en modo local: no hay sesión que la proteja. */
export interface ContextoAjustes {
  ajustes: RepositorioAjustes;
  claves: AlmacenDeClaves;
  ollama: Ollama;
  selector: Selector;
  indexador: Indexador;
  /** Lo que en el equipo puede frenar a ese modelo. */
  avisosDelEquipo?(modelo: string | null): Promise<string[]>;
  alFallarIndice(error: unknown): void;
}

const esquema = new SchemaBuilder<{
  Context: ContextoAjustes;
  DefaultFieldNullability: false;
}>({ defaultFieldNullability: false });

const TipoProveedor = esquema.objectRef<Proveedor>('Proveedor').implement({
  fields: (t) => ({
    id: t.exposeString('id'),
    nombre: t.exposeString('nombre'),
    variable: t.exposeString('variable'),
    paginaClaves: t.exposeString('paginaClaves', { nullable: true }),
    modelo: t.string({ nullable: true, resolve: (p, _, { selector }) => selector.modeloNube(p) }),
    clave: t.string({
      description: 'De dónde sale la clave: guardada, entorno o ninguna. Nunca la clave misma.',
      resolve: (p, _, { claves }) => claves.origen(p.id),
    }),
  }),
});

const TipoAjustes = esquema.objectRef<Ajustes>('Ajustes').implement({
  fields: (t) => ({
    origen: t.exposeString('origen'),
    modeloLocal: t.exposeString('modeloLocal', { nullable: true }),
    proveedor: t.exposeString('proveedor'),
    urlPropia: t.exposeString('urlPropia'),
    busquedaPorSignificado: t.exposeBoolean('busquedaPorSignificado'),
    modeloEmbeddings: t.exposeString('modeloEmbeddings'),
    guardarHistorial: t.exposeBoolean('guardarHistorial'),
    usarCuaderno: t.exposeBoolean('usarCuaderno'),
    cuadernoEnNube: t.exposeBoolean('cuadernoEnNube'),
    proveedores: t.field({ type: [TipoProveedor], resolve: () => [...PROVEEDORES] }),
  }),
});

const TipoModelo = esquema.objectRef<ModeloInstalado>('ModeloInstalado').implement({
  fields: (t) => ({
    nombre: t.exposeString('nombre'),
    gigas: t.float({ resolve: (m) => Math.round(m.bytes / 1e8) / 10 }),
    parametros: t.exposeString('parametros'),
    redacta: t.exposeBoolean('redacta'),
    vectoriza: t.exposeBoolean('vectoriza'),
  }),
});

const TipoOllama = esquema.objectRef<EstadoOllama>('EstadoOllama').implement({
  fields: (t) => ({
    url: t.string({ resolve: (_, __, { ollama }) => ollama.url }),
    disponible: t.exposeBoolean('disponible'),
    version: t.exposeString('version', { nullable: true }),
    modelos: t.field({ type: [TipoModelo], resolve: (o) => o.modelos }),
  }),
});

const TipoIndice = esquema.objectRef<EstadoIndice>('EstadoIndice').implement({
  fields: (t) => ({
    hechos: t.exposeInt('hechos'),
    total: t.exposeInt('total'),
    enMarcha: t.exposeBoolean('enMarcha'),
    fallo: t.exposeBoolean('fallo'),
  }),
});

const TipoPrueba = esquema.objectRef<Prueba>('Prueba').implement({
  fields: (t) => ({
    bien: t.exposeBoolean('bien'),
    motivo: t.exposeString('motivo', { nullable: true }),
    modelos: t.exposeStringList('modelos'),
    ms: t.exposeInt('ms'),
  }),
});

const existente = (id: string): Proveedor => {
  const proveedor = proveedorDe(id);
  if (!proveedor) throw new GraphQLError('Ese proveedor no existe.');
  return proveedor;
};

const nombreValido = (nombre: string): string => {
  const limpio = nombre.trim();
  if (!esNombreDeModelo(limpio)) throw new GraphQLError('Ese modelo no es válido.');
  return limpio;
};

/** La clave viaja a esta dirección: fuera del equipo solo se admite cifrada. */
function urlValida(texto: string): string {
  const url = URL.parse(texto.trim());
  const segura =
    url?.protocol === 'https:' || (url?.protocol === 'http:' && esAnfitrionLocal(url.hostname));
  if (!url || !segura || url.username || url.password) {
    throw new GraphQLError('Escribe una dirección https, o http si es de este equipo.');
  }
  return url.href.replace(/\/+$/, '');
}

const indiceActual = ({ ajustes, indexador }: ContextoAjustes) =>
  indexador.estado(ajustes.leer().modeloEmbeddings);

esquema.queryType({
  fields: (t) => ({
    ajustes: t.field({ type: TipoAjustes, resolve: (_, __, { ajustes }) => ajustes.leer() }),
    ollama: t.field({
      type: TipoOllama,
      description: 'Busca Ollama en este equipo y sus modelos.',
      resolve: (_, __, { ollama }) => ollama.detectar(),
    }),
    equipo: t.stringList({
      description: 'Memoria, batería o energía que pueden frenar al modelo local.',
      args: { modelo: t.arg.string() },
      resolve: async (_, { modelo }, { avisosDelEquipo }) =>
        (await avisosDelEquipo?.(modelo ?? null)) ?? [],
    }),
    indice: t.field({ type: TipoIndice, resolve: (_, __, c) => indiceActual(c) }),
  }),
});

esquema.mutationType({
  fields: (t) => ({
    elegirOrigen: t.field({
      type: TipoAjustes,
      args: { origen: t.arg.string({ required: true }) },
      resolve: (_, { origen }, { ajustes }) => {
        if (origen !== 'local' && origen !== 'nube') throw new GraphQLError('Origen no válido.');
        return ajustes.cambiar({ origen });
      },
    }),
    elegirModeloLocal: t.field({
      type: TipoAjustes,
      args: { modelo: t.arg.string({ required: true }) },
      resolve: (_, { modelo }, { ajustes }) =>
        ajustes.cambiar({ modeloLocal: nombreValido(modelo) }),
    }),
    elegirProveedor: t.field({
      type: TipoAjustes,
      args: { proveedor: t.arg.string({ required: true }) },
      resolve: (_, { proveedor }, { ajustes }) =>
        ajustes.cambiar({ proveedor: existente(proveedor).id }),
    }),
    elegirModeloNube: t.field({
      type: TipoAjustes,
      args: {
        proveedor: t.arg.string({ required: true }),
        modelo: t.arg.string({ required: true }),
      },
      resolve: (_, { proveedor, modelo }, { ajustes }) => {
        const { id, modelos } = existente(proveedor);
        const nombre = nombreValido(modelo);
        if (modelos && !modelos.includes(nombre)) throw new GraphQLError('Modelo no admitido.');
        const modelosNube = { ...ajustes.leer().modelosNube, [id]: nombre };
        return ajustes.cambiar({ modelosNube });
      },
    }),
    guardarUrl: t.field({
      type: TipoAjustes,
      args: { url: t.arg.string({ required: true }) },
      resolve: (_, { url }, { ajustes, claves }) => {
        const urlPropia = urlValida(url);
        // La clave se dio para la dirección anterior: no se envía a otra.
        if (urlPropia !== ajustes.leer().urlPropia) claves.borrar('otro');
        return ajustes.cambiar({ urlPropia });
      },
    }),
    guardarClave: t.field({
      type: TipoAjustes,
      args: {
        proveedor: t.arg.string({ required: true }),
        clave: t.arg.string({ required: true }),
      },
      resolve: (_, { proveedor, clave }, { ajustes, claves }) => {
        const limpia = clave.trim();
        if (!esClave(limpia)) {
          throw new GraphQLError('Eso no parece una clave: revisa que esté completa.');
        }
        claves.guardar(existente(proveedor).id, limpia);
        return ajustes.leer();
      },
    }),
    borrarClave: t.field({
      type: TipoAjustes,
      args: { proveedor: t.arg.string({ required: true }) },
      resolve: (_, { proveedor }, { ajustes, claves }) => {
        claves.borrar(existente(proveedor).id);
        return ajustes.leer();
      },
    }),
    probarNube: t.field({
      type: TipoPrueba,
      description: 'Lista los modelos del proveedor: valida la clave sin gastar saldo.',
      args: { proveedor: t.arg.string({ required: true }) },
      resolve: (_, { proveedor }, { selector }) =>
        medir(() => selector.probarNube(existente(proveedor))),
    }),
    probarLocal: t.field({
      type: TipoPrueba,
      description: 'Carga el modelo de Ollama y le pide una palabra.',
      args: { modelo: t.arg.string({ required: true }) },
      resolve: (_, { modelo }, { ollama }) =>
        medir(async () => {
          await ollama.probar(nombreValido(modelo));
          return [];
        }),
    }),
    ajustarBusqueda: t.field({
      type: TipoAjustes,
      args: {
        activa: t.arg.boolean({ required: true }),
        modelo: t.arg.string({ required: true }),
      },
      resolve: (_, { activa, modelo }, { ajustes, indexador }) => {
        const modeloEmbeddings = nombreValido(modelo).replace(/:latest$/, '');
        if (!activa || modeloEmbeddings !== ajustes.leer().modeloEmbeddings) indexador.detener();
        return ajustes.cambiar({ busquedaPorSignificado: activa, modeloEmbeddings });
      },
    }),
    ajustarCuaderno: t.field({
      type: TipoAjustes,
      args: {
        guardarHistorial: t.arg.boolean({ required: true }),
        usarCuaderno: t.arg.boolean({ required: true }),
        cuadernoEnNube: t.arg.boolean({ required: true }),
      },
      resolve: (_, cambio, { ajustes }) => ajustes.cambiar(cambio),
    }),
    prepararIndice: t.field({
      type: TipoIndice,
      args: { enMarcha: t.arg.boolean({ required: true }) },
      resolve: (_, { enMarcha }, c) => {
        if (enMarcha) {
          c.indexador.iniciar(c.ajustes.leer().modeloEmbeddings).catch(c.alFallarIndice);
        } else c.indexador.detener();
        return indiceActual(c);
      },
    }),
  }),
});

export const esquemaAjustes = esquema.toSchema();
