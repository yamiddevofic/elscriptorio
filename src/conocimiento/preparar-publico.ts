import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { AJUSTES_INICIALES } from '../dominio/ajustes.ts';
import { TOTAL_NUMERALES } from '../dominio/catecismo.ts';
import { abrirBase } from '../persistencia/base.ts';
import { repositorioCatecismo } from '../persistencia/catecismo.ts';
import { guardarReferencias } from '../persistencia/referencias.ts';
import { almacenDeVectores } from '../persistencia/vectores.ts';
import { leerConfiguracion } from '../servidor/config.ts';

/** Prepara la base de la instalación pública a partir de la local, sin copiar el texto (ADR-012). */
const RAIZ = join(import.meta.dirname, '../..');
const [, , ruta] = process.argv;
if (!ruta) throw new Error('Indica la base pública: npm run preparar:publico -- RUTA');
const origen = resolve(RAIZ, leerConfiguracion(process.env).rutaBase);
const destino = resolve(ruta);
if (!existsSync(origen)) throw new Error(`No existe la base local ${origen}.`);
if (origen === destino) throw new Error('La base pública tiene que ser otra.');

const local = abrirBase(origen);
const publica = abrirBase(destino);
try {
  const catecismo = repositorioCatecismo(local);
  const fuente = catecismo.fuente();
  if (!fuente || catecismo.total() !== TOTAL_NUMERALES)
    throw new Error('La base local no tiene el Catecismo completo. Ejecuta: npm run ingerir');
  guardarReferencias(publica, fuente, catecismo.rango(1, TOTAL_NUMERALES));

  // La instalación pública busca con el modelo inicial: no tiene Configuración.
  const modelo = AJUSTES_INICIALES.modeloEmbeddings;
  const deLocal = almacenDeVectores(local);
  const dePublica = almacenDeVectores(publica);
  const huellas = deLocal.huellas(modelo);
  publica.exec('BEGIN IMMEDIATE');
  for (const { numero, valores } of deLocal.todos(modelo))
    dePublica.guardar(modelo, numero, huellas.get(numero) ?? '', valores);
  publica.exec('COMMIT');

  console.log(`Listo: ${TOTAL_NUMERALES} numerales localizables, sin su texto.`);
  console.log(
    huellas.size >= TOTAL_NUMERALES
      ? 'También se copió la búsqueda por significado.'
      : 'Falta la búsqueda por significado: ejecuta npm run indexar y repite este paso.',
  );
} finally {
  publica.close();
  local.close();
}
