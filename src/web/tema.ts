import { useSyncExternalStore } from 'react';

export const PREFERENCIAS = ['sistema', 'claro', 'oscuro'] as const;
export type Preferencia = (typeof PREFERENCIAS)[number];

const CLAVE = 'tema';
const raiz = document.documentElement;
const oyentes = new Set<() => void>();

/** Sin elegir nada se ve oscuro, es la hora de la vela: lo pone `public/tema.js` antes de pintar. */
const actual = (): Preferencia => PREFERENCIAS.find((p) => p === raiz.dataset.tema) ?? 'sistema';

/** La barra del navegador móvil acompaña al fondo de la página. */
function avisar() {
  const fondo = getComputedStyle(raiz).backgroundColor;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', fondo);
  for (const oyente of oyentes) oyente();
}

function fijar(preferencia: Preferencia) {
  const propia = preferencia !== 'sistema';
  if (propia) raiz.dataset.tema = preferencia;
  else delete raiz.dataset.tema;
  try {
    localStorage.setItem(CLAVE, preferencia);
  } catch {
    // Sin almacenamiento, la elección dura lo que dure la pestaña.
  }
  avisar();
}

export function elegirTema(preferencia: Preferencia) {
  if (document.startViewTransition) document.startViewTransition(() => fijar(preferencia));
  else fijar(preferencia);
}

const sistema = window.matchMedia('(prefers-color-scheme: dark)');
// Se guarda: leer `sistema.matches` antes de que llegue el aviso de Chrome lo anula (movimiento.ts).
let oscuroEnElSistema = sistema.matches;

/** Si lo que se ve ahora es el tema oscuro, lo elija la persona o el sistema. */
export const esOscuro = (): boolean =>
  actual() === 'sistema' ? oscuroEnElSistema : actual() === 'oscuro';

sistema.addEventListener('change', (cambio) => {
  oscuroEnElSistema = cambio.matches;
  avisar();
});
avisar();

/** Avisa cuando cambian los colores, los elija la persona o el sistema. */
export function alCambiarTema(oyente: () => void) {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

export const useTema = (): Preferencia => useSyncExternalStore(alCambiarTema, actual);
