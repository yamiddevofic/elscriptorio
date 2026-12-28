import { enTrozos, type Material } from './cuaderno.ts';

export const ESTADOS_INVESTIGACION = ['pendiente', 'investigando', 'respondida'] as const;
export type EstadoInvestigacion = (typeof ESTADOS_INVESTIGACION)[number];

/** Una pregunta guardada deliberadamente para estudiarla más adelante. */
export interface Investigacion {
  id: number;
  pregunta: string;
  respuesta: string;
  fuentes: string;
  estado: EstadoInvestigacion;
  creado: string;
  actualizado: string;
}

export interface RepositorioInvestigaciones {
  listar(): Investigacion[];
  crear(pregunta: string): Investigacion;
  cambiar(
    id: number,
    cambios: Pick<Investigacion, 'pregunta' | 'respuesta' | 'fuentes' | 'estado'>,
  ): Investigacion | undefined;
  borrar(id: number): void;
}

/**
 * Solo las que la persona dio por respondidas: mientras tanto, la respuesta puede ser un borrador
 * de la IA, y una IA no debe apoyarse en lo que escribió otra sin que nadie lo revise.
 */
export const terminadas = <T extends Pick<Investigacion, 'estado' | 'respuesta'>>(todas: T[]) =>
  todas.filter((i) => i.estado === 'respondida' && i.respuesta.trim());

export const materialesDeInvestigaciones = (todas: Investigacion[]): Material[] =>
  terminadas(todas).flatMap((i) =>
    enTrozos(i.respuesta).map(
      (texto, trozo): Material => ({
        clase: 'investigacion',
        id: `${i.id}`,
        trozo,
        titulo: i.pregunta,
        texto,
        numero: null,
      }),
    ),
  );
