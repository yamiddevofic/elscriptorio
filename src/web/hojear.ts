/**
 * El paso de una hoja sobre un libro hecho con la página misma. El texto de verdad cambia de golpe y
 * debajo; lo que se ve girar son copias que desaparecen al caer la hoja, y que nadie más percibe.
 */
export type Sentido = 1 | -1;
type Lado = 'izquierda' | 'derecha' | 'entera';

const DURA = 760;
const CURVA = 'cubic-bezier(0.4, 0.05, 0.25, 1)';

const nodo = (clase: string) => {
  const n = document.createElement('div');
  n.className = clase;
  return n;
};

/** Copia una página tal como se ve ahora. */
function copiar(paginas: HTMLElement, lado: Lado): HTMLElement {
  const cara = nodo('cara');
  cara.dataset.lado = lado;
  const ventana = paginas.querySelector<HTMLElement>('.libro-ventana');
  const texto = ventana?.querySelector('.libro-texto');
  if (!ventana || !texto) return cara;
  const marco = nodo('cara-texto');
  const corrida = lado === 'derecha' ? paginas.clientWidth / 2 : 0;
  Object.assign(marco.style, {
    left: `${ventana.offsetLeft - corrida}px`,
    top: `${ventana.offsetTop}px`,
    width: `${ventana.clientWidth}px`,
    height: `${ventana.clientHeight}px`,
  });
  const copia = texto.cloneNode(true) as HTMLElement;
  for (const con of copia.querySelectorAll('[id]')) con.removeAttribute('id');
  copia.style.translate = `${-ventana.scrollLeft}px`;
  marco.append(copia);
  cara.append(marco, nodo('cara-sombra'));
  return cara;
}

export interface Foto {
  sentido: Sentido;
  dos: boolean;
  /** La página que se levanta y la que se queda hasta que la hoja la cubre. */
  levanta: HTMLElement;
  espera: HTMLElement;
}

/** Guarda las páginas abiertas, antes de cambiar el texto. */
export function fotografiar(paginas: HTMLElement, sentido: Sentido, dos: boolean): Foto {
  const [suya, otra]: [Lado, Lado] = !dos
    ? ['entera', 'entera']
    : sentido === 1
      ? ['derecha', 'izquierda']
      : ['izquierda', 'derecha'];
  return { sentido, dos, levanta: copiar(paginas, suya), espera: copiar(paginas, otra) };
}

let enVuelo: (() => void) | null = null;

/** Hace pasar la hoja sobre el texto, que ya es el nuevo. */
export function volar(paginas: HTMLElement, { sentido, dos, levanta, espera }: Foto) {
  enVuelo?.();
  const vuelo = nodo('libro-vuelo');
  vuelo.setAttribute('aria-hidden', 'true');
  vuelo.inert = true;
  const hoja = nodo('libro-hoja');
  hoja.dataset.sentido = sentido === 1 ? 'adelante' : 'atras';
  hoja.toggleAttribute('data-entera', !dos);

  let giro: [number, number, number];
  let frente: HTMLElement;
  let dorso: HTMLElement;
  if (dos) {
    frente = levanta;
    dorso = copiar(paginas, sentido === 1 ? 'izquierda' : 'derecha');
    giro = sentido === 1 ? [0, -88, -180] : [0, 88, 180];
    vuelo.append(espera);
  } else {
    // De una en una, la hoja gira sobre el borde izquierdo: se va por él o llega desde él.
    frente = sentido === 1 ? levanta : copiar(paginas, 'entera');
    dorso = nodo('cara');
    dorso.append(nodo('cara-sombra'));
    giro = sentido === 1 ? [0, -80, -150] : [-150, -80, 0];
    if (sentido === -1) vuelo.append(espera);
  }
  dorso.classList.add('dorso');
  hoja.append(frente, dorso);
  vuelo.append(hoja);
  paginas.append(vuelo);

  const tiempo = { duration: DURA, easing: CURVA, fill: 'both' } as const;
  const [a, b, c] = giro;
  // Al levantarla por la esquina, la hoja se tuerce un poco.
  const torcida = b > 0 ? 2.4 : -2.4;
  const movimientos = [
    hoja.animate(
      [
        { transform: `rotateY(${a}deg) skewY(0deg)` },
        { transform: `rotateY(${b}deg) skewY(${torcida}deg)` },
        { transform: `rotateY(${c}deg) skewY(0deg)` },
      ],
      tiempo,
    ),
    ...[...vuelo.querySelectorAll('.libro-hoja .cara-sombra')].map((sombra) =>
      sombra.animate({ opacity: [0, 1, 0] }, tiempo),
    ),
    ...[...vuelo.querySelectorAll('.libro-vuelo > .cara .cara-sombra')].map((sombra) =>
      sombra.animate({ opacity: [0, 0.55, 0.9] }, tiempo),
    ),
  ];
  const retirar = () => {
    for (const m of movimientos) m.cancel();
    vuelo.remove();
    if (enVuelo === retirar) enVuelo = null;
  };
  enVuelo = retirar;
  movimientos[0]?.finished.then(retirar, () => null);
}
