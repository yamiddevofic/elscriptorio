import { ErrorModelo } from './puerto.ts';

/** Resultado de comprobar una conexión, tal como se le muestra a la persona. */
export interface Prueba {
  bien: boolean;
  motivo: string | null;
  modelos: string[];
  ms: number;
}

export async function medir(prueba: () => Promise<string[]>): Promise<Prueba> {
  const inicio = performance.now();
  const ms = () => Math.round(performance.now() - inicio);
  try {
    return { bien: true, motivo: null, modelos: await prueba(), ms: ms() };
  } catch (error) {
    const motivo = error instanceof ErrorModelo ? error.motivo : 'otro';
    return { bien: false, motivo, modelos: [], ms: ms() };
  }
}
