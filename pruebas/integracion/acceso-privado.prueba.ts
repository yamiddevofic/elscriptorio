import { generateKeyPairSync, sign } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Asistente } from '../../src/ia/asistente.ts';
import { abrirBase } from '../../src/persistencia/base.ts';
import { guardarCatecismo, repositorioCatecismo } from '../../src/persistencia/catecismo.ts';
import { repositorioSecciones } from '../../src/persistencia/secciones.ts';
import { soloPara } from '../../src/servidor/acceso-privado.ts';
import { crearAplicacion } from '../../src/servidor/aplicacion.ts';
import { leerConfiguracion } from '../../src/servidor/config.ts';
import { crearRegistro } from '../../src/servidor/registro.ts';
import { buscadorSimple, FUENTE, NUMERALES, orientadorSimple } from '../ayudas.ts';

const dominio = 'https://equipo-de-prueba.cloudflareaccess.com';
const audiencia = 'aplicacion-privada';
const correo = 'responsable@ejemplo.test';
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });

const parte = (datos: unknown) => Buffer.from(JSON.stringify(datos)).toString('base64url');
function prueba(cambios: Record<string, unknown> = {}, clave = privateKey) {
  const cuerpo = `${parte({ alg: 'RS256', kid: 'k1' })}.${parte({
    iss: dominio,
    aud: [audiencia],
    exp: Math.floor(Date.now() / 1000) + 600,
    sub: 'persona',
    email: correo,
    ...cambios,
  })}`;
  return `${cuerpo}.${sign('RSA-SHA256', Buffer.from(cuerpo), clave).toString('base64url')}`;
}

function crear() {
  vi.stubGlobal('fetch', async () =>
    Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] }),
  );
  const base = abrirBase(':memory:');
  guardarCatecismo(base, FUENTE, NUMERALES);
  const catecismo = repositorioCatecismo(base);
  return crearAplicacion({
    secciones: repositorioSecciones(base),
    catecismo,
    buscador: buscadorSimple(catecismo),
    orientador: orientadorSimple(catecismo),
    seccionesAfines: async () => [],
    destino: async () => ({
      local: true,
      publico: false,
      proveedor: 'Ollama',
      modelo: null,
      conCuaderno: false,
    }),
    asistente: {} as Asistente,
    modoLocal: true,
    accesoPrivado: soloPara({ correo, dominio, audiencia }),
    registro: crearRegistro('error', () => {}),
    produccion: true,
  });
}

const pedir = (jwt?: string, ruta = '/graphql') =>
  crear().request(`https://mi.ejemplo.test${ruta}`, {
    ...(ruta === '/graphql' && {
      method: 'POST',
      body: JSON.stringify({ query: '{ numerales(desde: 1, hasta: 1) { texto } }' }),
    }),
    headers: {
      'Content-Type': 'application/json',
      ...(jwt && { 'Cf-Access-Jwt-Assertion': jwt }),
    },
  });

afterEach(() => vi.unstubAllGlobals());

describe('acceso privado por dominio', () => {
  it('a la persona indicada le muestra el texto completo', async () => {
    const r = await pedir(prueba());
    expect(r.status).toBe(200);
    expect(r.headers.get('cache-control')).toContain('no-store');
    expect((await r.json()).data.numerales[0].texto).toBe(NUMERALES[0]?.texto);
  });
  it.each(['/graphql', '/salud', '/', '/cuaderno/graphql'])(
    'sin identidad cierra %s',
    async (r) => {
      expect((await pedir(undefined, r)).status).toBe(403);
    },
  );
  it('rechaza otro correo, otra aplicación, una firma ajena y una sesión vencida', async () => {
    const ajena = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
    for (const jwt of [
      prueba({ email: 'otra@ejemplo.test' }),
      prueba({ aud: ['otra-aplicacion'] }),
      prueba({}, ajena),
      prueba({ exp: Math.floor(Date.now() / 1000) - 1 }),
      'esto-no-es-un-jwt',
    ])
      expect((await pedir(jwt)).status).toBe(403);
  });
  it('un correo escrito en un encabezado no basta', async () => {
    const r = await crear().request('https://mi.ejemplo.test/salud', {
      headers: { 'Cf-Access-Authenticated-User-Email': correo },
    });
    expect(r.status).toBe(403);
  });
});

describe('configuración del acceso privado', () => {
  const completa = {
    NODE_ENV: 'production',
    MODO: 'local',
    CORREO_PRIVADO: 'Responsable@Ejemplo.test',
    ACCESS_TEAM_DOMAIN: dominio,
    ACCESS_AUD_TAG: audiencia,
  };
  it('se abre solo con todos sus datos', () => {
    expect(leerConfiguracion(completa).accesoPrivado).toEqual({ correo, dominio, audiencia });
    expect(leerConfiguracion({ MODO: 'local' }).accesoPrivado).toBeNull();
  });
  it.each([
    { NODE_ENV: 'development' },
    { MODO: 'publico' },
    { ACCESS_TEAM_DOMAIN: undefined, ACCESS_AUD_TAG: undefined },
  ])('no arranca a medias: %o', (falta) => {
    expect(() => leerConfiguracion({ ...completa, ...falta })).toThrow('CORREO_PRIVADO');
  });
});
