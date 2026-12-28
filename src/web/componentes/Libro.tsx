import '../estilos/libro.css';
import {
  type CSSProperties,
  createContext,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Link, useNavigate } from 'react-router';
import type { Foto, Sentido } from '../hojear.ts';
import { estaQuieto } from '../movimiento.ts';
import { Icono } from './Iconos.tsx';

export interface Vecino {
  ruta: string;
  texto: string;
}

interface Props {
  /** Qué se lee: al cambiar, el libro se abre por el principio de lo nuevo. */
  clave: string | number;
  /** Cómo se llama la barra de abajo para el lector de pantalla. */
  rotulo: string;
  anterior?: Vecino | undefined;
  siguiente?: Vecino | undefined;
  /** Por dónde va abierto el libro, de 0 a 1: se nota en el grueso de cada lado. */
  avance: number;
  children: ReactNode;
}

/** Lo que hace volar las hojas llega después que el texto: mientras tanto, las páginas cambian sin más. */
let vuelo: typeof import('../hojear.ts') | null = null;

/** Abre el libro por la página donde está algo de su texto. */
export const AbrirPor = createContext<(nodo: Element) => void>(() => undefined);

/** Con tan poco alto, o en papel, pasar páginas estorba: el texto corre seguido. */
const SEGUIDO = window.matchMedia('(max-height: 34rem), print');
/** Lo que hay que deslizar el dedo para pasar la hoja, en píxeles. */
const DESLIZ = 45;

/**
 * Un libro abierto. Reparte su contenido en páginas del tamaño de la pantalla y las pasa con los
 * botones, las flechas, el margen o el dedo; en la última, sigue con lo que viene después. Es la misma
 * página web de siempre: se selecciona, se busca y se recorre con el tabulador.
 */
export function Libro({ clave, rotulo, anterior, siguiente, avance, children }: Props) {
  const paginas = useRef<HTMLDivElement>(null);
  const ventana = useRef<HTMLDivElement>(null);
  const texto = useRef<HTMLDivElement>(null);
  const [{ lugar, total, dos }, setVista] = useState({ lugar: 0, total: 1, dos: true });
  const navegar = useNavigate();
  /** Por dónde se iba al dejar el pasaje anterior, para que la hoja caiga sobre el nuevo. */
  const pendiente = useRef<{ foto: Foto | null; sentido: Sentido } | null>(null);
  /** Lo primero que se ve: al cambiar el tamaño de la ventana, se sigue leyendo por ahí. */
  const ancla = useRef<Element | null>(null);
  /** Lo que se pidió ver: hasta que se pase la hoja, el libro sigue abierto por ahí. */
  const pedido = useRef<Element | null>(null);

  const medir = () => {
    const v = ventana.current;
    const t = texto.current;
    if (!v || !t) return { paso: 1, total: 1, dos: false };
    const { columnGap, columnCount } = getComputedStyle(t);
    const hueco = Number.parseFloat(columnGap) || 0;
    const paso = v.clientWidth + hueco;
    return {
      paso,
      total: SEGUIDO.matches ? 1 : Math.max(1, Math.ceil((t.scrollWidth + hueco - 4) / paso)),
      dos: columnCount === '2',
    };
  };

  const colocar = (deseado: number) => {
    const v = ventana.current;
    if (!v) return;
    const { paso, total: cuantos, dos: abiertas } = medir();
    const destino = Math.min(cuantos - 1, Math.max(0, deseado));
    // El último pliego puede tener una sola página: el tope deja sitio para verlo entero.
    v.style.setProperty('--tope', `${cuantos * paso - 1}px`);
    v.scrollLeft = destino * paso;
    const { left } = v.getBoundingClientRect();
    ancla.current =
      [...(texto.current?.querySelectorAll('h1, h2, h3, p, li') ?? [])].find(
        (e) => e.getBoundingClientRect().left >= left - 1,
      ) ?? null;
    setVista((antes) =>
      antes.lugar === destino && antes.total === cuantos && antes.dos === abiertas
        ? antes
        : { lugar: destino, total: cuantos, dos: abiertas },
    );
  };

  const lugarDe = (nodo: Element) => {
    const v = ventana.current;
    if (!v) return 0;
    const { left } = nodo.getBoundingClientRect();
    return Math.floor((left - v.getBoundingClientRect().left + v.scrollLeft + 2) / medir().paso);
  };

  /** La página en la que está el libro, la haya movido quien la haya movido. */
  const porDonde = () => Math.round((ventana.current?.scrollLeft ?? 0) / medir().paso);

  const fotografiarAhora = (sentido: Sentido) =>
    vuelo && paginas.current && !estaQuieto() && !SEGUIDO.matches
      ? vuelo.fotografiar(paginas.current, sentido, medir().dos)
      : null;

  const alVecino = (sentido: Sentido) => {
    pendiente.current = { foto: fotografiarAhora(sentido), sentido };
  };

  const pasar = (sentido: Sentido) => {
    pedido.current = null;
    const destino = lugar + sentido;
    if (destino < 0 || destino >= total) {
      const vecino = sentido === 1 ? siguiente : anterior;
      if (!vecino) return;
      alVecino(sentido);
      navegar(vecino.ruta, { state: { pasando: true }, preventScrollReset: true });
      return;
    }
    const foto = fotografiarAhora(sentido);
    colocar(destino);
    if (foto && paginas.current) vuelo?.volar(paginas.current, foto);
  };

  // Lo que escuchan los avisos del navegador es siempre lo último.
  const actual = useRef({ pasar, colocar, lugarDe, porDonde });
  useLayoutEffect(() => {
    actual.current = { pasar, colocar, lugarDe, porDonde };
  });

  const abrirPor = useCallback((nodo: Element) => {
    if (SEGUIDO.matches) return nodo.scrollIntoView({ block: 'center' });
    pedido.current = nodo;
    actual.current.colocar(actual.current.lugarDe(nodo));
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: solo al cambiar lo que se lee.
  useLayoutEffect(() => {
    const viene = pendiente.current;
    pendiente.current = null;
    pedido.current = null;
    actual.current.colocar(viene?.sentido === -1 ? Number.POSITIVE_INFINITY : 0);
    if (viene?.foto && paginas.current) vuelo?.volar(paginas.current, viene.foto);
  }, [clave]);

  useEffect(() => {
    const v = ventana.current;
    const t = texto.current;
    const p = paginas.current;
    if (!v || !t || !p) return;
    import('../hojear.ts').then(
      (m) => {
        vuelo = m;
      },
      () => null,
    );
    const control = new AbortController();
    const { signal } = control;
    const seguir = () => {
      const current = pedido.current ?? ancla.current;
      const donde = current?.isConnected ? actual.current.lugarDe(current) : 0;
      actual.current.colocar(donde);
    };
    const tamano = new ResizeObserver(seguir);
    tamano.observe(v);
    // Un comentario o un subrayado alargan el texto: cambian las páginas, no por dónde se va.
    const cambios = new MutationObserver(() =>
      pedido.current ? seguir() : actual.current.colocar(actual.current.porDonde()),
    );
    cambios.observe(t, { childList: true, subtree: true, characterData: true });
    document.fonts.ready.then(() => !signal.aborted && seguir());
    // Cada letra que llega tarde mueve los renglones, y con ellos las páginas.
    document.fonts.addEventListener('loadingdone', seguir, { signal });
    SEGUIDO.addEventListener('change', seguir, { signal });

    // Al buscar en la página o avanzar con el tabulador, el navegador se mueve solo: se abre por ahí.
    v.addEventListener(
      'focusin',
      (e) => {
        pedido.current = null;
        if (e.target instanceof Element) actual.current.colocar(actual.current.lugarDe(e.target));
      },
      { signal },
    );
    v.addEventListener('scrollend', () => actual.current.colocar(actual.current.porDonde()), {
      signal,
    });

    window.addEventListener(
      'keydown',
      (e) => {
        if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        if (e.target instanceof Element && e.target.closest('input, textarea, select, dialog'))
          return;
        // Si hay varios libros en la página, se hojea el que se está mirando.
        const { top, bottom } = p.getBoundingClientRect();
        const centro = window.innerHeight / 2;
        if (top > centro || bottom < centro) return;
        actual.current.pasar(e.key === 'ArrowRight' ? 1 : -1);
      },
      { signal },
    );
    // El margen de fuera, como quien va a pasar la hoja.
    p.addEventListener(
      'click',
      (e) => {
        if (e.target !== p) return;
        const { left, width } = p.getBoundingClientRect();
        actual.current.pasar(e.clientX > left + width / 2 ? 1 : -1);
      },
      { signal },
    );
    let dedo: { x: number; y: number } | null = null;
    p.addEventListener(
      'pointerdown',
      (e) => {
        dedo = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY };
      },
      { signal },
    );
    p.addEventListener(
      'pointerup',
      (e) => {
        if (!dedo || !getSelection()?.isCollapsed) return;
        const [dx, dy] = [e.clientX - dedo.x, e.clientY - dedo.y];
        dedo = null;
        if (Math.abs(dx) > DESLIZ && Math.abs(dx) > 2 * Math.abs(dy))
          actual.current.pasar(dx < 0 ? 1 : -1);
      },
      { signal },
    );
    return () => {
      control.abort();
      tamano.disconnect();
      cambios.disconnect();
    };
  }, []);

  const ultima = lugar === total - 1;
  return (
    <div className="libro" style={{ '--leido': avance } as CSSProperties}>
      <div className="libro-paginas" ref={paginas}>
        <div className="libro-ventana" ref={ventana}>
          <div className="libro-texto" ref={texto}>
            <AbrirPor value={abrirPor}>{children}</AbrirPor>
          </div>
        </div>
      </div>
      <nav className="pasar" aria-label={rotulo}>
        <span>
          {anterior && (
            <Link
              to={anterior.ruta}
              state={{ pasando: true }}
              preventScrollReset
              onClick={() => alVecino(-1)}
            >
              <Icono nombre="anterior" /> {anterior.texto}
            </Link>
          )}
        </span>
        {/* Con el texto seguido no hay páginas que pasar. */}
        <span className="folio-del-libro" hidden={total === 1}>
          <button
            type="button"
            className="boton-redondo"
            aria-label="Página anterior"
            disabled={lugar === 0 && !anterior}
            onClick={() => pasar(-1)}
          >
            <Icono nombre="anterior" />
          </button>
          <span role="status">{folio(lugar, total, dos)}</span>
          <button
            type="button"
            className="boton-redondo"
            aria-label="Página siguiente"
            disabled={ultima && !siguiente}
            onClick={() => pasar(1)}
          >
            <Icono nombre="siguiente" />
          </button>
        </span>
        <span>
          {siguiente && (
            <Link
              to={siguiente.ruta}
              state={{ pasando: true }}
              preventScrollReset
              onClick={() => alVecino(1)}
            >
              {siguiente.texto} <Icono nombre="siguiente" />
            </Link>
          )}
        </span>
      </nav>
    </div>
  );
}

const folio = (lugar: number, total: number, dos: boolean) =>
  dos ? `Páginas ${2 * lugar + 1}-${2 * lugar + 2} de ${2 * total}` : `${lugar + 1} de ${total}`;
