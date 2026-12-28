import { mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type DocumentNode, print } from 'graphql';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Asistente } from '../../src/ia/asistente.ts';
import type { Vuelta } from '../../src/ia/puerto.ts';
import { abrirBase } from '../../src/persistencia/base.ts';
import { guardarCatecismo, repositorioCatecismo } from '../../src/persistencia/catecismo.ts';
import { repositorioSecciones } from '../../src/persistencia/secciones.ts';
import { crearAplicacion } from '../../src/servidor/aplicacion.ts';
import { crearRegistro } from '../../src/servidor/registro.ts';
import {
  BUSCAR,
  FUENTE as CONSULTA_FUENTE,
  NUMERALES as CONSULTA_NUMERALES,
  PREGUNTAR,
  SECCIONES,
} from '../../src/web/consultas.ts';
import { buscadorSimple, FUENTE, NUMERALES, orientadorSimple } from '../ayudas.ts';

const PREGUNTA = '¿Dónde está el jardín?';
let lineas: string[];
let recibido: { pregunta: string; historial: Vuelta[]; seccion?: string } | null;

const asistente: Asistente = {
  async *preguntar(pregunta, historial, _senal, seccion) {
    recibido = { pregunta, historial, ...(seccion && { seccion }) };
    if (pregunta === 'falla') throw new Error('detalle interno');
    if (pregunta === 'fuentes') {
      yield {
        tipo: 'documentos',
        consultados: true,
        documentos: [
          {
            etiqueta: 'F1',
            titulo: 'Documento de prueba',
            institucion: 'Prueba',
            tipo: 'constitucion',
            referencia: 'n. 1',
            url: 'https://www.vatican.va/',
          },
        ],
      };
    }
    yield { tipo: 'texto', texto: 'Aquí' };
    if (NUMERALES[0]) yield { tipo: 'cita', numeral: NUMERALES[0] };
    yield { tipo: 'fin', motivo: 'completa', respaldada: true };
  },
};

function crear({
  modoLocal = true,
  produccion = true,
  ...mas
}: {
  modoLocal?: boolean;
  produccion?: boolean;
  carpetaWeb?: string;
  urlLocal?: string;
} = {}) {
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
      modelo: 'prueba',
      conCuaderno: true,
    }),
    asistente,
    modoLocal,
    registro: crearRegistro('detalle', (l) => lineas.push(l)),
    produccion,
    ...mas,
  });
}
let app: ReturnType<typeof crear>;
beforeEach(() => {
  lineas = [];
  recibido = null;
  app = crear();
});

const pedir = (
  consulta: DocumentNode | string,
  variables: Record<string, unknown> = {},
  { aplicacion = app, cabeceras = {}, url = 'http://127.0.0.1:4310/graphql' } = {},
) =>
  aplicacion.request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...cabeceras },
    body: JSON.stringify({
      query: typeof consulta === 'string' ? consulta : print(consulta),
      variables,
    }),
  });
// biome-ignore lint/suspicious/noExplicitAny: cada prueba comprueba la forma que espera.
const datos = async (r: Response | Promise<Response>): Promise<any> => (await r).json();

const sucesos = (texto: string) =>
  [...texto.matchAll(/^data: (\{.*\})$/gm)].map(([, json]) => JSON.parse(json ?? ''));

describe('consultas de la interfaz', () => {
  it('secciones, fuente, búsqueda y lectura encajan con el esquema', async () => {
    const [secciones, fuente, buscar, numerales] = await Promise.all([
      datos(pedir(SECCIONES)),
      datos(pedir(CONSULTA_FUENTE)),
      datos(pedir(BUSCAR, { consulta: 'jardín' })),
      datos(pedir(CONSULTA_NUMERALES, { desde: 1, hasta: 2 })),
    ]);
    expect(secciones.data.secciones).toHaveLength(7);
    expect(fuente.data.fuente.titulo).toBe(FUENTE.titulo);
    expect(buscar.data.buscar.length).toBeGreaterThan(0);
    expect(numerales.data.numerales).toEqual(
      NUMERALES.slice(0, 2).map((n) => ({
        ...n,
        fragmento: null,
        antiguo: null,
        pagina: 'https://www.vatican.va/archive/catechism_sp/index_sp.html',
      })),
    );
  });

  it('en modo público no sale ningún texto', async () => {
    const aplicacion = crear({ modoLocal: false });
    const r = await datos(pedir(CONSULTA_NUMERALES, { desde: 1, hasta: 5 }, { aplicacion }));
    expect(r.data.numerales.map((n: { texto: unknown }) => n.texto)).toEqual(Array(5).fill(null));
  });

  it.each([
    [{ desde: 0, hasta: 1 }],
    [{ desde: 5, hasta: 1 }],
    [{ desde: 1, hasta: 21 }],
    [{ desde: 2860, hasta: 2866 }],
  ])('rechaza el rango %j', async (rango) => {
    const r = await datos(pedir(CONSULTA_NUMERALES, rango));
    expect(r.errors[0].message).toContain('rango');
  });
});

describe('preguntar', () => {
  it('transmite la sección y entrega referencias oficiales en el flujo', async () => {
    const r = await pedir(
      PREGUNTAR,
      { pregunta: 'fuentes', historial: [], seccion: 'liturgia' },
      { cabeceras: { Accept: 'text/event-stream' } },
    );
    const eventos = sucesos(await r.text()).map((s) => s.data.preguntar);
    expect(eventos[0]).toMatchObject({
      tipo: 'documentos',
      consultados: true,
      documentos: [{ etiqueta: 'F1', referencia: 'n. 1', url: 'https://www.vatican.va/' }],
    });
    expect(recibido).toMatchObject({ seccion: 'liturgia' });
  });

  it('entrega los sucesos en orden', async () => {
    const r = await pedir(
      PREGUNTAR,
      { pregunta: ` ${PREGUNTA} `, historial: [{ pregunta: 'Antes', respuesta: 'Sí' }] },
      { cabeceras: { Accept: 'text/event-stream' } },
    );
    expect(r.headers.get('content-type')).toContain('text/event-stream');
    const lista = sucesos(await r.text()).map((s) => s.data.preguntar);
    expect(lista.map((s) => s.tipo)).toEqual(['texto', 'cita', 'fin']);
    expect(lista[1].numerales[0].numero).toBe(1);
    expect(recibido).toEqual({
      pregunta: PREGUNTA,
      historial: [{ pregunta: 'Antes', respuesta: 'Sí' }],
    });
  });

  it('recorta el historial a cuatro vueltas', async () => {
    const historial = Array.from({ length: 9 }, (_, i) => ({ pregunta: `p${i}`, respuesta: 'r' }));
    const r = await pedir(
      PREGUNTAR,
      { pregunta: PREGUNTA, historial },
      { cabeceras: { Accept: 'text/event-stream' } },
    );
    await r.text();
    expect(recibido?.historial.map((v) => v.pregunta)).toEqual(['p5', 'p6', 'p7', 'p8']);
  });

  it('rechaza textos vacíos o demasiado largos', async () => {
    for (const pregunta of ['   ', 'a'.repeat(501)]) {
      const r = await pedir(
        PREGUNTAR,
        { pregunta, historial: [] },
        { cabeceras: { Accept: 'text/event-stream' } },
      );
      expect(await r.text()).toContain('entre 1 y 500');
    }
    expect(recibido).toBeNull();
  });

  it('no registra lo que escribe la persona', async () => {
    const r = await pedir(
      PREGUNTAR,
      { pregunta: PREGUNTA, historial: [] },
      { cabeceras: { Accept: 'text/event-stream' } },
    );
    await r.text();
    await pedir(BUSCAR, { consulta: 'jardín' });
    expect(lineas.length).toBeGreaterThan(0);
    expect(lineas.join()).not.toMatch(/jardín/);
  });
});

describe('protección', () => {
  it.each(['cross-site', 'same-site'])('rechaza peticiones %s', async (sitio) => {
    const r = await pedir(SECCIONES, {}, { cabeceras: { 'Sec-Fetch-Site': sitio } });
    expect(r.status).toBe(403);
  });
  it('acepta las de la propia interfaz y no abre CORS', async () => {
    const r = await pedir(
      SECCIONES,
      {},
      { cabeceras: { 'Sec-Fetch-Site': 'same-origin', Origin: 'https://otra.test' } },
    );
    expect(r.status).toBe(200);
    expect(r.headers.get('access-control-allow-origin')).toBeNull();
  });
  it('en modo local rechaza un nombre de equipo ajeno', async () => {
    const url = 'http://otra.test:4310/graphql';
    expect((await pedir(SECCIONES, {}, { url })).status).toBe(403);
    expect(
      (await pedir(SECCIONES, {}, { url, aplicacion: crear({ modoLocal: false }) })).status,
    ).toBe(200);
  });
  it('limita el tamaño de la petición y de la consulta', async () => {
    expect((await pedir(BUSCAR, { consulta: 'a'.repeat(40_000) })).status).toBe(413);
    const campos = Array.from({ length: 201 }, (_, i) => `c${i}: secciones { slug }`).join(' ');
    const r = await datos(pedir(`{ ${campos} }`));
    expect(r.errors[0].message).toContain('demasiado extensa');
  });
  it('en producción oculta el esquema y los errores internos', async () => {
    const esquema = await datos(pedir('{ __schema { types { name } } }'));
    expect(esquema.errors).toBeDefined();
    const r = await pedir(
      PREGUNTAR,
      { pregunta: 'falla', historial: [] },
      { cabeceras: { Accept: 'text/event-stream' } },
    );
    expect(await r.text()).not.toContain('detalle interno');
  });
  it('sin cuentas, /auth/estado lo dice sin fallar', async () => {
    const respuesta = await crear({ modoLocal: true }).request('/auth/estado');
    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({ cuenta: null, metodos: null });
  });

  it('/salud informa de los numerales cargados', async () => {
    expect(await datos(app.request('/salud'))).toEqual({
      estado: 'bien',
      secciones: 7,
      numerales: NUMERALES.length,
    });
  });
});

describe('la interfaz construida', () => {
  let carpeta = '';
  const escribir = (archivo: string, fecha: number) => {
    const ruta = join(carpeta, 'index.html');
    writeFileSync(ruta, `<html><head><script src="/assets/${archivo}"></script></head></html>`);
    utimesSync(ruta, fecha, fecha);
  };
  const abrir = async (aplicacion: typeof app, url: string) => aplicacion.request(url);

  beforeEach(() => {
    carpeta = mkdtempSync(join(tmpdir(), 'scriptorio-web-'));
    escribir('vieja.js', 1000);
  });
  afterEach(() => rmSync(carpeta, { recursive: true, force: true }));

  it('al compilar de nuevo sirve la última, sin reiniciar', async () => {
    const aplicacion = crear({ carpetaWeb: carpeta });
    const url = 'http://127.0.0.1:4311/configuracion';
    expect(await (await abrir(aplicacion, url)).text()).toContain('vieja.js');
    escribir('nueva.js', 2000);
    expect(await (await abrir(aplicacion, url)).text()).toContain('nueva.js');
    // Durante la compilación el archivo no está: sigue la que había.
    rmSync(join(carpeta, 'index.html'));
    expect(await (await abrir(aplicacion, url)).text()).toContain('nueva.js');
  });

  it('abrir la pública por localhost lleva a la completa, y por su dominio no', async () => {
    const urlLocal = 'http://127.0.0.1:4311';
    const publica = crear({ modoLocal: false, carpetaWeb: carpeta, urlLocal });
    const porLocalhost = await abrir(publica, 'http://localhost:4310/biblioteca');
    expect(porLocalhost.status).toBe(302);
    expect(porLocalhost.headers.get('Location')).toBe(`${urlLocal}/biblioteca`);
    expect((await abrir(publica, 'https://ejemplo.org/biblioteca')).status).toBe(200);
    expect((await abrir(publica, 'http://127.0.0.1:4310/salud')).status).toBe(200);
    const sola = crear({ modoLocal: false, carpetaWeb: carpeta });
    expect((await abrir(sola, 'http://localhost:4310/')).status).toBe(200);
  });
});
