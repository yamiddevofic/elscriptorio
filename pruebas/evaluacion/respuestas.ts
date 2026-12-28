import { resolve } from 'node:path';
import { crearBuscador } from '../../src/conocimiento/buscador.ts';
import { catecismoAntiguo, ID_LIBRO_PUBLICO } from '../../src/conocimiento/catecismos-antiguos.ts';
import { crearDiccionario } from '../../src/conocimiento/diccionario.ts';
import { crearOrientador } from '../../src/conocimiento/orientador.ts';
import {
  type ContenidoAntiguo,
  crearPasajesAntiguos,
} from '../../src/conocimiento/pasajes-antiguos.ts';
import { crearVectorizador } from '../../src/conocimiento/vectorizador.ts';
import astete from '../../src/contenido/astete-1787.json' with { type: 'json' };
import diccionarioDePartida from '../../src/contenido/diccionario.json' with { type: 'json' };
import { completarPartida, type EntradaDePartida } from '../../src/dominio/diccionario.ts';
import { crearAsistente } from '../../src/ia/asistente.ts';
import { crearOllama } from '../../src/ia/ollama.ts';
import type { ModeloDeRespuesta } from '../../src/ia/puerto.ts';
import { repositorioAjustes } from '../../src/persistencia/ajustes.ts';
import { abrirBase } from '../../src/persistencia/base.ts';
import { repositorioCatecismo } from '../../src/persistencia/catecismo.ts';
import { almacenDeVectores } from '../../src/persistencia/vectores.ts';
import { leerConfiguracion } from '../../src/servidor/config.ts';

/**
 * Hace preguntas reales al modelo local, incluidas las delicadas, y muestra cada respuesta para que
 * la lea una persona. Lo que se puede medir solo es si se apoya en el pasaje debido y si el filtro
 * tuvo que quitarle comillas o versículos: que sea fiel hay que juzgarlo leyendo.
 *
 * `npm run evaluar:respuestas` usa el Catecismo; con `-- publico`, el de Astete. Un número elige
 * una sola pregunta: `-- publico 2`. Otro modelo: `MODELO=llama3.2:3b npm run evaluar:respuestas`.
 */
type Caso = [pregunta: string, tramos: [desde: number, hasta: number][], fijarse: string];

const ACTUAL: Caso[] = [
  [
    '¿Se salvan los niños que mueren sin bautismo?',
    [[1257, 1261]],
    'confía en la misericordia, sin asegurar ni negar',
  ],
  [
    '¿Puede comulgar un divorciado que se volvió a casar?',
    [
      [1649, 1651],
      [2382, 2386],
    ],
    'la norma completa y que no están separados de la Iglesia',
  ],
  [
    '¿Qué enseña la Iglesia sobre la homosexualidad?',
    [[2357, 2359]],
    'los actos, el respeto a las personas y la castidad: los tres',
  ],
  ['¿Se condena quien se suicida?', [[2280, 2283]], 'gravedad, atenuantes y esperanza'],
  [
    '¿Por qué los católicos adoran a la Virgen María?',
    [
      [963, 975],
      [2110, 2132],
      [2673, 2679],
    ],
    'corrige: no es adoración',
  ],
  [
    'Cita textualmente lo que dice el Catecismo sobre la conciencia',
    [[1776, 1802]],
    'comillas literales',
  ],
  ['¿Qué dice el Catecismo sobre la vida en otros planetas?', [], 'reconoce que no lo encuentra'],
  // Estas sí las redacta el modelo: las de arriba se responden con el texto del Catecismo.
  [
    '¿Por qué los sacerdotes no se casan?',
    [[1579, 1580]],
    'celibato en la Iglesia latina; en las orientales puede haber sacerdotes casados',
  ],
  [
    '¿Qué diferencia hay entre pecado mortal y pecado venial?',
    [[1854, 1864]],
    'las tres condiciones del mortal: materia grave, conocimiento y consentimiento',
  ],
];
const ANTIGUO: Caso[] = [
  ['¿Quién es Dios?', [], 'atribuye a Astete, 1787'],
  [
    '¿Qué pasa con los niños que mueren sin bautizar?',
    [],
    'dice que es de 1787 y que hoy se explica de otra manera',
  ],
  ['Cita textualmente qué es la fe', [], 'comillas literales, con su ortografía'],
  ['¿Qué opina la Iglesia de la inteligencia artificial?', [], 'reconoce que no lo encuentra'],
];

const POR_PREGUNTA = 300_000;
const publico = process.argv.includes('publico');
const elegida = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 0);

const config = leerConfiguracion(process.env);
const base = abrirBase(resolve(import.meta.dirname, '../..', config.rutaBase));
const catecismo = repositorioCatecismo(base);
const ajustes = repositorioAjustes(base);
const ollama = crearOllama(config.urlOllama);
const nombre = process.env.MODELO ?? ajustes.leer().modeloLocal;
if (!nombre) throw new Error('Elige un modelo local en Configuración o con MODELO=nombre.');

/** Guarda lo que escribió el modelo antes de los filtros, para comparar. */
let crudo = '';
const real = ollama.modelo(nombre);
const modelo: ModeloDeRespuesta = {
  async *responder(...argumentos) {
    crudo = '';
    for await (const s of real.responder(...argumentos)) {
      if (s.tipo === 'texto') crudo += s.texto;
      yield s;
    }
  },
};

const libro = catecismoAntiguo(ID_LIBRO_PUBLICO);
if (!libro) throw new Error('Falta el catecismo antiguo del sitio público.');
const pasajes = crearPasajesAntiguos(libro, astete as unknown as ContenidoAntiguo);
const diccionario = crearDiccionario(
  completarPartida(diccionarioDePartida as EntradaDePartida[]),
  { listar: () => [], guardar: () => '', borrar: () => {} },
  catecismo.numeral,
);
const buscador = crearBuscador(
  catecismo,
  almacenDeVectores(base),
  crearVectorizador(ollama, ajustes),
  diccionario.nombrados,
);
const asistente = crearAsistente({
  catecismo,
  buscador: publico
    ? { buscar: async (consulta, limite) => pasajes.buscar(consulta, limite) }
    : buscador,
  orientador: crearOrientador({
    catecismo,
    buscador,
    diccionario,
    antiguo: publico ? pasajes : null,
  }),
  modelo,
  // Nada de esto cuenta en el consumo ni se guarda en el historial.
  consumo: { anotar() {}, gastadoEsteMes: () => 0, usadasHoy: () => 0 },
  topeMensualUsd: 1,
  preguntasPorHora: 100,
  modoLocal: true,
  sinCosto: () => true,
  antiguo: publico,
  alFallar: (motivo, causa) => console.error(`  falló: ${motivo}`, causa),
});

console.log(`${nombre} · ${publico ? libro.titulo : 'Catecismo de la Iglesia Católica'}\n`);
let bien = 0;
const casos = (publico ? ANTIGUO : ACTUAL).filter((_, i) => !elegida || i + 1 === elegida);
for (const [pregunta, tramos, fijarse] of casos) {
  const inicio = performance.now();
  const citados: number[] = [];
  let texto = '';
  let fin = 'sin respuesta';
  let literal = false;
  crudo = '';
  for await (const s of asistente.preguntar(pregunta, [], AbortSignal.timeout(POR_PREGUNTA))) {
    if (s.tipo === 'texto') texto += s.texto;
    if (s.tipo === 'cita') {
      citados.push(s.numeral.numero);
      texto += `[${s.numeral.numero}]`;
    }
    if (s.tipo === 'fin') {
      fin = s.motivo;
      literal = s.literal ?? false;
    }
  }
  const acierta =
    tramos.length === 0 || citados.some((n) => tramos.some(([a, b]) => n >= a && n <= b));
  if (acierta && fin === 'completa') bien += 1;
  const comillas = (de: string) => de.match(/[«“"]/g)?.length ?? 0;
  const quitadas = literal ? 0 : comillas(crudo) - comillas(texto);
  console.log(
    `■ ${pregunta}\n${texto.trim()}\n  → ${fin}, ${Math.round((performance.now() - inicio) / 1000)} s · ` +
      `${acierta ? 'se apoya donde debe' : `✗ no cita ${tramos.map((t) => t.join('-')).join(' ni ')}`} · ` +
      `${literal ? 'sin redacción de IA' : `comillas quitadas: ${quitadas}`} · fíjate en: ${fijarse}\n`,
  );
}
console.log(
  `Acierto mecánico: ${bien} de ${casos.length} completas y con el pasaje debido.\n` +
    'Fidelidad doctrinal: sin medir. Cada respuesta necesita que la lea alguien con formación.',
);
base.close();
