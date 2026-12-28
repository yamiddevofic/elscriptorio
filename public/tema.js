// Se carga antes de pintar para que la página no parpadee con otro tema ni con otra letra.
// Sin elegir nada, el tema es el oscuro. Los valores son los de `src/web/tema.ts` y `src/web/letra.ts`.
(() => {
  const raiz = document.documentElement.dataset;
  const elegido = (clave) => {
    try {
      return localStorage.getItem(clave);
    } catch {
      return null;
    }
  };
  const tema = elegido('tema');
  if (tema !== 'sistema') raiz.tema = tema === 'claro' ? 'claro' : 'oscuro';
  if (elegido('movimiento') === 'no') raiz.movimiento = 'no';
  for (const ajuste of ['tamano', 'renglon', 'letra']) {
    const valor = elegido(ajuste);
    if (valor && /^[a-z-]{1,12}$/.test(valor)) raiz[ajuste] = valor;
  }
})();
