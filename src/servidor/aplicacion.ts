import { join } from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import { GraphQLError, NoSchemaIntrospectionCustomRule } from 'graphql';
import { createYoga, type Plugin } from 'graphql-yoga';
import { type Context, Hono, type MiddlewareHandler } from 'hono';
import { basicAuth } from 'hono/basic-auth';
import { bodyLimit } from 'hono/body-limit';
import { secureHeaders } from 'hono/secure-headers';
import { puedeMostrarTexto } from '../dominio/catecismo.ts';
import { MAX_BYTES_IMAGEN } from '../dominio/imagen.ts';
import { leerCookieSesion } from '../seguridad/sesiones.ts';
import { esAnfitrionLocal } from './config.ts';
import type { ContextoCuaderno } from './constructor-cuaderno.ts';
import { type Contexto, esquemaPublico } from './esquema.ts';
import { type ContextoAjustes, esquemaAjustes } from './esquema-ajustes.ts';
import { esquemaCuaderno } from './esquema-cuaderno.ts';
import type { Identidades } from './identidades.ts';
import { limitarConsulta } from './limites.ts';
import { crearPaginas } from './paginas.ts';
import { leerPlantilla } from './plantilla.ts';
import type { Registro } from './registro.ts';
import { crearRutasIdentidad } from './rutas-identidad.ts';

const RUTA_AJUSTES = '/ajustes/graphql';
const RUTA_CUADERNO = '/cuaderno/graphql';
const RUTA_IMAGEN = '/cuaderno/imagenes/:id{\\d+}';
const RUTAS_API = [
  '/graphql',
  RUTA_AJUSTES,
  RUTA_CUADERNO,
  '/salud',
  '/auth/registro',
  '/auth/sesion',
  '/auth/clave',
  '/auth/salir',
  '/auth/estado',
  '/auth/cloudflare/sesion',
];

/** En desarrollo, lo demás lo sirve Vite. */
export const esRutaDeApi = (ruta: string) =>
  RUTAS_API.includes(ruta) || /^\/cuaderno\/imagenes\/\d+$/.test(ruta);

const KIB = 1024;

interface Dependencias extends Contexto {
  registro: Registro;
  produccion: boolean;
  /** Protege toda la instancia local expuesta en una red privada. */
  accesoRedLocal?: { usuario: string; clave: string } | null;
  /** Cierra toda la instancia a una persona cuando se llega por un dominio (ADR-011). */
  accesoPrivado?: MiddlewareHandler | undefined;
  /** Configuración. Se ignora fuera del modo local. */
  ajustes?: ContextoAjustes;
  /** Contexto local único o fábrica de un contexto aislado para cada cuenta pública. */
  cuaderno?: ContextoCuaderno | ((cuentaId: number) => ContextoCuaderno);
  identidades?: Identidades;
  /** Dirección pública, para enlaces absolutos y buscadores. */
  urlPublica?: string | null;
  /** Dónde está la instancia completa de este equipo. Entrar en la pública por `localhost` lleva allí. */
  urlLocal?: string | null;
  /** Carpeta con la interfaz construida. Sin ella, el servidor solo ofrece la API. */
  carpetaWeb?: string;
}

export function crearAplicacion({
  registro,
  produccion,
  accesoRedLocal,
  accesoPrivado,
  carpetaWeb,
  ajustes,
  cuaderno,
  identidades,
  urlPublica = null,
  urlLocal = null,
  ...contexto
}: Dependencias) {
  const reglas: Plugin = {
    onValidate({ addValidationRule }) {
      addValidationRule(limitarConsulta(8, 200));
      if (produccion) addValidationRule(NoSchemaIntrospectionCustomRule);
    },
    onExecute: () => ({
      onExecuteDone({ result }) {
        const errores = 'errors' in result ? (result.errors ?? []) : [];
        for (const { originalError, path } of errores) {
          if (!originalError || originalError instanceof GraphQLError) continue;
          registro.error('fallo en GraphQL', {
            campo: path?.join('.') ?? '',
            detalle: resumir(originalError),
          });
        }
      },
    }),
  };
  const comunes = {
    plugins: [reglas] as Plugin[],
    graphiql: !produccion,
    landingPage: false,
    maskedErrors: { isDev: false },
    batching: false,
    cors: false,
    // Yoga puede registrar consultas completas; aquí solo se anotan los fallos internos.
    logging: false,
  } as const;
  const yoga = createYoga({ ...comunes, schema: esquemaPublico, context: contexto });
  const crearYogaDeCuenta = (contextoCuenta: ContextoCuaderno) =>
    createYoga({
      ...comunes,
      graphqlEndpoint: RUTA_CUADERNO,
      schema: esquemaCuaderno,
      context: contextoCuenta,
    });

  const app = new Hono();

  app.use(async (c, siguiente) => {
    const inicio = performance.now();
    await siguiente();
    registro.detalle('petición', {
      metodo: c.req.method,
      ruta: c.req.path,
      estado: c.res.status,
      ms: Math.round(performance.now() - inicio),
    });
  });

  if (produccion) {
    app.use(
      secureHeaders({
        contentSecurityPolicy: {
          defaultSrc: ["'self'"],
          // React y las transiciones escriben estilos en línea; los scripts siguen restringidos.
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          objectSrc: ["'none'"],
          baseUri: ["'none'"],
          frameAncestors: ["'none'"],
          formAction: ["'self'"],
        },
      }),
    );
  }

  if (accesoPrivado) app.use('*', accesoPrivado);

  if (accesoRedLocal) {
    app.use(
      '*',
      basicAuth({
        username: accesoRedLocal.usuario,
        password: accesoRedLocal.clave,
        realm: 'El Scriptorio en la red local',
      }),
    );
  }

  app.get('/salud', (c) =>
    c.json({
      estado: 'bien',
      secciones: contexto.secciones.todas().length,
      numerales: contexto.catecismo.total(),
    }),
  );
  // Otra web abierta en el navegador no debe leer la biblioteca ni gastar el saldo de la IA.
  const protegidas = ['/graphql', RUTA_AJUSTES, RUTA_CUADERNO, '/cuaderno/imagenes/*'];
  app.on(['GET', 'POST', 'OPTIONS'], protegidas, async (c, siguiente) => {
    const origen = c.req.header('Sec-Fetch-Site') ?? 'none';
    const ajena = origen !== 'same-origin' && origen !== 'none';
    const disfrazada =
      contexto.modoLocal &&
      !esAnfitrionLocal(new URL(c.req.url).hostname) &&
      !accesoRedLocal &&
      !accesoPrivado;
    if (ajena || disfrazada) return c.json({ error: 'Origen no permitido.' }, 403);
    await siguiente();
  });
  const limitar = (maxSize: number) =>
    bodyLimit({
      maxSize,
      onError: (c) => c.json({ error: 'La petición es demasiado grande.' }, 413),
    });
  app.on(['POST'], ['/graphql', RUTA_AJUSTES], limitar(32 * KIB));
  // Una imagen viaja en base64, que ocupa un tercio más, con el resto de su petición.
  app.on(['POST'], RUTA_CUADERNO, limitar(Math.ceil((MAX_BYTES_IMAGEN * 4) / 3) + 16 * KIB));
  app.on(['GET', 'POST', 'OPTIONS'], '/graphql', (c) => yoga.fetch(c.req.raw));
  // Sin sesiones que las protejan, estas dos API solo existen en el equipo de la persona.
  if (contexto.modoLocal && ajustes) {
    const yogaAjustes = createYoga({
      ...comunes,
      graphqlEndpoint: RUTA_AJUSTES,
      schema: esquemaAjustes,
      context: ajustes,
    });
    app.post(RUTA_AJUSTES, (c) => yogaAjustes.fetch(c.req.raw));
  }
  const mostrarImagen = (c: Context, { cuaderno: suyo }: ContextoCuaderno) => {
    const imagen = suyo.imagen(Number(c.req.param('id')));
    if (!imagen) return c.notFound();
    return c.body(new Uint8Array(imagen.datos), 200, {
      'Content-Type': imagen.tipo,
      'X-Content-Type-Options': 'nosniff',
      // En un equipo compartido, la imagen no debe quedar guardada al salir de la cuenta.
      'Cache-Control': contexto.modoLocal ? 'private, max-age=31536000, immutable' : 'no-store',
    });
  };
  if (contexto.modoLocal && cuaderno && typeof cuaderno !== 'function') {
    app.get(RUTA_IMAGEN, (c) => mostrarImagen(c, cuaderno));
    const yogaCuaderno = createYoga({
      ...comunes,
      graphqlEndpoint: RUTA_CUADERNO,
      schema: esquemaCuaderno,
      context: cuaderno,
    });
    app.post(RUTA_CUADERNO, (c) => yogaCuaderno.fetch(c.req.raw));
  }
  if (!contexto.modoLocal && typeof cuaderno === 'function' && identidades) {
    const abiertos = new Map<
      number,
      { contexto: ContextoCuaderno; yoga: ReturnType<typeof crearYogaDeCuenta> }
    >();
    /** El cuaderno de quien hace la petición. Se conservan abiertos los últimos usados. */
    const abrirSuyo = (c: Context) => {
      const cuenta = identidades.resolver(leerCookieSesion(c.req.header('Cookie')));
      if (!cuenta) return null;
      let abierto = abiertos.get(cuenta.id);
      if (abierto) abiertos.delete(cuenta.id);
      else {
        if (abiertos.size >= 256) {
          const masAntiguo = abiertos.keys().next().value;
          if (masAntiguo !== undefined) abiertos.delete(masAntiguo);
        }
        const suyo = cuaderno(cuenta.id);
        abierto = { contexto: suyo, yoga: crearYogaDeCuenta(suyo) };
      }
      abiertos.set(cuenta.id, abierto);
      return abierto;
    };
    app.post(
      RUTA_CUADERNO,
      (c) =>
        abrirSuyo(c)?.yoga.fetch(c.req.raw) ??
        c.json({ error: 'Inicia sesión para abrir tu cuaderno.' }, 401),
    );
    app.get(RUTA_IMAGEN, (c) => {
      const suyo = abrirSuyo(c);
      return suyo ? mostrarImagen(c, suyo.contexto) : c.notFound();
    });
  }
  app.all(RUTA_AJUSTES, (c) => c.notFound());
  if (contexto.modoLocal && (!cuaderno || typeof cuaderno === 'function'))
    app.all(RUTA_CUADERNO, (c) => c.notFound());

  if (identidades) {
    app.on(
      ['POST'],
      ['/auth/registro', '/auth/sesion', '/auth/clave', '/auth/salir'],
      (c, siguiente) => {
        const origen = c.req.header('Sec-Fetch-Site') ?? 'none';
        if (origen !== 'same-origin' && origen !== 'none')
          return c.json({ error: 'Origen no permitido.' }, 403);
        return siguiente();
      },
    );
    app.route('/', crearRutasIdentidad(identidades, produccion));
  } else {
    // La interfaz lo pregunta al abrir: que no haya cuentas es una respuesta, no un fallo.
    app.get('/auth/estado', (c) => c.json({ cuenta: null, metodos: null }));
  }

  if (carpetaWeb) {
    app.use(
      '/assets/*',
      serveStatic({
        root: carpetaWeb,
        onFound: (_, c) => c.header('Cache-Control', 'public, max-age=31536000, immutable'),
      }),
    );
    const fuente = contexto.catecismo.fuente();
    const paginas = crearPaginas({
      catecismo: contexto.catecismo,
      secciones: contexto.secciones,
      muestraTexto: !!fuente && puedeMostrarTexto(fuente.derechos, contexto.modoLocal),
      modoLocal: contexto.modoLocal,
      urlPublica,
      plantilla: leerPlantilla(join(carpetaWeb, 'index.html')),
    });
    app.get('/robots.txt', (c) => c.text(paginas.robots()));
    app.get('/sitemap.xml', (c) => {
      const mapa = paginas.sitemap();
      return mapa ? c.body(mapa, 200, { 'Content-Type': 'application/xml' }) : c.notFound();
    });
    // Lo que no parece un archivo es una página, y su contenido lo resuelve el navegador.
    app.get('*', async (c, siguiente) => {
      if (/\.[a-z0-9]+$/i.test(c.req.path)) return siguiente();
      // Quien llega por el dominio trae su nombre: `localhost` solo lo usa quien está en este equipo.
      if (urlLocal && !contexto.modoLocal && esAnfitrionLocal(new URL(c.req.url).hostname))
        return c.redirect(`${urlLocal}${c.req.path}`, 302);
      const { cuerpo, estado } = paginas.html(c.req.path);
      return c.html(cuerpo, estado);
    });
    app.use('*', serveStatic({ root: carpetaWeb }));
  }

  app.notFound((c) => c.json({ error: 'No encontrado.' }, 404));
  app.onError((error, c) => {
    registro.error('fallo no controlado', { ruta: c.req.path, detalle: resumir(error) });
    return c.json({ error: 'Algo falló en el servidor.' }, 500);
  });
  return app;
}

const resumir = (error: Error) => (error.stack ?? error.message).slice(0, 2000);
