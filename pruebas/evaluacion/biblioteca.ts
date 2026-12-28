import { dirname, join, resolve } from 'node:path';
import { leerFragmentos } from '../../src/conocimiento/fuentes-locales.ts';
import { crearIndiceBiblioteca } from '../../src/conocimiento/indice-biblioteca.ts';
import { crearVectorizador } from '../../src/conocimiento/vectorizador.ts';
import { crearOllama } from '../../src/ia/ollama.ts';
import { repositorioAjustes } from '../../src/persistencia/ajustes.ts';
import { abrirBase } from '../../src/persistencia/base.ts';
import { almacenDeMateriales } from '../../src/persistencia/vectores.ts';
import { esAnfitrionLocal, leerConfiguracion } from '../../src/servidor/config.ts';

const CASOS = [
  [
    '¿Qué significan los signos y símbolos en la liturgia?',
    ['rito-signo-simbolo', 'sacrosanctum-concilium'],
  ],
  ['¿Cómo se relacionan la piedad popular y la liturgia?', ['piedad-popular']],
  ['¿Qué ocurrió en el Concilio de Nicea?', ['in-unitate-fidei']],
  ['¿Cómo rezar en comunión con los santos?', ['rezar-con-los-santos']],
  ['¿Qué enseñó santa Teresa del Niño Jesús sobre las misiones?', ['teresa-del-nino-jesus']],
  ['¿Cómo se relacionan la Biblia y la Tradición?', ['dei-verbum']],
  ['¿Cuál es la vocación universal a la santidad?', ['lumen-gentium']],
  ['¿Por qué se veneran las imágenes sagradas?', ['duodecimum-saeculum']],
  ['¿Cómo se puede rezar con los salmos?', ['oracion-de-los-salmos']],
] as const;

const config = leerConfiguracion(process.env);
if (!config.modoLocal || !esAnfitrionLocal(new URL(config.urlOllama).hostname)) {
  throw new Error('La evaluación requiere modo local y Ollama en este equipo.');
}
const ruta = resolve(config.rutaBase);
const fragmentos = leerFragmentos(join(dirname(ruta), 'fuentes', 'fragmentos.json'));
const base = abrirBase(ruta);
try {
  const almacen = almacenDeMateriales(base, 'biblioteca');
  const vectorizador = crearVectorizador(crearOllama(config.urlOllama), repositorioAjustes(base));
  const hibrido = crearIndiceBiblioteca(fragmentos, almacen, vectorizador);
  const lexical = crearIndiceBiblioteca(fragmentos, almacen, vectorizador, false);
  const estado = hibrido.estado();
  if (!estado.total || !estado.modelo || estado.hechos !== estado.total) {
    throw new Error('Prepara e indexa las fuentes antes de evaluar.');
  }
  let aciertos = 0;
  let aciertosLexical = 0;
  for (const [pregunta, esperados] of CASOS) {
    const esAcierto = (ids: string[]) =>
      ids.some((id) => (esperados as readonly string[]).includes(id));
    const palabras = await lexical.buscar(pregunta, 3);
    const inicio = performance.now();
    const resultados = await hibrido.buscar(pregunta, 3);
    const ms = Math.round(performance.now() - inicio);
    const ids = resultados.map((r) => r.documento.id);
    if (esAcierto(ids)) aciertos++;
    if (esAcierto(palabras.map((r) => r.documento.id))) aciertosLexical++;
    process.stdout.write(`${pregunta} · ${ids.join(', ')} · ${ms} ms\n`);
  }
  process.stdout.write(
    `Documento esperado entre los tres primeros: híbrido ${aciertos}/${CASOS.length}, palabras ${aciertosLexical}/${CASOS.length}.\n`,
  );
} finally {
  base.close();
}
