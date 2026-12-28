import type { RepositorioSecciones, Seccion } from '../dominio/seccion.ts';
import type { Base } from './base.ts';

type Fila = Omit<Seccion, 'temas'> & { temas: string };

export function repositorioSecciones(base: Base): RepositorioSecciones {
  const todas = base.prepare(`
    SELECT s.slug, s.nombre, s.resumen, s.orden,
           (SELECT json_group_array(t.nombre ORDER BY t.orden)
              FROM seccion_tema t WHERE t.seccion = s.slug) AS temas
      FROM seccion s
     ORDER BY s.orden`);
  return {
    todas: () =>
      (todas.all() as unknown as Fila[]).map((fila) => ({
        ...fila,
        temas: JSON.parse(fila.temas),
      })),
  };
}
