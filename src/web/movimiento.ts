import { useSyncExternalStore } from 'react';

const CLAVE = 'movimiento';
const raiz = document.documentElement;
const oyentes = new Set<() => void>();
const sistema = window.matchMedia('(prefers-reduced-motion: reduce)');

const avisar = () => {
  for (const oyente of oyentes) oyente();
};
/**
 * Lo que pide el equipo, guardado. Chrome solo avisa del cambio si nadie ha leído antes el valor nuevo:
 * preguntándole a `sistema.matches` en cada dibujo, el aviso se perdía a veces.
 */
let loPideElSistema = sistema.matches;
sistema.addEventListener('change', (cambio) => {
  loPideElSistema = cambio.matches;
  avisar();
});

/** Nada debe moverse: lo pide el equipo o lo eligió la persona aquí. */
export const estaQuieto = () => loPideElSistema || raiz.dataset.movimiento === 'no';

/** Detiene o reanuda los movimientos de adorno. Se recuerda en este navegador. */
export function detenerMovimiento(detener: boolean) {
  if (detener) raiz.dataset.movimiento = 'no';
  else delete raiz.dataset.movimiento;
  try {
    if (detener) localStorage.setItem(CLAVE, 'no');
    else localStorage.removeItem(CLAVE);
  } catch {
    // Sin almacenamiento, la elección dura lo que dure la pestaña.
  }
  avisar();
}

export function alCambiarMovimiento(oyente: () => void) {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

export const useMovimiento = () => ({
  quieto: useSyncExternalStore(alCambiarMovimiento, estaQuieto),
  /** Con «reducir movimiento» en el equipo ya está todo quieto y no hay nada que elegir. */
  loDecideElSistema: useSyncExternalStore(alCambiarMovimiento, () => loPideElSistema),
});
