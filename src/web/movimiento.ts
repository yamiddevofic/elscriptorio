import { useSyncExternalStore } from 'react';

const CLAVE = 'movimiento';
const raiz = document.documentElement;
const oyentes = new Set<() => void>();
const sistema = window.matchMedia('(prefers-reduced-motion: reduce)');

const avisar = () => {
  for (const oyente of oyentes) oyente();
};
sistema.addEventListener('change', avisar);

/** Nada debe moverse: lo pide el equipo o lo eligió la persona aquí. */
export const estaQuieto = () => sistema.matches || raiz.dataset.movimiento === 'no';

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
  loDecideElSistema: useSyncExternalStore(alCambiarMovimiento, () => sistema.matches),
});
