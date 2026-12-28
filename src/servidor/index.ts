import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join, relative, resolve } from 'node:path';
import { getRequestListener } from '@hono/node-server';
import { crearBuscador } from '../conocimiento/buscador.ts';
import { catecismoAntiguo, ID_LIBRO_PUBLICO } from '../conocimiento/catecismos-antiguos.ts';
import { crearDiccionario } from '../conocimiento/diccionario.ts';
import { leerFragmentos } from '../conocimiento/fuentes-locales.ts';
import { crearIndexador } from '../conocimiento/indexador.ts';
import { crearIndiceBiblioteca } from '../conocimiento/indice-biblioteca.ts';
import { crearMemoria } from '../conocimiento/memoria.ts';
import { crearOrientador } from '../conocimiento/orientador.ts';
import { type ContenidoAntiguo, crearPasajesAntiguos } from '../conocimiento/pasajes-antiguos.ts';
import { crearVectorizador } from '../conocimiento/vectorizador.ts';
import astete from '../contenido/astete-1787.json' with { type: 'json' };
import diccionarioDePartida from '../contenido/diccionario.json' with { type: 'json' };
import { compartirCuaderno } from '../dominio/ajustes.ts';
import { puedeMostrarTexto } from '../dominio/catecismo.ts';
import { type Material, materialesDe, type RepositorioCuaderno } from '../dominio/cuaderno.ts';
import {
  completarPartida,
  type EntradaDePartida,
  materialesDeTerminos,
} from '../dominio/diccionario.ts';
import { type Diagnostico, diagnosticar } from '../dominio/equipo.ts';
import { MAX_BYTES_CUENTA } from '../dominio/imagen.ts';
import {
  materialesDeInvestigaciones,
  type RepositorioInvestigaciones,
} from '../dominio/investigacion.ts';
import { materialesDeRecursos, type RepositorioRecursos } from '../dominio/recurso.ts';
import { crearAsistente, type ReglasPublicas } from '../ia/asistente.ts';
import { modeloCompatible } from '../ia/compatible.ts';
import { crearOllama } from '../ia/ollama.ts';
import { crearIaPropia } from '../ia/propia.ts';
import { PROVEEDORES } from '../ia/proveedores.ts';
import { crearCupoDiario, crearModeloPublico } from '../ia/publica.ts';
import { ErrorModelo } from '../ia/puerto.ts';
import { crearSelector, type Destino } from '../ia/selector.ts';
import { repositorioAjustes } from '../persistencia/ajustes.ts';
import { abrirBase } from '../persistencia/base.ts';
import { repositorioCatecismo } from '../persistencia/catecismo.ts';
import { almacenDeClaves } from '../persistencia/claves.ts';
import { libroDeConsumo } from '../persistencia/consumo.ts';
import { repositorioCuaderno } from '../persistencia/cuaderno.ts';
import { repositorioCuentas } from '../persistencia/cuentas.ts';
import { repositorioTerminos } from '../persistencia/diccionario.ts';
import { repositorioInvestigaciones } from '../persistencia/investigaciones.ts';
import { repositorioRecursos } from '../persistencia/recursos.ts';
import { repositorioReferencias } from '../persistencia/referencias.ts';
import { repositorioSecciones } from '../persistencia/secciones.ts';
import { almacenDeMateriales, almacenDeVectores } from '../persistencia/vectores.ts';
import { crearTurnos } from '../seguridad/visitantes.ts';
import { soloPara } from './acceso-privado.ts';
import { crearAplicacion, esRutaDeApi } from './aplicacion.ts';
import { esAnfitrionLocal, leerConfiguracion } from './config.ts';
import { leerEquipo } from './equipo.ts';
import { crearIdentidades } from './identidades.ts';
import { crearRegistro } from './registro.ts';

const RAIZ = join(import.meta.dirname, '../..');

const claseDe = (error: unknown): string => {
  const origen = error instanceof Error && error.cause instanceof Error ? error.cause : error;
  return origen instanceof Error ? origen.constructor.name : typeof origen;
};

const config = leerConfiguracion(process.env);
const registro = crearRegistro(config.nivelRegistro);
const rutaBase = resolve(RAIZ, config.rutaBase);
const base = abrirBase(rutaBase);

const carpetaWeb = join(RAIZ, 'dist');
if (config.produccion && !existsSync(join(carpetaWeb, 'index.html'))) {
  throw new Error('Falta la interfaz construida. Ejecuta antes: npm run build');
}

// Con el texto en la base manda el texto; sin él, una instalación pública se vale del índice.
const completo = repositorioCatecismo(base);
const catecismo =
  config.modoLocal || completo.total() > 0 ? completo : repositorioReferencias(base);
if (catecismo.total() === 0) {
  registro.aviso(
    config.modoLocal
      ? 'Falta el texto del Catecismo. Ejecuta: npm run ingerir'
      : 'Falta el índice del Catecismo. Ejecuta: npm run preparar:publico -- RUTA_DE_LA_BASE',
  );
}

if (process.env.IA_PUBLICA === 'si' && !config.iaPublica) {
  registro.aviso(
    'Antonio sigue apagado: solo se enciende en público, con Cloudflare o un respaldo.',
  );
}

const ajustes = repositorioAjustes(base);
const cuentas = repositorioCuentas(base);
const identidades =
  !config.modoLocal && config.dominioAcceso && config.audienciaAcceso
    ? crearIdentidades({
        cuentas,
        dominioAcceso: config.dominioAcceso,
        audienciaAcceso: config.audienciaAcceso,
      })
    : undefined;
const claves = almacenDeClaves(
  join(dirname(rutaBase), 'claves.json'),
  Object.fromEntries(PROVEEDORES.map((p) => [p.id, p.variable])),
  process.env,
);
const ollama = crearOllama(config.urlOllama);
const vectores = almacenDeVectores(base);
const indexador = crearIndexador(catecismo, vectores, ollama);
const vectorizador = crearVectorizador(ollama, ajustes);
// El tipo de un JSON no distingue los temas: lo comprueba `diccionario.prueba.ts`.
const partida = completarPartida(diccionarioDePartida as EntradaDePartida[]);
const diccionarioDe = (cuentaId: number | null = null) =>
  crearDiccionario(partida, repositorioTerminos(base, cuentaId), (numero) =>
    puedeMostrarTexto(catecismo.fuente()?.derechos ?? 'referencia', config.modoLocal)
      ? catecismo.numeral(numero)
      : undefined,
  );
const SIN_TERMINOS_PROPIOS = { listar: () => [], guardar: () => '', borrar: () => {} };
const diccionario = diccionarioDe();
const buscador = crearBuscador(catecismo, vectores, vectorizador, diccionario.nombrados);
const fuentesLocales = config.modoLocal && esAnfitrionLocal(new URL(config.urlOllama).hostname);
const biblioteca = crearIndiceBiblioteca(
  config.modoLocal ? leerFragmentos(join(dirname(rutaBase), 'fuentes', 'fragmentos.json')) : [],
  almacenDeMateriales(base, 'biblioteca'),
  vectorizador,
  fuentesLocales,
);
if (fuentesLocales) void biblioteca.actualizar();

const secciones = repositorioSecciones(base);
/** El Catecismo se busca por numerales: aquí solo cuentan las demás secciones. */
const materialesDeSecciones = secciones
  .todas()
  .filter((s) => s.slug !== 'catecismo')
  .map(
    (s): Material => ({
      clase: 'seccion',
      id: s.slug,
      trozo: 0,
      titulo: s.nombre,
      texto: `${s.resumen} ${s.temas.join(', ')}.`,
      numero: null,
    }),
  );
/** Todo lo que una persona escribió o reunió, junto a las secciones con que se relaciona. */
const reunir =
  (
    cuaderno: RepositorioCuaderno,
    investigaciones: RepositorioInvestigaciones,
    recursos: RepositorioRecursos,
  ) =>
  (): Material[] => [
    ...materialesDeSecciones,
    ...materialesDe(cuaderno),
    ...materialesDeInvestigaciones(investigaciones.listar()),
    ...materialesDeRecursos(recursos.listar()),
  ];

const cuaderno = repositorioCuaderno(base);
const investigaciones = repositorioInvestigaciones(base);
const recursos = repositorioRecursos(base);
const memoria = crearMemoria(
  reunir(cuaderno, investigaciones, recursos),
  almacenDeMateriales(base),
  vectorizador,
);
if (config.modoLocal) memoria.actualizar();

/** Con tan pocos, un modelo local apenas tarda más y ninguno pierde de vista los numerales. */
const PROPIOS = 3;
/** De esos, cuántas definiciones propias: deben quedar sitios para las notas. */
const TERMINOS = 2;
const selector = crearSelector({
  ajustes,
  claves,
  ollama,
  modeloClaudeInicial: config.modeloIa,
});

/** Si Ollama está en otra máquina, el estado de esta no dice nada. */
const diagnosticoDe = async (elegido: string | null): Promise<Diagnostico | null> => {
  if (!fuentesLocales) return null;
  const { disponible, tarda, modelos } = await ollama.detectar();
  return diagnosticar(leerEquipo(), {
    ollama: disponible ? 'abierto' : tarda ? 'tarda' : 'cerrado',
    elegido,
    modelos: modelos.filter((m) => m.redacta),
  });
};

/** Respuestas breves: cuidan el cupo gratuito y a quien lee. */
const MAX_SALIDA = 700;
/** Quien trae su IA no gasta el cupo, pero sí el servidor y las lecturas de vatican.va. */
const PREGUNTAS_CON_IA_PROPIA = 60;
const PRUEBAS_POR_HORA = 20;
const consumo = libroDeConsumo(base);
const { iaPublica } = config;
const modeloPublico =
  iaPublica &&
  crearModeloPublico({
    nube: iaPublica.cloudflare && {
      proveedor: 'Cloudflare',
      nombre: iaPublica.modelo,
      modelo: modeloCompatible(
        {
          url: `https://api.cloudflare.com/client/v4/accounts/${iaPublica.cloudflare.cuenta}/ai/v1`,
          clave: iaPublica.cloudflare.clave,
        },
        iaPublica.modelo,
        // Pensar en voz alta gasta el cupo y no se muestra.
        {
          max_completion_tokens: MAX_SALIDA,
          temperature: 0.2,
          chat_template_kwargs: { enable_thinking: false },
        },
      ),
    },
    tomarCupo: crearCupoDiario(iaPublica.porDia, consumo.usadasHoy(iaPublica.modelo)),
    async respaldo() {
      return iaPublica.respaldo ? ollama.modelo(iaPublica.respaldo) : null;
    },
    alCambiar: (causa) =>
      registro.aviso('Cloudflare no respondió: sigue el modelo del servidor', {
        motivo: causa instanceof ErrorModelo ? causa.motivo : 'otro',
      }),
  });
/** Sin permiso para mostrar el Catecismo actual, en público se busca y se cita uno antiguo (ADR-013). */
const libroAntiguo =
  config.modoLocal || catecismo.fuente()?.derechos === 'completo'
    ? undefined
    : catecismoAntiguo(ID_LIBRO_PUBLICO);
const antiguo = libroAntiguo && {
  id: libroAntiguo.id,
  // El tipo de un JSON no distingue las parejas: lo comprueba `antiguos.prueba.ts`.
  pasajes: crearPasajesAntiguos(libroAntiguo, astete as unknown as ContenidoAntiguo),
};
const reglasPublicas = (): ReglasPublicas | null => {
  if (!iaPublica) return null;
  const turnos = crearTurnos(iaPublica.porVisitante);
  const turnosPropios = crearTurnos(PREGUNTAS_CON_IA_PROPIA);
  return {
    permitir: turnos.tomar,
    permitirPropia: turnosPropios.tomar,
    // Lo que se cita, sea antiguo o tenga permiso, se puede mostrar entero.
    leer: null,
  };
};
const publico = reglasPublicas();
const SIN_IA_PUBLICA: Destino = {
  local: false,
  publico: true,
  proveedor: '',
  modelo: null,
  conCuaderno: false,
};

const orientador = crearOrientador({
  catecismo,
  buscador,
  // El de la aplicación: lo que cada persona escribió en el suyo no decide lo que es seguro.
  diccionario: crearDiccionario(partida, SIN_TERMINOS_PROPIOS, catecismo.numeral),
  antiguo: antiguo?.pasajes ?? null,
});

const cuadernoPorCuenta = identidades
  ? (cuentaId: number) => {
      const propio = repositorioCuaderno(base, undefined, cuentaId);
      const investigacionesPropias = repositorioInvestigaciones(base, cuentaId);
      const recursosPropios = repositorioRecursos(base, cuentaId);
      const memoriaPropia = crearMemoria(
        reunir(propio, investigacionesPropias, recursosPropios),
        almacenDeMateriales(base, 'cuaderno', cuentaId),
        vectorizador,
      );
      return {
        cuaderno: propio,
        investigaciones: investigacionesPropias,
        recursos: recursosPropios,
        diccionario: diccionarioDe(cuentaId),
        memoria: memoriaPropia,
        maximoEnImagenes: MAX_BYTES_CUENTA,
        ajustes,
        catecismo,
        buscador,
      };
    }
  : undefined;

const app = crearAplicacion({
  secciones,
  catecismo,
  buscador,
  orientador,
  async seccionesAfines(numero) {
    const numeral = catecismo.numeral(numero);
    if (!numeral) return [];
    const busqueda = {
      texto: `${numeral.epigrafe ?? ''} ${numeral.titulo}`,
      vector: buscador.vectorDe(numero),
    };
    const afines = await memoria.parecidos(busqueda, ['seccion'], 2);
    return secciones.todas().filter((s) => afines.some((a) => a.id === s.slug));
  },
  destino: config.modoLocal
    ? selector.destino
    : (modeloPublico?.destino ?? (async () => SIN_IA_PUBLICA)),
  modoLocal: config.modoLocal,
  iaPropia: publico && crearIaPropia(crearTurnos(PRUEBAS_POR_HORA).tomar),
  ajustes: {
    ajustes,
    claves,
    ollama,
    selector,
    indexador,
    avisosDelEquipo: async (modelo) => (await diagnosticoDe(modelo))?.avisos ?? [],
    alFallarIndice: (error) =>
      registro.aviso('se interrumpió el índice por significado', { clase: claseDe(error) }),
  },
  cuaderno: config.modoLocal
    ? { cuaderno, investigaciones, recursos, diccionario, memoria, ajustes, catecismo, buscador }
    : cuadernoPorCuenta,
  identidades,
  accesoRedLocal: config.accesoRedLocal,
  accesoPrivado: config.accesoPrivado ? soloPara(config.accesoPrivado) : undefined,
  antiguo: antiguo ?? null,
  asistente: crearAsistente({
    catecismo: antiguo?.pasajes ?? catecismo,
    buscador: antiguo
      ? { buscar: async (consulta, limite) => antiguo.pasajes.buscar(consulta, limite) }
      : buscador,
    antiguo: !!antiguo,
    orientador,
    modelo: modeloPublico ?? selector,
    sinCosto: selector.esLocal,
    consumo,
    topeMensualUsd: config.topeMensualUsd,
    preguntasPorHora: config.preguntasPorHora,
    modoLocal: config.modoLocal,
    publico,
    biblioteca,
    fuentesLocales,
    equipo: async () => diagnosticoDe((await selector.destino()).modelo),
    async propio(pregunta) {
      // En la instalación pública nadie recibe notas ajenas, ni las suyas viajan a la nube.
      if (!config.modoLocal || !compartirCuaderno(ajustes.leer())) return [];
      const terminos = materialesDeTerminos(diccionario.nombrados(pregunta)).slice(0, TERMINOS);
      const clases = ['apunte', 'ensayo', 'investigacion', 'recurso', 'pregunta'] as const;
      const parecidos = await memoria.parecidos({ texto: pregunta }, clases, PROPIOS + 1);
      // La pregunta que se acaba de hacer ya está en el historial: no se cuenta a sí misma.
      return [...terminos, ...parecidos.filter((m) => m.texto !== pregunta)].slice(0, PROPIOS);
    },
    // El mensaje del error puede repetir la pregunta: solo se anota su clase.
    alFallar: (motivo, causa) =>
      registro.aviso('el asistente respondió solo con fuentes', { motivo, clase: claseDe(causa) }),
  }),
  registro,
  produccion: config.produccion,
  urlPublica: config.urlPublica,
  urlLocal: config.urlLocal,
  // serveStatic resuelve las rutas desde la carpeta de trabajo.
  ...(config.produccion && { carpetaWeb: relative(process.cwd(), carpetaWeb) || '.' }),
});

const atenderApi = getRequestListener(app.fetch);
const servidor = createServer();

if (config.produccion) {
  servidor.on('request', atenderApi);
} else {
  // En desarrollo, Vite vive dentro del mismo proceso: un comando y un puerto.
  const { createServer: crearVite } = await import('vite');
  const vite = await crearVite({
    root: RAIZ,
    appType: 'spa',
    server: { middlewareMode: true, hmr: { server: servidor } },
  });
  servidor.on('request', (peticion, respuesta) => {
    const ruta = (peticion.url ?? '/').split('?')[0] ?? '/';
    if (esRutaDeApi(ruta)) atenderApi(peticion, respuesta);
    else vite.middlewares(peticion, respuesta);
  });
}

servidor.on('error', (error: NodeJS.ErrnoException) => {
  registro.error(
    error.code === 'EADDRINUSE'
      ? `El puerto ${config.puerto} está ocupado. Cambia PUERTO en .env.`
      : error.message,
  );
  process.exit(1);
});
servidor.listen(config.puerto, config.anfitrion, () => {
  registro.info('El Scriptorio está listo', {
    direccion: `http://${config.anfitrion}:${config.puerto}`,
  });
});

for (const senal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(senal, () => {
    indexador.detener();
    servidor.close();
    servidor.closeAllConnections();
    base.close();
    process.exit(0);
  });
}
