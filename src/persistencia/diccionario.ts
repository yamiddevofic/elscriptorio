import { claveDeTermino, type RepositorioTerminos, type Tema } from '../dominio/diccionario.ts';
import type { Base } from './base.ts';

interface Fila {
  termino: string;
  formas: string;
  tema: Tema;
  numerales: string;
  definicion: string;
}

/** Solo lo que la persona añadió, corrigió o aprobó: el resto viene con la aplicación. */
export function repositorioTerminos(
  base: Base,
  cuentaId: number | null = null,
): RepositorioTerminos {
  const listar = base.prepare(
    'SELECT termino, formas, tema, numerales, definicion FROM termino WHERE cuenta_id IS ?',
  );
  const guardar = base.prepare(`
    INSERT INTO termino
      (clave, termino, formas, tema, numerales, definicion, creado, actualizado, cuenta_id)
    VALUES (:clave, :termino, :formas, :tema, :numerales, :definicion, :fecha, :fecha, :cuentaId)
    ON CONFLICT (ifnull(cuenta_id, 0), clave) DO UPDATE SET termino = excluded.termino,
      formas = excluded.formas, tema = excluded.tema, numerales = excluded.numerales,
      definicion = excluded.definicion, actualizado = excluded.actualizado`);
  const borrar = base.prepare('DELETE FROM termino WHERE clave = ? AND cuenta_id IS ?');
  return {
    listar: () =>
      (listar.all(cuentaId) as unknown as Fila[]).map((fila) => ({
        ...fila,
        formas: JSON.parse(fila.formas) as string[],
        numerales: JSON.parse(fila.numerales) as number[],
      })),
    guardar({ termino, formas, tema, numerales, definicion }) {
      const clave = claveDeTermino(termino);
      guardar.run({
        clave,
        termino,
        formas: JSON.stringify(formas),
        tema,
        numerales: JSON.stringify(numerales),
        definicion,
        fecha: new Date().toISOString(),
        cuentaId,
      });
      return clave;
    },
    borrar: (clave) => void borrar.run(clave, cuentaId),
  };
}
