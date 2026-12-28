import Lenis from 'lenis';
import { alCambiarMovimiento, estaQuieto } from './movimiento.ts';

let lenis: Lenis | null = null;

/**
 * La rueda del ratón desplaza la página con suavidad. El dedo y el teclado siguen con el
 * desplazamiento del navegador, y con el movimiento detenido no hay nada de esto.
 */
function ajustar() {
  if (estaQuieto()) {
    lenis?.destroy();
    lenis = null;
    return;
  }
  lenis ??= new Lenis({
    // Solo pide cuadros mientras la página se mueve.
    autoRaf: true,
    // El alto se lee en cada gesto: la página crece mientras Antonio escribe.
    autoResize: false,
    naiveDimensions: true,
    // Lo que tiene su propio desplazamiento lo conserva.
    allowNestedScroll: true,
    prevent: (nodo) => nodo.matches('dialog, .scrib-panel'),
  });
}

ajustar();
alCambiarMovimiento(ajustar);

/** Si ahora mismo la página avanza suavizada: quien la siga no tiene que suavizar otra vez. */
export const avanzaSuave = () => lenis?.isSmooth ?? false;

/** Quita el impulso que quede, para que otro pueda colocar la página. */
export const frenar = () => lenis?.reset();

/** Lleva la página al comienzo de un elemento. */
export function llevarA(nodo: Element) {
  if (lenis) lenis.scrollTo(nodo);
  else nodo.scrollIntoView({ block: 'start' });
}

/** Mueve lo justo para que un elemento se vea entero. */
export function acercar(nodo: Element) {
  frenar();
  nodo.scrollIntoView({ block: 'nearest', behavior: lenis ? 'smooth' : 'auto' });
}
