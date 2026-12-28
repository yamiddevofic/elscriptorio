/**
 * La pantalla de carga. Viene escrita en `index.html`, fuera de React, para que sea una sola desde el
 * primer instante hasta que lo que hay detrás está completo.
 */
const telon = document.getElementById('telon');

/** Pasado esto se entra igual: la portada funciona sin la escena, que aparecerá cuando llegue. */
const MAXIMO = 15_000;
if (telon) setTimeout(levantarTelon, MAXIMO);

/** Descubre la página fundiéndose, o de una vez si no había nada que esperar. */
export function levantarTelon({ deUnaVez = false } = {}) {
  if (!telon?.isConnected) return;
  if (deUnaVez) return telon.remove();
  telon.dataset.levantado = '';
  // Con las animaciones detenidas no hay ninguna que esperar.
  Promise.allSettled(telon.getAnimations().map((a) => a.finished)).then(() => telon.remove());
}
