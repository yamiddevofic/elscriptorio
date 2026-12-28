import { useSyncExternalStore } from 'react';

/** La IA que conecta quien visita el sitio público. Vive en su navegador (ADR-013). */
export interface IaGuardada {
  /** Falso mientras responda la IA del sitio, aunque haya una clave escrita. */
  activa: boolean;
  proveedor: string;
  nombre: string;
  clave: string;
  modelo: string;
  /** Si sobrevive al cerrar la pestaña. */
  recordar: boolean;
}

const LLAVE = 'ia-propia';
const VACIA: IaGuardada = {
  activa: false,
  proveedor: '',
  nombre: '',
  clave: '',
  modelo: '',
  recordar: false,
};

/** Lo guardado pudo escribirlo una versión anterior: solo se toma lo que encaja. */
export function interpretarGuardada(texto: string | null): IaGuardada {
  try {
    const dato = JSON.parse(texto ?? 'null');
    if (!dato || typeof dato !== 'object') return VACIA;
    const campos = Object.entries(VACIA).map(([nombre, inicial]) => [
      nombre,
      typeof dato[nombre] === typeof inicial ? dato[nombre] : inicial,
    ]);
    return Object.fromEntries(campos);
  } catch {
    return VACIA;
  }
}

function leer(): IaGuardada {
  try {
    return interpretarGuardada(sessionStorage.getItem(LLAVE) ?? localStorage.getItem(LLAVE));
  } catch {
    return VACIA;
  }
}

let guardada: IaGuardada | null = null;
const actual = () => {
  guardada ??= leer();
  return guardada;
};
const oyentes = new Set<() => void>();

export function cambiarIaPropia(cambio: Partial<IaGuardada>) {
  guardada = { ...actual(), ...cambio };
  try {
    sessionStorage.removeItem(LLAVE);
    localStorage.removeItem(LLAVE);
    const sitio = guardada.recordar ? localStorage : sessionStorage;
    sitio.setItem(LLAVE, JSON.stringify(guardada));
  } catch {
    // Sin almacenamiento, dura lo que dure la página abierta.
  }
  for (const avisar of oyentes) avisar();
}

const lista = (ia: IaGuardada) => ia.activa && !!ia.proveedor && !!ia.clave && !!ia.modelo;

/** Lo que acompaña a cada pregunta, o nulo si responde la IA del sitio. */
export function conexionPropia() {
  const { proveedor, modelo, clave } = actual();
  return lista(actual()) ? { proveedor, modelo, clave } : null;
}

export const useIaPropia = () =>
  useSyncExternalStore((avisar) => {
    oyentes.add(avisar);
    return () => oyentes.delete(avisar);
  }, actual);

/** El nombre del proveedor que responderá, o nulo si es la IA del sitio. */
export function useNombreIaPropia(): string | null {
  const ia = useIaPropia();
  return lista(ia) ? ia.nombre : null;
}
