import { join, resolve } from 'node:path';
import { crearOllama } from '../ia/ollama.ts';
import { repositorioAjustes } from '../persistencia/ajustes.ts';
import { abrirBase } from '../persistencia/base.ts';
import { repositorioCatecismo } from '../persistencia/catecismo.ts';
import { almacenDeVectores } from '../persistencia/vectores.ts';
import { leerConfiguracion } from '../servidor/config.ts';
import { crearIndexador } from './indexador.ts';

/** Prepara la búsqueda por significado desde la terminal. Ctrl+C la pausa sin perder lo hecho. */
const config = leerConfiguracion(process.env);
const base = abrirBase(resolve(join(import.meta.dirname, '../..'), config.rutaBase));
const modelo = repositorioAjustes(base).leer().modeloEmbeddings;
const indexador = crearIndexador(
  repositorioCatecismo(base),
  almacenDeVectores(base),
  crearOllama(config.urlOllama),
);

const contar = () => {
  const { hechos, total } = indexador.estado(modelo);
  console.log(`${hechos} de ${total} numerales`);
};
const reloj = setInterval(contar, 30_000);
process.once('SIGINT', () => indexador.detener());
process.once('SIGTERM', () => indexador.detener());
try {
  await indexador.iniciar(modelo);
} finally {
  clearInterval(reloj);
  contar();
  base.close();
}
