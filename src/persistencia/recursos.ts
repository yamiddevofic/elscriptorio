import type { Recurso, RepositorioRecursos } from '../dominio/recurso.ts';
import type { Base } from './base.ts';

const COLUMNAS =
  'id, tipo, titulo, autor, enlace, texto, investigacion_id AS investigacionId, creado, actualizado';

export function repositorioRecursos(
  base: Base,
  cuentaId: number | null = null,
): RepositorioRecursos {
  const listar = base.prepare(
    `SELECT ${COLUMNAS} FROM recurso WHERE cuenta_id IS ? ORDER BY actualizado DESC, id DESC`,
  );
  const crear = base.prepare(`
    INSERT INTO recurso
      (tipo, titulo, autor, enlace, texto, investigacion_id, creado, actualizado, cuenta_id)
    VALUES
      (:tipo, :titulo, :autor, :enlace, :texto, :investigacionId, :fecha, :fecha, :cuentaId)
    RETURNING ${COLUMNAS}`);
  const cambiar = base.prepare(`
    UPDATE recurso SET tipo = :tipo, titulo = :titulo, autor = :autor, enlace = :enlace,
      texto = :texto, investigacion_id = :investigacionId, actualizado = :fecha
    WHERE id = :id AND cuenta_id IS :cuentaId
    RETURNING ${COLUMNAS}`);
  const borrar = base.prepare('DELETE FROM recurso WHERE id = ? AND cuenta_id IS ?');
  const ahora = () => new Date().toISOString();
  return {
    listar: () => listar.all(cuentaId) as unknown as Recurso[],
    crear: (datos) => crear.get({ ...datos, fecha: ahora(), cuentaId }) as unknown as Recurso,
    cambiar: (id, datos) =>
      cambiar.get({ id, ...datos, fecha: ahora(), cuentaId }) as unknown as Recurso | undefined,
    borrar: (id) => void borrar.run(id, cuentaId),
  };
}
