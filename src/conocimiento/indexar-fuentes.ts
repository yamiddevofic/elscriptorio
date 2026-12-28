import { dirname, join, resolve } from 'node:path';
import { crearOllama } from '../ia/ollama.ts';
import { repositorioAjustes } from '../persistencia/ajustes.ts';
import { abrirBase } from '../persistencia/base.ts';
import { almacenDeMateriales } from '../persistencia/vectores.ts';
import { esAnfitrionLocal, leerConfiguracion } from '../servidor/config.ts';
import { leerFragmentos } from './fuentes-locales.ts';
import { crearIndiceBiblioteca } from './indice-biblioteca.ts';
import { crearVectorizador } from './vectorizador.ts';

const config = leerConfiguracion(process.env);
if (!config.modoLocal || !esAnfitrionLocal(new URL(config.urlOllama).hostname)) {
  throw new Error('La indexación de estas fuentes requiere modo local y Ollama en este equipo.');
}
const ruta = resolve(config.rutaBase);
const fragmentos = leerFragmentos(join(dirname(ruta), 'fuentes', 'fragmentos.json'));
if (!fragmentos.length) throw new Error('Ejecuta primero npm run preparar:fuentes.');
const base = abrirBase(ruta);
try {
  const vectorizador = crearVectorizador(crearOllama(config.urlOllama), repositorioAjustes(base));
  const indice = crearIndiceBiblioteca(
    fragmentos,
    almacenDeMateriales(base, 'biblioteca'),
    vectorizador,
  );
  if (!indice.estado().modelo)
    throw new Error('Activa la búsqueda por significado en Configuración.');
  const informar = () => {
    const { hechos, total } = indice.estado();
    process.stdout.write(`Biblioteca: ${hechos}/${total} fragmentos indexados.\n`);
  };
  informar();
  const reloj = setInterval(informar, 15_000);
  try {
    await indice.actualizar();
  } finally {
    clearInterval(reloj);
  }
  informar();
  const { hechos, total } = indice.estado();
  if (hechos !== total) {
    process.exitCode = 1;
    process.stderr.write('Índice incompleto. Comprueba Ollama y vuelve a ejecutar el comando.\n');
  }
} finally {
  base.close();
}
