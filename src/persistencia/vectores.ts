import type { Base } from './base.ts';

const aBytes = (valores: Float32Array) => new Uint8Array(valores.buffer.slice(0));
const aVector = (bytes: Uint8Array) => new Float32Array(new Uint8Array(bytes).buffer);

export interface AlmacenDeVectores {
  contar(modelo: string): number;
  huellas(modelo: string): Map<number, string>;
  guardar(modelo: string, numero: number, huella: string, valores: Float32Array): void;
  todos(modelo: string): { numero: number; valores: Float32Array }[];
}

export function almacenDeVectores(base: Base): AlmacenDeVectores {
  const huellas = base.prepare('SELECT numero, huella FROM vector WHERE modelo = ?');
  const todos = base.prepare('SELECT numero, valores FROM vector WHERE modelo = ? ORDER BY numero');
  const guardar = base.prepare(
    'INSERT OR REPLACE INTO vector (modelo, numero, huella, valores) VALUES (?, ?, ?, ?)',
  );
  const contar = base.prepare('SELECT count(*) AS total FROM vector WHERE modelo = ?');
  return {
    contar: (modelo) => (contar.get(modelo) as { total: number }).total,
    huellas: (modelo) =>
      new Map(
        (huellas.all(modelo) as unknown as { numero: number; huella: string }[]).map((v) => [
          v.numero,
          v.huella,
        ]),
      ),
    guardar(modelo, numero, huella, valores) {
      guardar.run(modelo, numero, huella, aBytes(valores));
    },
    todos: (modelo) =>
      (todos.all(modelo) as unknown as { numero: number; valores: Uint8Array }[]).map((v) => ({
        numero: v.numero,
        valores: aVector(v.valores),
      })),
  };
}

export interface AlmacenDeMateriales {
  todos(modelo: string): Map<string, { huella: string; valores: Float32Array }>;
  guardar(modelo: string, clave: string, huella: string, valores: Float32Array): void;
  borrar(modelo: string, clave: string): void;
}

/** Vectores del cuaderno y de las secciones: pocos y cambiantes, con clave de texto. */
export function almacenDeMateriales(
  base: Base,
  destino: 'cuaderno' | 'biblioteca' = 'cuaderno',
  cuentaId = 0,
): AlmacenDeMateriales {
  const tabla = destino === 'biblioteca' ? 'vector_biblioteca' : 'vector_material';
  const todos =
    destino === 'biblioteca'
      ? base.prepare(`SELECT clave, huella, valores FROM ${tabla} WHERE modelo = ?`)
      : base.prepare(
          `SELECT clave, huella, valores FROM ${tabla} WHERE modelo = ? AND cuenta_id = ?`,
        );
  const guardar =
    destino === 'biblioteca'
      ? base.prepare(
          `INSERT OR REPLACE INTO ${tabla} (modelo, clave, huella, valores) VALUES (?, ?, ?, ?)`,
        )
      : base.prepare(
          `INSERT OR REPLACE INTO ${tabla} (cuenta_id, modelo, clave, huella, valores)
           VALUES (?, ?, ?, ?, ?)`,
        );
  const borrar =
    destino === 'biblioteca'
      ? base.prepare(`DELETE FROM ${tabla} WHERE modelo = ? AND clave = ?`)
      : base.prepare(`DELETE FROM ${tabla} WHERE cuenta_id = ? AND modelo = ? AND clave = ?`);
  type Fila = { clave: string; huella: string; valores: Uint8Array };
  return {
    todos: (modelo) =>
      new Map(
        (
          todos.all(
            ...(destino === 'biblioteca' ? [modelo] : [modelo, cuentaId]),
          ) as unknown as Fila[]
        ).map((v) => [v.clave, { huella: v.huella, valores: aVector(v.valores) }]),
      ),
    guardar: (modelo, clave, huella, valores) =>
      void (destino === 'biblioteca'
        ? guardar.run(modelo, clave, huella, aBytes(valores))
        : guardar.run(cuentaId, modelo, clave, huella, aBytes(valores))),
    borrar: (modelo, clave) =>
      void (destino === 'biblioteca'
        ? borrar.run(modelo, clave)
        : borrar.run(cuentaId, modelo, clave)),
  };
}
