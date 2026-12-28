import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type DocumentNode, print } from 'graphql';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { crearIndexador } from '../../src/conocimiento/indexador.ts';
import { crearOllama } from '../../src/ia/ollama.ts';
import { PROVEEDORES } from '../../src/ia/proveedores.ts';
import type { Herramientas } from '../../src/ia/puerto.ts';
import { crearSelector } from '../../src/ia/selector.ts';
import { repositorioAjustes } from '../../src/persistencia/ajustes.ts';
import { abrirBase } from '../../src/persistencia/base.ts';
import { guardarCatecismo, repositorioCatecismo } from '../../src/persistencia/catecismo.ts';
import { almacenDeClaves } from '../../src/persistencia/claves.ts';
import { repositorioSecciones } from '../../src/persistencia/secciones.ts';
import { almacenDeVectores } from '../../src/persistencia/vectores.ts';
import { crearAplicacion } from '../../src/servidor/aplicacion.ts';
import { crearRegistro } from '../../src/servidor/registro.ts';
import * as C from '../../src/web/consultas-ajustes.ts';
import { buscadorSimple, FUENTE, NUMERALES, orientadorSimple, reunir } from '../ayudas.ts';
import { abrirServicio, CLAVE_BUENA, comoNube, comoOllama } from '../servicio.ts';

const RESPUESTA = 'En el jardín se canta [3]. También hay una fuente [1].';
let carpeta: string;
let servicio: Awaited<ReturnType<typeof abrirServicio>>;
let lineas: string[];
let variables: Record<string, string>;

beforeEach(async () => {
  carpeta = mkdtempSync(join(tmpdir(), 'scriptorio-ajustes-'));
  lineas = [];
  variables = {};
  servicio = await abrirServicio((l) =>
    l.ruta.startsWith('/v1/') ? comoNube(l, RESPUESTA) : comoOllama(l, RESPUESTA),
  );
});
afterEach(() => {
  servicio.cerrar();
  rmSync(carpeta, { recursive: true });
});

function crear({
  modoLocal = true,
  urlOllama = servicio.url,
  avisosDelEquipo = async (_: string | null) => [] as string[],
} = {}) {
  const base = abrirBase(':memory:');
  guardarCatecismo(base, FUENTE, NUMERALES);
  const catecismo = repositorioCatecismo(base);
  const ajustes = repositorioAjustes(base);
  const nombres = Object.fromEntries(PROVEEDORES.map((p) => [p.id, p.variable]));
  const claves = almacenDeClaves(join(carpeta, 'claves.json'), nombres, variables);
  const ollama = crearOllama(urlOllama);
  const selector = crearSelector({
    ajustes,
    claves,
    ollama,
    modeloClaudeInicial: 'claude-opus-5-6',
  });
  const app = crearAplicacion({
    secciones: repositorioSecciones(base),
    catecismo,
    buscador: buscadorSimple(catecismo),
    orientador: orientadorSimple(catecismo),
    seccionesAfines: async () => [],
    destino: selector.destino,
    asistente: { preguntar: () => reunirNada() },
    modoLocal,
    ajustes: {
      ajustes,
      claves,
      ollama,
      selector,
      indexador: crearIndexador(catecismo, almacenDeVectores(base), ollama),
      avisosDelEquipo,
      alFallarIndice: () => {},
    },
    registro: crearRegistro('detalle', (l) => lineas.push(l)),
    produccion: true,
  });
  const pedir = async (
    consulta: DocumentNode,
    variables: Record<string, unknown> = {},
    cabeceras: Record<string, string> = {},
  ) => {
    const r = await app.request('http://127.0.0.1:4310/ajustes/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...cabeceras },
      body: JSON.stringify({ query: print(consulta), variables }),
    });
    const texto = await r.text();
    // biome-ignore lint/suspicious/noExplicitAny: cada prueba comprueba la forma que espera.
    return { estado: r.status, texto, datos: (r.ok ? JSON.parse(texto) : {}) as any };
  };
  return { pedir, selector, ajustes, ollama };
}
async function* reunirNada() {}

const herramientas: Herramientas = {
  buscar: async () => [NUMERALES[2], NUMERALES[0]].flatMap((n) => n ?? []),
  abrir: () => [],
};
const preguntar = (s: ReturnType<typeof crear>['selector']) =>
  reunir(s.responder('¿Qué hay?', [], herramientas, new AbortController().signal));

describe('claves', () => {
  it('se guardan solo en el servidor y nunca vuelven ni se registran', async () => {
    const { pedir } = crear();
    const secreta = 'sk-muy-secreta-123456';
    const guardada = await pedir(C.GUARDAR_CLAVE, { proveedor: 'openai', clave: secreta });
    const leida = await pedir(C.AJUSTES);
    const openai = leida.datos.data.ajustes.proveedores.find(
      (p: C.ProveedorVista) => p.id === 'openai',
    );
    expect(openai.clave).toBe('guardada');
    expect(guardada.texto + leida.texto + lineas.join()).not.toContain('secreta');

    const archivo = join(carpeta, 'claves.json');
    expect(statSync(archivo).mode & 0o777).toBe(0o600);
    expect(readFileSync(archivo, 'utf8')).toContain(secreta);

    await pedir(C.BORRAR_CLAVE, { proveedor: 'openai' });
    expect(readFileSync(archivo, 'utf8')).not.toContain(secreta);
  });

  it('también valen las variables de entorno', async () => {
    variables = { MISTRAL_API_KEY: 'del-entorno' };
    const { datos } = await crear().pedir(C.AJUSTES);
    const de = (id: string) =>
      datos.data.ajustes.proveedores.find((p: C.ProveedorVista) => p.id === id).clave;
    expect([de('mistral'), de('groq')]).toEqual(['entorno', 'ninguna']);
  });

  it('cambiar la dirección propia olvida la clave que era para la anterior', async () => {
    const { pedir } = crear();
    await pedir(C.GUARDAR_URL, { url: 'https://uno.test/v1' });
    await pedir(C.GUARDAR_CLAVE, { proveedor: 'otro', clave: CLAVE_BUENA });
    await pedir(C.GUARDAR_URL, { url: 'https://dos.test/v1' });
    const { datos } = await pedir(C.AJUSTES);
    expect(datos.data.ajustes.proveedores.at(-1)).toMatchObject({ id: 'otro', clave: 'ninguna' });
  });

  it.each(['http://lejos.test/v1', 'ftp://x', 'https://u:c@x.test', 'nada'])(
    'rechaza la dirección %s',
    async (url) => {
      expect((await crear().pedir(C.GUARDAR_URL, { url })).datos.errors).toBeDefined();
    },
  );
});

describe('protección', () => {
  it('no existe en modo público ni para otras webs', async () => {
    expect((await crear({ modoLocal: false }).pedir(C.AJUSTES)).estado).toBe(404);
    const ajena = { 'Sec-Fetch-Site': 'cross-site' };
    expect((await crear().pedir(C.AJUSTES, {}, ajena)).estado).toBe(403);
  });
});

describe('Ollama', () => {
  it('se detecta con sus modelos y se prueba de verdad', async () => {
    const { pedir } = crear();
    const { ollama } = (await pedir(C.OLLAMA)).datos.data;
    expect(ollama).toMatchObject({ disponible: true, version: '9.9.9' });
    expect(ollama.modelos.map((m: C.ModeloVista) => [m.nombre, m.redacta])).toEqual([
      ['embeddinggemma:latest', false],
      ['ligero:3b', true],
      ['grande:9b', true],
    ]);
    const probar = async (modelo: string) =>
      (await pedir(C.PROBAR_LOCAL, { modelo })).datos.data.prueba;
    expect(await probar('ligero:3b')).toMatchObject({ bien: true });
    expect(await probar('ausente')).toMatchObject({ bien: false, motivo: 'sin-modelo' });
  });

  it('responde con citas usando el modelo instalado más ligero', async () => {
    const { selector } = crear();
    expect(await selector.destino()).toEqual({
      local: true,
      publico: false,
      conCuaderno: true,
      proveedor: 'Ollama',
      modelo: 'ligero:3b',
    });
    const sucesos = await preguntar(selector);
    expect(sucesos.filter((s) => s.tipo === 'cita')).toEqual([
      { tipo: 'cita', numero: 3 },
      { tipo: 'cita', numero: 1 },
    ]);
    expect(sucesos.at(-1)).toEqual({ tipo: 'fin', motivo: 'completa' });
    expect(servicio.llamadas.at(-1)?.cuerpo).toMatchObject({ model: 'ligero:3b', think: false });
  });

  it('dice qué frena al modelo elegido en este equipo', async () => {
    const { pedir } = crear({ avisosDelEquipo: async (m) => [`${m} no cabe`] });
    const { datos } = await pedir(C.EQUIPO, { modelo: 'grande:9b' });
    expect(datos.data.equipo).toEqual(['grande:9b no cabe']);
  });

  it('al cambiar de modelo suelta el anterior: los dos a la vez no caben', async () => {
    const { ollama } = crear();
    await ollama.probar('ligero:3b');
    await ollama.probar('ligero:3b');
    expect(servicio.llamadas.filter((l) => l.ruta === '/api/generate')).toEqual([]);
    await ollama.probar('grande:9b');
    expect(servicio.llamadas.filter((l) => l.ruta === '/api/generate')).toMatchObject([
      { cuerpo: { model: 'ligero:3b', keep_alive: 0 } },
    ]);
  });

  it.each([
    ['model requires more system memory (9.8 GiB) than is available', 'sin-memoria'],
    ['llama runner process has terminated', 'averiado'],
  ])('si se cae a media respuesta por «%s», lo dice', async (error, motivo) => {
    const propio = await abrirServicio((l) =>
      l.ruta === '/api/chat'
        ? { lineas: [JSON.stringify({ message: { content: 'En' } }), JSON.stringify({ error })] }
        : comoOllama(l, RESPUESTA),
    );
    try {
      const { selector } = crear({ urlOllama: propio.url });
      await expect(preguntar(selector)).rejects.toMatchObject({ motivo });
    } finally {
      propio.cerrar();
    }
  });

  it('si el modelo gasta todo pensando, le da más sitio una sola vez', async () => {
    const propio = await abrirServicio((l) => {
      if (l.ruta !== '/api/chat') return comoOllama(l, RESPUESTA);
      const final = (content: string, done_reason: string) => ({
        lineas: [JSON.stringify({ message: { content }, done: true, done_reason })],
      });
      return l.cuerpo.options.num_predict < 1000 ? final('', 'length') : final('Sí [3].', 'stop');
    });
    try {
      const sucesos = await preguntar(crear({ urlOllama: propio.url }).selector);
      expect(sucesos.at(-1)).toEqual({ tipo: 'fin', motivo: 'completa' });
      expect(propio.llamadas.filter((l) => l.ruta === '/api/chat')).toHaveLength(2);
    } finally {
      propio.cerrar();
    }
  });

  it('apagado se nota al detectar y al preguntar', async () => {
    const { pedir, selector } = crear({ urlOllama: 'http://127.0.0.1:1' });
    expect((await pedir(C.OLLAMA)).datos.data.ollama.disponible).toBe(false);
    await expect(preguntar(selector)).rejects.toMatchObject({ motivo: 'sin-conexion' });
  });
});

describe('nube', () => {
  const conectar = async (clave: string) => {
    const app = crear();
    await app.pedir(C.ELEGIR_ORIGEN, { origen: 'nube' });
    await app.pedir(C.ELEGIR_PROVEEDOR, { proveedor: 'otro' });
    await app.pedir(C.GUARDAR_URL, { url: `${servicio.url}/v1/` });
    await app.pedir(C.GUARDAR_CLAVE, { proveedor: 'otro', clave });
    return app;
  };

  it('prueba la clave, lista los modelos que conversan y responde con citas', async () => {
    const { pedir, selector } = await conectar(CLAVE_BUENA);
    const { prueba } = (await pedir(C.PROBAR_NUBE, { proveedor: 'otro' })).datos.data;
    expect(prueba).toMatchObject({ bien: true, modelos: ['redactor-1', 'redactor-2'] });
    await expect(preguntar(selector)).rejects.toMatchObject({ motivo: 'sin-modelo' });

    await pedir(C.ELEGIR_MODELO_NUBE, { proveedor: 'otro', modelo: 'redactor-1' });
    const sucesos = await preguntar(selector);
    expect(sucesos.flatMap((s) => (s.tipo === 'cita' ? s.numero : []))).toEqual([3, 1]);
    expect(sucesos.at(-2)).toMatchObject({ consumo: { entrada: 50, salida: 7, usd: 0 } });
  });

  it('una clave mala se dice sin repetirla', async () => {
    const { pedir } = await conectar('clave-equivocada');
    const r = await pedir(C.PROBAR_NUBE, { proveedor: 'otro' });
    expect(r.datos.data.prueba).toMatchObject({ bien: false, motivo: 'sin-credencial' });
    expect(r.texto + lineas.join()).not.toContain('equivocada');
  });

  it('sin clave no llama a nadie', async () => {
    const { pedir } = crear();
    const r = await pedir(C.PROBAR_NUBE, { proveedor: 'openai' });
    expect(r.datos.data.prueba).toMatchObject({ bien: false, motivo: 'sin-credencial' });
    expect(servicio.llamadas).toEqual([]);
  });
});
