import { useSyncExternalStore } from 'react';
import { useQuery } from 'urql';
import { catecismoAntiguo, rutaAntigua } from '../conocimiento/catecismos-antiguos.ts';
import { CUADERNO, DESTINO, FUENTE, LIBRO_PUBLICO, SECCIONES } from './consultas.ts';

export function useSecciones() {
  const [{ data, fetching, error }, consultar] = useQuery({ query: SECCIONES });
  return {
    secciones: data?.secciones,
    cargando: fetching && !data,
    error: data ? undefined : error,
    reintentar: () => consultar({ requestPolicy: 'network-only' }),
  };
}

export const useFuente = () => useQuery({ query: FUENTE })[0].data?.fuente ?? null;

/** Quién responderá la próxima pregunta. Se relee siempre: pudo cambiar en Configuración. */
export const useDestino = () =>
  useQuery({ query: DESTINO, requestPolicy: 'network-only' })[0].data?.destino ?? null;

/** El catecismo antiguo que se busca y se cita aquí, o nulo si es el actual. */
export const useLibroAntiguo = () =>
  catecismoAntiguo(useQuery({ query: LIBRO_PUBLICO })[0].data?.libroPublico ?? undefined) ?? null;

/** Dónde se lee el Catecismo en esta instalación. */
export function useRutaCatecismo(): string {
  const libro = useLibroAntiguo();
  return libro ? rutaAntigua(libro.id) : '/catecismo';
}

/** Si el servidor es el de la persona y se puede ajustar. Nulo mientras no se sepa. */
export function useModoLocal() {
  // El servidor solo dice que hay cuaderno de una persona cuando corre en modo local.
  const [{ data, error }, consultar] = useQuery({ query: CUADERNO });
  return {
    local: data?.cuaderno ?? null,
    fallo: !data && !!error,
    reintentar: () => consultar({ requestPolicy: 'network-only' }),
  };
}

const reducido = window.matchMedia('(prefers-reduced-motion: reduce)');

export const useMovimientoReducido = () =>
  useSyncExternalStore(
    (avisar) => {
      reducido.addEventListener('change', avisar);
      return () => reducido.removeEventListener('change', avisar);
    },
    () => reducido.matches,
  );
