/**
 * La pantalla de carga. Viene escrita en `index.html`, fuera de React, para que sea una sola desde el
 * primer instante hasta que lo que hay detrás está completo.
 */
const telon = document.getElementById('telon');

/** Pasado esto se entra igual: la portada funciona sin la escena, que aparecerá cuando llegue. */
const MAXIMO = 15_000;
let limite: ReturnType<typeof setTimeout> | undefined;
let generacion = 0;

function iniciarLimite() {
  clearTimeout(limite);
  limite = setTimeout(() => levantarTelon(), MAXIMO);
}

if (telon) iniciarLimite();

/** Deja de contar cuando la escena ya empezó a prepararse. */
export function detenerLimiteTelon() {
  clearTimeout(limite);
  limite = undefined;
}

/** La portada aún espera datos: si no llegan, deja pasar a la interfaz normal. */
export function reiniciarLimiteTelon() {
  if (telon?.isConnected) iniciarLimite();
}

/** Vuelve a cubrir la página antes de montar la escena de la portada. */
export function prepararTelon() {
  if (!telon?.isConnected) return;
  generacion += 1;
  detenerLimiteTelon();
  telon.removeAttribute('data-levantado');
  telon.hidden = false;
  iniciarLimite();
}

/** Descubre la página fundiéndose, o de una vez si no había nada que esperar. */
export function levantarTelon({ deUnaVez = false } = {}) {
  if (!telon?.isConnected) return;
  const actual = ++generacion;
  clearTimeout(limite);
  telon.dataset.levantado = '';
  if (deUnaVez) {
    telon.hidden = true;
    return;
  }
  // Con las animaciones detenidas no hay ninguna que esperar.
  Promise.allSettled(telon.getAnimations().map((a) => a.finished)).then(() => {
    if (actual === generacion && telon.isConnected) telon.hidden = true;
  });
}
