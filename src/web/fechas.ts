const DIA = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
const CON_ANIO = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long' });
const HORA = new Intl.DateTimeFormat('es-CO', { timeStyle: 'short' });

const medianoche = (fecha: Date) =>
  new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()).getTime();

/** El día como lo diría una persona, en la hora de este equipo. */
export function diaDe(iso: string, ahora = new Date()): string {
  const fecha = new Date(iso);
  const dias = Math.round((medianoche(ahora) - medianoche(fecha)) / 86_400_000);
  if (dias <= 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  return (fecha.getFullYear() === ahora.getFullYear() ? DIA : CON_ANIO).format(fecha);
}

export const horaDe = (iso: string) => HORA.format(new Date(iso));

export function porDias<T>(cosas: T[], fechaDe: (cosa: T) => string): [string, T[]][] {
  const grupos = new Map<string, T[]>();
  for (const cosa of cosas) {
    const dia = diaDe(fechaDe(cosa));
    grupos.set(dia, [...(grupos.get(dia) ?? []), cosa]);
  }
  return [...grupos];
}
