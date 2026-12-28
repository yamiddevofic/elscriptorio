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
import { APARTADAS, CASOS, type Caso } from './casos.ts';

/**
 * Mide si la búsqueda encuentra el pasaje correcto, sin contar con la IA (AGENTS.md §7).
 * Cada pregunta señala el tramo del Catecismo que la responde; basta un numeral suyo entre los
 * cinco primeros. Necesita la base real: `npm run ingerir` y después `npm run evaluar`.
 */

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

async function medir(
  nombre: string,
  casos: Caso[],
  buscar: (pregunta: string) => Promise<Numeral[]>,
) {
  let aciertos = 0;
  let inverso = 0;
  for (const [pregunta, ...tramos] of casos) {
    const hallados = (await buscar(pregunta)).map((n) => n.numero);
    const puesto = hallados.findIndex((n) => tramos.some(([a, b]) => n >= a && n <= b));
    if (puesto >= 0) {
      aciertos += 1;
      inverso += 1 / (puesto + 1);
    } else {
      const esperado = tramos.map((t) => t.join('-')).join(' o ');
      console.log(`✗ ${pregunta}  esperado ${esperado}, hallado ${hallados.join(' ')}`);
    }
  }
  const tasa = aciertos / casos.length;
  console.log(
    `${nombre}: ${aciertos} de ${casos.length} (${Math.round(tasa * 100)} %) con el pasaje entre los ` +
      `${PRIMEROS} primeros; puesto medio recíproco ${(inverso / casos.length).toFixed(2)}. ` +
      `Meta: ${META * 100} %.\n`,
  );
  return tasa;
}

const tasas = [await medir('Palabras', CASOS, async (p) => catecismo.buscar(p, PRIMEROS))];
if (completo) {
  const entera = (p: string) => buscador.buscar(p, PRIMEROS);
  tasas.push(await medir('Con significado', CASOS, (p) => sinDiccionario.buscar(p, PRIMEROS)));
  tasas.push(await medir('Con significado y diccionario', CASOS, entera));
  tasas.push(await medir('Lo mismo, con preguntas apartadas', APARTADAS, entera));
} else console.log('Sin índice completo no se mide el significado: npm run indexar');
base.close();
if (completo ? tasas.slice(-2).some((t) => t < META) : (tasas[0] ?? 0) < META) process.exitCode = 1;
