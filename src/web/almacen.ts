import { useSyncExternalStore } from 'react';

/** Un dato que comparten piezas que no se conocen entre sí. Nulo mientras no haya nada. */
export function almacen<T>() {
  let valor: T | null = null;
  const oyentes = new Set<() => void>();
  const suscribir = (avisar: () => void) => {
    oyentes.add(avisar);
    return () => {
      oyentes.delete(avisar);
    };
  };
  const leer = () => valor;
  return {
    leer,
    suscribir,
    poner(nuevo: T | null) {
      if (nuevo === valor) return;
      valor = nuevo;
      for (const avisar of oyentes) avisar();
    },
    usar: () => useSyncExternalStore(suscribir, leer),
  };
}
