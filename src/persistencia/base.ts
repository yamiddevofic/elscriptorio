import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const CARPETA_MIGRACIONES = join(import.meta.dirname, 'migraciones');

export type Base = DatabaseSync;

/** Abre la base, crea su carpeta si falta y la lleva a la última versión. */
export function abrirBase(ruta: string): Base {
  if (ruta !== ':memory:') mkdirSync(dirname(ruta), { recursive: true });
  const base = new DatabaseSync(ruta);
  try {
    base.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');
    migrar(base);
    return base;
  } catch (error) {
    base.close();
    throw error;
  }
}

/** Aplica en orden las migraciones pendientes, cada una en su transacción. Devuelve las aplicadas. */
export function migrar(base: Base, carpeta = CARPETA_MIGRACIONES): string[] {
  const archivos = readdirSync(carpeta)
    .filter((nombre) => /^\d{3}_[a-z0-9_]+\.sql$/.test(nombre))
    .sort();
  const { user_version: version } = base.prepare('PRAGMA user_version').get() as {
    user_version: number;
  };

  archivos.forEach((nombre, i) => {
    if (Number(nombre.slice(0, 3)) !== i + 1) {
      throw new Error(`Numeración de migraciones rota en ${nombre}: se esperaba ${i + 1}.`);
    }
  });
  if (version > archivos.length) {
    throw new Error(
      `La base está en la versión ${version} y esta aplicación solo conoce ${archivos.length}. Actualiza la aplicación.`,
    );
  }

  const pendientes = archivos.slice(version);
  for (const nombre of pendientes) {
    base.exec('BEGIN IMMEDIATE');
    try {
      base.exec(readFileSync(join(carpeta, nombre), 'utf8'));
      base.exec(`PRAGMA user_version = ${Number(nombre.slice(0, 3))}`);
      base.exec('COMMIT');
    } catch (causa) {
      base.exec('ROLLBACK');
      throw new Error(`Falló la migración ${nombre}. No se aplicó ningún cambio suyo.`, {
        cause: causa,
      });
    }
  }
  return pendientes;
}
