import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export type OrigenClave = 'guardada' | 'entorno' | 'ninguna';

export interface AlmacenDeClaves {
  /** La clave en sí: solo para llamar al proveedor. Nunca sale hacia el navegador. */
  leer(proveedor: string): string | undefined;
  origen(proveedor: string): OrigenClave;
  guardar(proveedor: string, clave: string): void;
  borrar(proveedor: string): void;
}

/**
 * Claves en un archivo aparte de la base, legible solo por quien ejecuta la aplicación: así una
 * copia de la base no las arrastra. La guardada aquí gana a la variable de entorno.
 */
export function almacenDeClaves(
  ruta: string,
  variables: Record<string, string>,
  entorno: Record<string, string | undefined>,
): AlmacenDeClaves {
  const todas = (): Record<string, string> =>
    existsSync(ruta) ? JSON.parse(readFileSync(ruta, 'utf8')) : {};
  const escribir = (claves: Record<string, string>) => {
    mkdirSync(dirname(ruta), { recursive: true });
    const temporal = `${ruta}.nuevo`;
    writeFileSync(temporal, JSON.stringify(claves), { mode: 0o600 });
    renameSync(temporal, ruta);
  };
  const delEntorno = (proveedor: string) => entorno[variables[proveedor] ?? ''] || undefined;

  return {
    leer: (proveedor) => todas()[proveedor] ?? delEntorno(proveedor),
    origen: (proveedor) =>
      todas()[proveedor] ? 'guardada' : delEntorno(proveedor) ? 'entorno' : 'ninguna',
    guardar: (proveedor, clave) => escribir({ ...todas(), [proveedor]: clave }),
    borrar(proveedor) {
      const { [proveedor]: _, ...resto } = todas();
      escribir(resto);
    },
  };
}
