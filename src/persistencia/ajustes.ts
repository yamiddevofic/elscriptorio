import { AJUSTES_INICIALES, type Ajustes, type RepositorioAjustes } from '../dominio/ajustes.ts';
import type { Base } from './base.ts';

export function repositorioAjustes(base: Base): RepositorioAjustes {
  const uno = base.prepare('SELECT datos FROM ajustes WHERE id = 1');
  const guardar = base.prepare(
    'INSERT INTO ajustes (id, datos) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET datos = excluded.datos',
  );
  const leer = (): Ajustes => {
    const fila = uno.get() as { datos: string } | undefined;
    return { ...AJUSTES_INICIALES, ...(fila && JSON.parse(fila.datos)) };
  };
  return {
    leer,
    cambiar(cambio) {
      const nuevos = { ...leer(), ...cambio };
      guardar.run(JSON.stringify(nuevos));
      return nuevos;
    },
  };
}
