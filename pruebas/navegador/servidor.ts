import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { catecismoAntiguo } from '../../src/conocimiento/catecismos-antiguos.ts';
import {
  type ContenidoAntiguo,
  crearPasajesAntiguos,
} from '../../src/conocimiento/pasajes-antiguos.ts';
import astete from '../../src/contenido/astete-1787.json' with { type: 'json' };
import { repositorioAjustes } from '../../src/persistencia/ajustes.ts';
import { abrirBase } from '../../src/persistencia/base.ts';
import { guardarCatecismo } from '../../src/persistencia/catecismo.ts';
import { guardarReferencias } from '../../src/persistencia/referencias.ts';
import { FUENTE, NUMERALES, numeral } from '../ayudas.ts';
import { abrirProveedor, cierre, type Guion, herramienta, inicio, texto } from '../proveedor.ts';
import { abrirServicio, comoNube, comoOllama } from '../servicio.ts';

/** La aplicación construida, con una base temporal de textos inventados y una IA simulada. */
const carpeta = mkdtempSync(join(tmpdir(), 'scriptorio-navegador-'));
process.on('exit', () => rmSync(carpeta, { recursive: true, force: true }));

const rutaBase = join(carpeta, 'prueba.db');
const base = abrirBase(rutaBase);
const relleno = Array.from({ length: 12 }, (_, i) =>
  numeral(i + 6, `El molino número ${i + 1} mueve su rueda. ${'Gira sin parar. '.repeat(45)}`),
);
const numerales = [...NUMERALES, ...relleno].map((n) => ({ ...n, pagina: 'prueba_sp.html' }));
const publico = Boolean(process.env.PUBLICO);
if (publico) {
  guardarReferencias(base, FUENTE, numerales);
  // Responder en público no necesita vatican.va: si alguien lo pide, la prueba debe fallar.
  const original = globalThis.fetch;
  globalThis.fetch = async (destino, opciones) => {
    if (`${destino instanceof Request ? destino.url : destino}`.includes('vatican.va'))
      throw new Error('El sitio público no debe leer vatican.va.');
    return original(destino, opciones);
  };
} else guardarCatecismo(base, FUENTE, numerales);
// Las pruebas del estudio usan Claude simulado; las de Configuración parten de lo inicial.
if (!process.env.CONFIGURACION) repositorioAjustes(base).cambiar({ origen: 'nube' });
base.close();

const libro = catecismoAntiguo('astete');
const [bautismo] = libro
  ? crearPasajesAntiguos(libro, astete as unknown as ContenidoAntiguo).buscar('bautismo', 1)
  : [];
const RESPUESTA_LOCAL = publico
  ? `Redacta el equipo: según Astete, es un labatorio [${bautismo?.numero}].`
  : 'Redacta el equipo: en el jardín se canta [3].';
const servicio = await abrirServicio(
  (l) =>
    l.ruta.startsWith('/v1/')
      ? comoNube(l, 'Redacta la nube: hay una fuente [1].')
      : comoOllama(l, RESPUESTA_LOCAL),
  Number(process.env.PUERTO_SERVICIO ?? 0),
);

const { url } = await abrirProveedor(({ cuerpo }): Guion => {
  const ultimo = cuerpo.messages.at(-1).content;
  const pregunta = typeof ultimo === 'string' ? ultimo : (ultimo[0]?.text ?? '');
  if (pregunta.includes('saturada')) return { estado: 529, tipoError: 'overloaded_error' };
  if (pregunta.includes('lenta')) {
    return { sucesos: [inicio, ...texto(0, 'Empiezo a escribir')], colgar: true };
  }
  if (publico) {
    return JSON.stringify(ultimo).includes('tool_result')
      ? {
          sucesos: [
            inicio,
            ...texto(0, 'Redacta mi propia IA.', `catecismo:${bautismo?.numero}`),
            ...cierre('end_turn'),
          ],
        }
      : {
          sucesos: [
            inicio,
            ...herramienta(0, 'buscar_catecismo', { palabras: 'bautismo' }),
            ...cierre('tool_use'),
          ],
        };
  }
  if (JSON.stringify(ultimo).includes('tool_result')) {
    return {
      pausa: 15,
      sucesos: [
        inicio,
        ...texto(0, 'En el jardín se canta.', 'catecismo:3'),
        ...texto(1, '\n\nY también hay una fuente.', 'catecismo:1', 'catecismo:999'),
        ...cierre('end_turn'),
      ],
    };
  }
  return {
    pausa: 15,
    sucesos: [
      inicio,
      ...herramienta(0, 'buscar_catecismo', { palabras: 'jardín' }),
      ...cierre('tool_use'),
    ],
  };
});

Object.assign(process.env, {
  NODE_ENV: 'production',
  MODO: 'local',
  ANFITRION: '127.0.0.1',
  RUTA_BASE: rutaBase,
  PREGUNTAS_POR_HORA: '1000',
  OLLAMA_URL: servicio.url,
  ANTHROPIC_BASE_URL: url,
  ANTHROPIC_API_KEY: 'clave-de-prueba',
});
if (publico)
  Object.assign(process.env, {
    MODO: 'publico',
    IA_PUBLICA: 'si',
    MODELO_RESPALDO: 'ligero:3b',
    PREGUNTAS_POR_VISITANTE: '1000',
  });
delete process.env.ANTHROPIC_AUTH_TOKEN;
await import('../../src/servidor/index.ts');
