import type { Clase, Material } from './cuaderno.ts';

/** Algo del cuaderno o de los recursos propios que acompaña a una pregunta. Con etiqueta, la respuesta puede citarlo. */
export interface MaterialCitable extends Material {
  etiqueta: string | null;
}

const CITABLES: readonly Clase[] = ['apunte', 'ensayo', 'investigacion', 'recurso', 'termino'];

/**
 * Lo que la persona escribió o reunió complementa la respuesta y se cita como suyo: N1, N2… Sus
 * preguntas no afirman nada, así que solo ayudan a entender qué está estudiando.
 */
export function etiquetarNotas(materiales: Material[]): MaterialCitable[] {
  let notas = 0;
  return materiales.map((m) => ({
    ...m,
    etiqueta: CITABLES.includes(m.clase) ? `N${++notas}` : null,
  }));
}
