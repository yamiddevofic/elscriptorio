import { resolve } from 'node:path';
import { crearBuscador } from '../../src/conocimiento/buscador.ts';
import { crearDiccionario } from '../../src/conocimiento/diccionario.ts';
import { crearVectorizador } from '../../src/conocimiento/vectorizador.ts';
import diccionarioDePartida from '../../src/contenido/diccionario.json' with { type: 'json' };
import type { Numeral } from '../../src/dominio/catecismo.ts';
import { completarPartida, type EntradaDePartida } from '../../src/dominio/diccionario.ts';
import { crearOllama } from '../../src/ia/ollama.ts';
import { repositorioAjustes } from '../../src/persistencia/ajustes.ts';
import { abrirBase } from '../../src/persistencia/base.ts';
import { repositorioCatecismo } from '../../src/persistencia/catecismo.ts';
import { repositorioTerminos } from '../../src/persistencia/diccionario.ts';
import { almacenDeVectores } from '../../src/persistencia/vectores.ts';
import { leerConfiguracion } from '../../src/servidor/config.ts';

/**
 * Mide si la búsqueda encuentra el pasaje correcto, sin contar con la IA (AGENTS.md §7).
 * Cada pregunta señala el tramo del Catecismo que la responde; basta un numeral suyo entre los
 * cinco primeros. Necesita la base real: `npm run ingerir` y después `npm run evaluar`.
 */
const CASOS: [pregunta: string, desde: number, hasta: number][] = [
  ['¿Por qué bautizamos a los niños?', 1250, 1252],
  ['¿Por qué bautizan a los bebés?', 1250, 1252],
  ['¿Quién puede bautizar?', 1256, 1256],
  ['¿Se salvan los niños que mueren sin bautismo?', 1257, 1261],
  ['¿Para qué sirve la confirmación?', 1302, 1305],
  ['¿Qué es la Eucaristía?', 1322, 1332],
  ['presencia real de Cristo en la Eucaristía', 1373, 1381],
  ['¿Quién puede comulgar?', 1384, 1390],
  ['¿Es obligatorio ir a misa el domingo?', 2180, 2183],
  ['¿Por qué debo confesarme con un sacerdote?', 1440, 1467],
  ['¿Cada cuánto hay que confesarse?', 1457, 1458],
  ['¿Qué es la penitencia que pone el confesor?', 1459, 1460],
  ['secreto de confesión', 1467, 1467],
  ['¿Qué es la unción de los enfermos?', 1499, 1532],
  ['¿Por qué los sacerdotes no se casan?', 1579, 1580],
  ['¿Por qué las mujeres no pueden ser sacerdotes?', 1577, 1578],
  ['¿Qué dice la Iglesia sobre el divorcio?', 2382, 2386],
  ['divorciados vueltos a casar', 1650, 1651],
  ['¿Qué es el pecado original?', 385, 421],
  ['diferencia entre pecado mortal y venial', 1854, 1864],
  ['pecados capitales', 1866, 1866],
  ['¿Qué es el purgatorio?', 1030, 1032],
  ['¿Existe el infierno?', 1033, 1037],
  ['¿Cómo es el cielo?', 1023, 1029],
  ['¿Qué pasa después de la muerte?', 1005, 1022],
  ['¿Qué es la Trinidad?', 232, 267],
  ['¿Quién es el Espíritu Santo?', 683, 747],
  ['dones del Espíritu Santo', 1830, 1831],
  ['¿Existen los ángeles?', 328, 336],
  ['¿Quién es el demonio?', 391, 395],
  ['¿Por qué Dios permite el mal?', 309, 314],
  ['Inmaculada Concepción', 490, 493],
  ['asunción de María', 966, 966],
  ['virginidad de María', 496, 507],
  ['¿Por qué rezamos a los santos?', 956, 957],
  ['¿Es idolatría venerar imágenes?', 2129, 2132],
  ['¿Qué es la fe?', 142, 184],
  ['¿Qué es la gracia?', 1996, 2005],
  ['virtudes cardinales', 1805, 1809],
  ['¿Qué es la conciencia moral?', 1776, 1802],
  ['¿Qué dice sobre el aborto?', 2270, 2275],
  ['eutanasia', 2276, 2279],
  ['¿Qué enseña sobre el suicidio?', 2280, 2283],
  ['pena de muerte', 2265, 2267],
  ['¿Qué piensa la Iglesia de la homosexualidad?', 2357, 2359],
  ['¿Es pecado mentir?', 2482, 2487],
  ['horóscopos y adivinación', 2115, 2117],
  ['¿Cómo se debe orar?', 2559, 2622],
  ['¿Qué significa el Padrenuestro?', 2759, 2865],
  ['infalibilidad del Papa', 888, 892],
  // Piden una definición: las palabras solas llevan a donde más se repiten, no a donde se definen.
  ['¿Qué es la oración?', 2558, 2565],
  ['¿Qué es el pecado?', 1849, 1851],
  ['¿Qué es un sacramento?', 1113, 1131],
  ['¿Qué es la caridad?', 1822, 1829],
  ['¿Qué es la esperanza?', 1817, 1821],
  ['¿Qué es el matrimonio?', 1601, 1617],
  ['¿Qué es la liturgia?', 1066, 1075],
  ['¿Qué es la Iglesia?', 748, 810],
  ['¿Qué es una virtud?', 1803, 1804],
  ['¿Qué es la castidad?', 2337, 2350],
  ['¿Qué son las bienaventuranzas?', 1716, 1729],
  ['¿Quién es el Hijo del Hombre?', 430, 664],
  ['¿Está mal leer el tarot?', 2115, 2117],
];

/** Los que lee un modelo de este equipo. Uno de nube lee ocho. */
const PRIMEROS = 5;
const META = 0.85;

const config = leerConfiguracion(process.env);
const raiz = resolve(import.meta.dirname, '../..');
const base = abrirBase(resolve(raiz, config.rutaBase));
const catecismo = repositorioCatecismo(base);
const ollama = crearOllama(config.urlOllama);
const vectores = almacenDeVectores(base);
const ajustes = repositorioAjustes(base);
const modelo = ajustes.leer().modeloEmbeddings;
const completo = vectores.contar(modelo) === catecismo.total();
const vectorizador = crearVectorizador(ollama, {
  ...ajustes,
  leer: () => ({ ...ajustes.leer(), busquedaPorSignificado: true }),
});
const diccionario = crearDiccionario(
  completarPartida(diccionarioDePartida as EntradaDePartida[]),
  repositorioTerminos(base),
  catecismo.numeral,
);
const sinDiccionario = crearBuscador(catecismo, vectores, vectorizador);
const buscador = crearBuscador(catecismo, vectores, vectorizador, diccionario.nombrados);

async function medir(nombre: string, buscar: (pregunta: string) => Promise<Numeral[]>) {
  let aciertos = 0;
  let inverso = 0;
  for (const [pregunta, desde, hasta] of CASOS) {
    const hallados = (await buscar(pregunta)).map((n) => n.numero);
    const puesto = hallados.findIndex((n) => n >= desde && n <= hasta);
    if (puesto >= 0) {
      aciertos += 1;
      inverso += 1 / (puesto + 1);
    } else console.log(`✗ ${pregunta}  esperado ${desde}-${hasta}, hallado ${hallados.join(' ')}`);
  }
  const tasa = aciertos / CASOS.length;
  console.log(
    `${nombre}: ${aciertos} de ${CASOS.length} (${Math.round(tasa * 100)} %) con el pasaje entre los ` +
      `${PRIMEROS} primeros; puesto medio recíproco ${(inverso / CASOS.length).toFixed(2)}. ` +
      `Meta: ${META * 100} %.\n`,
  );
  return tasa;
}

const tasas = [await medir('Palabras', async (p) => catecismo.buscar(p, PRIMEROS))];
if (completo) {
  tasas.push(await medir('Con significado', (p) => sinDiccionario.buscar(p, PRIMEROS)));
  tasas.push(await medir('Con significado y diccionario', (p) => buscador.buscar(p, PRIMEROS)));
} else console.log('Sin índice completo no se mide el significado: npm run indexar');
base.close();
if ((tasas.at(-1) ?? 0) < META) process.exitCode = 1;
