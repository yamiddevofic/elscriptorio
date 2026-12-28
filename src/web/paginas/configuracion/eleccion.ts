import { useState } from 'react';

/** Marca la elección al instante y la deshace si no se pudo guardar. */
export function useEleccion<T>(
  guardado: T,
  guardar: (valor: T) => Promise<{ error?: unknown }> | undefined,
): [T, (valor: T) => Promise<void>] {
  const [elegido, setElegido] = useState<{ valor: T } | null>(null);
  return [
    elegido ? elegido.valor : guardado,
    async (valor) => {
      setElegido({ valor });
      if ((await guardar(valor))?.error) setElegido(null);
    },
  ];
}
