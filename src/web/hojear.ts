/**
 * El paso de una hoja sobre un libro hecho con la página misma. El texto de verdad cambia de golpe y
 * debajo; lo que se ve girar son copias que desaparecen al caer la hoja, y que nadie más percibe.
 */
import { crearVuelo, enElAire } from './escena/fisica.ts';

export type Sentido = 1 | -1;
type Lado = 'izquierda' | 'derecha' | 'entera';

/** La hoja se comba porque son varias tiras, cada una sujeta al borde de la anterior. */
const TIRAS = 6;
/** Sola, la hoja no llega a tenderse: desaparece por el borde de la pantalla. */
const HASTA = { dos: 180, sola: 150 };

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
  // Lo que viene después de esta página no se ve ni la descoloca: copiarlo solo costaría.
  const { left, width } = ventana.getBoundingClientRect();
  const fin = left + (lado === 'izquierda' ? width / 2 : width);
  const copias = copia.querySelectorAll('*');
  texto.querySelectorAll('*').forEach((original, i) => {
    if (original.getBoundingClientRect().left > fin) copias[i]?.remove();
  });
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

/** Deja caer una hoja de una vez, con el mismo peso que las de la portada, y anota cómo va. */
function caida(sentido: Sentido) {
  const vuelo = crearVuelo();
  vuelo.coger(sentido === 1 ? 0 : 1);
  vuelo.soltar(sentido === 1 ? 1 : 0);
  const pasos: { giro: number; curva: number }[] = [];
  const anotar = () => pasos.push({ giro: vuelo.giro(), curva: vuelo.curva() });
  anotar();
  while (pasos.length < 90 && !vuelo.mover(1 / 60)) anotar();
  anotar();
  return pasos;
}

let enVuelo: (() => void) | null = null;

/** Hace pasar la hoja sobre el texto, que ya es el nuevo. */
export function volar(paginas: HTMLElement, { sentido, dos, levanta, espera }: Foto) {
  enVuelo?.();
  const vuelo = nodo('libro-vuelo');
  vuelo.setAttribute('aria-hidden', 'true');
  vuelo.inert = true;
  const hoja = nodo('libro-hoja');
  hoja.toggleAttribute('data-entera', !dos);
  hoja.style.setProperty('--tiras', `${TIRAS}`);

  // La hoja siempre cuelga del lomo: por delante es la página derecha y por detrás, la izquierda.
  const nueva = () => copiar(paginas, dos ? (sentido === 1 ? 'izquierda' : 'derecha') : 'entera');
  const blanca = nodo('cara');
  blanca.append(nodo('cara-sombra'));
  const [frente, dorso] =
    sentido === 1 ? [levanta, dos ? nueva() : blanca] : [nueva(), dos ? levanta : blanca];
  // De una en una, al avanzar lo que hay debajo ya es lo nuevo.
  if (dos || sentido === -1) vuelo.append(espera);

  const pasos = caida(sentido);
  const tiempo = { duration: (pasos.length - 1) * (1000 / 60), fill: 'both' } as const;
  const hasta = dos ? HASTA.dos : HASTA.sola;
  /** Cuánto ha girado cada tira en cada momento, desde estar tendida a la derecha. */
  const angulos = Array.from({ length: TIRAS }, (_, i) =>
    pasos.map(({ giro, curva }) => hasta * enElAire(giro, curva, (i + 0.5) / TIRAS)),
  );
  const movimientos: Animation[] = [];
  let sujeta: HTMLElement = hoja;
  angulos.forEach((suyos, i) => {
    const tira = nodo('tira');
    for (const [cara, clase, n] of [
      [frente, 'corte', i],
      [dorso, 'corte dorso', TIRAS - 1 - i],
    ] as const) {
      const corte = nodo(clase);
      corte.style.setProperty('--n', `${n}`);
      const suya = cara.cloneNode(true) as HTMLElement;
      const sombra = suya.querySelector('.cara-sombra');
      if (sombra)
        movimientos.push(
          // De canto a la luz, el papel se oscurece.
          sombra.animate({ opacity: suyos.map((a) => Math.sin((a * Math.PI) / 180)) }, tiempo),
        );
      corte.append(suya);
      tira.append(corte);
    }
    const antes = angulos[i - 1];
    movimientos.push(
      tira.animate(
        { transform: suyos.map((a, k) => `rotateY(${(-(a - (antes?.[k] ?? 0))).toFixed(2)}deg)`) },
        tiempo,
      ),
    );
    sujeta.append(tira);
    sujeta = tira;
  });
  vuelo.append(hoja);
  // La que espera se va quedando a la sombra de la que llega.
  const cubierta = vuelo.querySelector('.libro-vuelo > .cara .cara-sombra');
  if (cubierta) movimientos.push(cubierta.animate({ opacity: [0, 0.2, 0.8] }, tiempo));
  paginas.append(vuelo);

  const retirar = () => {
    for (const m of movimientos) m.cancel();
    vuelo.remove();
    if (enVuelo === retirar) enVuelo = null;
  };
  enVuelo = retirar;
  movimientos.at(-1)?.finished.then(retirar, () => null);
}
