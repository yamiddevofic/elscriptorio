/**
 * Cómo se ve la letra. Se guarda en este navegador y se aplica como atributos de la página; antes de
 * pintar lo hace `public/tema.js`, y lo que significa cada valor está en `estilos/base.css`.
 */
export const AJUSTES_DE_LETRA = {
  tamano: ['menor', 'normal', 'grande', 'mayor', 'maximo'],
  renglon: ['normal', 'amplio'],
  letra: ['serifa', 'palo'],
} as const;

export type AjusteDeLetra = keyof typeof AJUSTES_DE_LETRA;
export type ValorDeLetra<A extends AjusteDeLetra> = (typeof AJUSTES_DE_LETRA)[A][number];

const DE_SIEMPRE = { tamano: 'normal', renglon: 'normal', letra: 'serifa' } as const;
const raiz = document.documentElement;

export function letraElegida<A extends AjusteDeLetra>(ajuste: A): ValorDeLetra<A> {
  const valores: readonly ValorDeLetra<A>[] = AJUSTES_DE_LETRA[ajuste];
  return valores.find((v) => v === raiz.dataset[ajuste]) ?? DE_SIEMPRE[ajuste];
}

export function elegirLetra<A extends AjusteDeLetra>(ajuste: A, valor: ValorDeLetra<A>) {
  const deSiempre = valor === DE_SIEMPRE[ajuste];
  if (deSiempre) delete raiz.dataset[ajuste];
  else raiz.dataset[ajuste] = valor;
  try {
    if (deSiempre) localStorage.removeItem(ajuste);
    else localStorage.setItem(ajuste, valor);
  } catch {
    // Sin almacenamiento, la elección dura lo que dure la pestaña.
  }
}
