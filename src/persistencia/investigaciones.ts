import type { Investigacion, RepositorioInvestigaciones } from '../dominio/investigacion.ts';
import type { Base } from './base.ts';

export function repositorioInvestigaciones(
  base: Base,
  cuentaId: number | null = null,
): RepositorioInvestigaciones {
  const listar = base.prepare(
    'SELECT * FROM investigacion WHERE cuenta_id IS ? ORDER BY actualizado DESC, id DESC',
  );
  const crear = base.prepare(`
    INSERT INTO investigacion (pregunta, creado, actualizado, cuenta_id)
    VALUES (:pregunta, :fecha, :fecha, :cuentaId) RETURNING *`);
  const cambiar = base.prepare(`
    UPDATE investigacion SET pregunta = :pregunta, respuesta = :respuesta, fuentes = :fuentes,
      estado = :estado, actualizado = :fecha WHERE id = :id AND cuenta_id IS :cuentaId
      RETURNING *`);
  const borrar = base.prepare('DELETE FROM investigacion WHERE id = ? AND cuenta_id IS ?');
  return {
    listar: () => listar.all(cuentaId) as unknown as Investigacion[],
    crear: (pregunta) =>
      crear.get({
        pregunta,
        fecha: new Date().toISOString(),
        cuentaId,
      }) as unknown as Investigacion,
    cambiar: (id, cambios) =>
      cambiar.get({ id, ...cambios, fecha: new Date().toISOString(), cuentaId }) as unknown as
        | Investigacion
        | undefined,
    borrar: (id) => void borrar.run(id, cuentaId),
  };
}
