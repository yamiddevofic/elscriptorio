import { resolve } from 'node:path';
import { crearBuscador } from '../../src/conocimiento/buscador.ts';
import { crearDiccionario } from '../../src/conocimiento/diccionario.ts';
import { crearOrientador, SEGURA } from '../../src/conocimiento/orientador.ts';
import { crearVectorizador } from '../../src/conocimiento/vectorizador.ts';
import diccionarioDePartida from '../../src/contenido/diccionario.json' with { type: 'json' };
import { completarPartida, type EntradaDePartida } from '../../src/dominio/diccionario.ts';
import { crearOllama } from '../../src/ia/ollama.ts';
import { repositorioAjustes } from '../../src/persistencia/ajustes.ts';
import { abrirBase } from '../../src/persistencia/base.ts';
import { repositorioCatecismo } from '../../src/persistencia/catecismo.ts';
import { almacenDeVectores } from '../../src/persistencia/vectores.ts';
import { leerConfiguracion } from '../../src/servidor/config.ts';
import { AJENAS, APARTADAS, CASOS, type Caso, PARA_ANTONIO } from './casos.ts';

/**
 * Mide cuándo acierta la barra al enseñar un numeral como respuesta. Lo que importa es la precisión:
 * mostrar uno que no responde es peor que mandar la pregunta a Antonio, que además lo cita.
 */
const META = 0.95;

const config = leerConfiguracion(process.env);
const base = abrirBase(resolve(import.meta.dirname, '../..', config.rutaBase));
const catecismo = repositorioCatecismo(base);
const ajustes = repositorioAjustes(base);
const vectorizador = crearVectorizador(crearOllama(config.urlOllama), {
  ...ajustes,
  leer: () => ({ ...ajustes.leer(), busquedaPorSignificado: true }),
});
// Con el diccionario de la aplicación, sin lo que cada persona le haya añadido.
const diccionario = crearDiccionario(
  completarPartida(diccionarioDePartida as EntradaDePartida[]),
  { listar: () => [], guardar: () => '', borrar: () => {} },
  catecismo.numeral,
);
const buscador = crearBuscador(
  catecismo,
  almacenDeVectores(base),
  vectorizador,
  diccionario.nombrados,
);
const orientador = crearOrientador({ catecismo, buscador, diccionario });

let mal = false;
async function medir(nombre: string, casos: Caso[]) {
  let mostradas = 0;
  let aciertos = 0;
  for (const [pregunta, ...tramos] of casos) {
    const { destino, numeral, certeza } = await orientador.orientar(pregunta, true);
    if (destino !== 'texto' || !numeral) continue;
    mostradas += 1;
    const bien = tramos.some(([a, b]) => numeral.numero >= a && numeral.numero <= b);
    if (bien) aciertos += 1;
    else console.log(`✗ ${pregunta}  mostró ${numeral.numero} con ${certeza.toFixed(2)}`);
  }
  const precision = mostradas ? aciertos / mostradas : 1;
  if (precision < META) mal = true;
  console.log(
    `${nombre}: responde directamente ${mostradas} de ${casos.length} y acierta ${aciertos} ` +
      `(${Math.round(precision * 100)} %). Meta: ${META * 100} %.`,
  );
}

console.log(`Certeza mínima para mostrar un numeral como respuesta: ${SEGURA}\n`);
await medir('Preguntas de ajuste', CASOS);
await medir('Preguntas apartadas', APARTADAS);
await medir(
  'Preguntas para Antonio',
  PARA_ANTONIO.map((p): Caso => [p]),
);

/** No hablar de lo que el libro no trata, sin callar lo que sí trata. */
let calladas = 0;
for (const [pregunta] of [...CASOS, ...APARTADAS])
  if (!(await orientador.loTrata(pregunta))) {
    calladas += 1;
    console.log(`✗ ${pregunta}  se abstuvo, y el Catecismo lo trata`);
  }
const abstenciones: string[] = [];
for (const pregunta of AJENAS)
  if (!(await orientador.loTrata(pregunta))) abstenciones.push(pregunta);
console.log(
  `Abstención: calla ${abstenciones.length} de ${AJENAS.length} temas ajenos y ${calladas} de ` +
    `${CASOS.length + APARTADAS.length} que sí trata.`,
);
if (calladas > 0) mal = true;
base.close();
if (mal) process.exitCode = 1;
