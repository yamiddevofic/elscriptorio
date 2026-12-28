import { CREAR_ENSAYO, clienteCuaderno } from '../../consultas-cuaderno.ts';

/** Devuelve el identificador del ensayo creado, o nulo si no se pudo guardar. */
export async function crearEnsayo(titulo: string, cuerpo: string): Promise<number | null> {
  const { data } = await clienteCuaderno.mutation(CREAR_ENSAYO, { titulo, cuerpo }).toPromise();
  return data?.ensayo.id ?? null;
}

/** Solo proponen un orden: lo que se afirma lo pone la persona con sus citas. */
export const PLANTILLAS = [
  { nombre: 'En blanco', titulo: 'Ensayo sin título', partes: [] },
  {
    nombre: 'Ensayo',
    titulo: 'Ensayo sin título',
    partes: ['La pregunta', 'Lo que enseña el Catecismo', 'Mi reflexión', 'Conclusión'],
  },
  {
    nombre: 'Resumen',
    titulo: 'Resumen sin título',
    partes: ['El tema en una frase', 'Ideas principales', 'Citas para recordar', 'Dudas'],
  },
  {
    nombre: 'Charla o catequesis',
    titulo: 'Charla sin título',
    partes: ['A quién va dirigida', 'Para empezar', 'Desarrollo', 'Para conversar', 'Compromiso'],
  },
];

export const cuerpoDe = (partes: string[]) => partes.map((p) => `# ${p}\n\n`).join('\n');
