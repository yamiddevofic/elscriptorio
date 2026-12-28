import type { Configuracion } from './config.ts';

const NIVELES = ['error', 'aviso', 'info', 'detalle'] as const;
type Nivel = (typeof NIVELES)[number];
type Datos = Record<string, string | number | boolean>;

export type Registro = Record<Nivel, (mensaje: string, datos?: Datos) => void>;

/** Una línea JSON por suceso. No registres aquí lo que escriben las personas. */
export function crearRegistro(
  nivel: Configuracion['nivelRegistro'],
  escribir: (linea: string) => void = (linea) => process.stdout.write(`${linea}\n`),
): Registro {
  const limite = NIVELES.indexOf(nivel);
  const para =
    (n: Nivel) =>
    (mensaje: string, datos: Datos = {}) => {
      if (NIVELES.indexOf(n) > limite) return;
      escribir(JSON.stringify({ hora: new Date().toISOString(), nivel: n, mensaje, ...datos }));
    };
  return {
    error: para('error'),
    aviso: para('aviso'),
    info: para('info'),
    detalle: para('detalle'),
  };
}
