import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useNavigate, useParams } from 'react-router';
import { useQuery } from 'urql';
import { adjuntar } from '../../../dominio/adjunto.ts';
import { NOMBRE_AGENTE } from '../../../dominio/agente.ts';
import { sinMarcas } from '../../../dominio/escrito.ts';
import { descargar } from '../../compartir.ts';
import { Borrar } from '../../componentes/Borrar.tsx';
import { Cargando } from '../../componentes/Estados.tsx';
import {
  BORRAR_ENSAYO,
  CAMBIAR_ENSAYO,
  clienteCuaderno,
  ENSAYO,
  type EnsayoVista,
} from '../../consultas-cuaderno.ts';
import { compartiendo, preguntando } from '../../pasaje.ts';
import { NoEncontrada } from '../Avisos.tsx';
import { Apoyos } from './Apoyos.tsx';
import { Escrito } from './Escrito.tsx';

const REPOSO = 800;
const MAX_CUERPO = 100_000;

export function PaginaEnsayo() {
  const id = Number(useParams().id);
  const valido = Number.isSafeInteger(id) && id > 0;
  const [{ data, fetching }] = useQuery({
    query: ENSAYO,
    variables: { id },
    requestPolicy: 'network-only',
    pause: !valido,
  });
  if (valido && fetching) return <Cargando texto="Abriendo el ensayo…" />;
  if (!data?.ensayo) return <NoEncontrada />;
  return <Editor key={id} ensayo={data.ensayo} />;
}

type Estado = 'guardado' | 'pendiente' | 'fallo';

const ESTADOS: Record<Estado, string> = {
  guardado: 'Guardado',
  pendiente: 'Guardando…',
  fallo: 'Sin guardar: no hubo respuesta del servidor',
};

/** Guarda solo, poco después de dejar de escribir y al salir de la página. */
function useGuardado({ id, titulo, cuerpo }: EnsayoVista): [Estado, () => void] {
  const actual = useRef({ titulo, cuerpo });
  const guardado = useRef({ titulo, cuerpo });
  const [estado, setEstado] = useState<Estado>('guardado');
  actual.current = { titulo, cuerpo };

  const guardar = useCallback(async () => {
    const enviado = actual.current;
    const previo = guardado.current;
    if (enviado.titulo === previo.titulo && enviado.cuerpo === previo.cuerpo) return;
    guardado.current = enviado;
    const titulo = enviado.titulo.trim() || 'Ensayo sin título';
    const { error } = await clienteCuaderno
      .mutation(CAMBIAR_ENSAYO, { id, titulo, cuerpo: enviado.cuerpo })
      .toPromise();
    if (error) {
      guardado.current = previo;
      setEstado('fallo');
    } else if (
      actual.current.titulo === enviado.titulo &&
      actual.current.cuerpo === enviado.cuerpo
    ) {
      setEstado('guardado');
    }
  }, [id]);

  useEffect(() => {
    const previo = guardado.current;
    if (titulo === previo.titulo && cuerpo === previo.cuerpo) return;
    setEstado('pendiente');
    const reloj = setTimeout(guardar, REPOSO);
    return () => clearTimeout(reloj);
  }, [titulo, cuerpo, guardar]);

  useEffect(() => {
    const alOcultar = () => {
      if (document.visibilityState === 'hidden') guardar();
    };
    document.addEventListener('visibilitychange', alOcultar);
    return () => {
      document.removeEventListener('visibilitychange', alOcultar);
      guardar();
    };
  }, [guardar]);

  useEffect(() => {
    if (estado === 'guardado') return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [estado]);

  return [estado, guardar];
}

function Editor({ ensayo }: { ensayo: EnsayoVista }) {
  const { id } = ensayo;
  const [titulo, setTitulo] = useState(ensayo.titulo);
  const [cuerpo, setCuerpo] = useState(ensayo.cuerpo);
  const [vista, setVista] = useState(false);
  const [estado, guardar] = useGuardado({ ...ensayo, titulo, cuerpo });
  const [falloAlBorrar, setFalloAlBorrar] = useState(false);
  const campo = useRef<HTMLTextAreaElement>(null);
  const cursor = useRef(ensayo.cuerpo.length);
  const navegar = useNavigate();

  const parrafo = () => {
    const antes = cuerpo.lastIndexOf('\n', cursor.current - 1) + 1;
    const fin = cuerpo.indexOf('\n', cursor.current);
    return (
      cuerpo.slice(antes, fin < 0 ? undefined : fin) || (cuerpo.trim().split('\n').at(-1) ?? '')
    );
  };

  /** Una referencia va seguida; una cita o un texto, en su propio párrafo. */
  const insertar = (texto: string) => {
    if (vista) flushSync(() => setVista(false));
    const nodo = campo.current;
    if (!nodo) return;
    const antes = cuerpo.slice(0, cursor.current);
    const seguido = texto.startsWith('(CEC ');
    const margen = seguido
      ? /\s$|^$/.test(antes)
        ? ''
        : ' '
      : antes.trim()
        ? '\n\n'.slice(antes.match(/\n{0,2}$/)?.[0].length ?? 0)
        : '';
    const nuevo = `${margen}${texto}${seguido ? '' : '\n\n'}`;
    nodo.focus();
    nodo.setSelectionRange(cursor.current, cursor.current);
    // Es la única forma de que la persona pueda deshacer la inserción con el teclado.
    if (!document.execCommand('insertText', false, nuevo)) {
      setCuerpo(antes + nuevo + cuerpo.slice(cursor.current));
      cursor.current += nuevo.length;
    }
  };

  const origen = `Ensayo «${titulo || 'Ensayo sin título'}»`;

  /** Lo seleccionado al escribir; si no hay nada, el párrafo donde está el cursor. */
  const preguntar = () => {
    const nodo = campo.current;
    const elegido = nodo ? cuerpo.slice(nodo.selectionStart, nodo.selectionEnd).trim() : '';
    const texto = sinMarcas(elegido || parrafo());
    if (texto.trim()) preguntando.poner(adjuntar(origen, texto));
  };

  const imprimir = () => {
    flushSync(() => setVista(true));
    window.print();
  };

  const borrar = async () => {
    const { error } = await clienteCuaderno.mutation(BORRAR_ENSAYO, { id }).toPromise();
    if (error) setFalloAlBorrar(true);
    else navegar('/cuaderno/ensayos', { replace: true });
  };

  return (
    <div className="hoja ensayo">
      <title>{`${titulo || 'Ensayo'} · El Scriptorio`}</title>
      <div className="ensayo-barra">
        <p className="miga">
          <Link to="/cuaderno/ensayos">Ensayos</Link>
          <span role="status">{ESTADOS[estado]}</span>
          {estado === 'fallo' && (
            <button type="button" className="enlace" onClick={guardar}>
              Reintentar
            </button>
          )}
        </p>
        <div className="opciones">
          <button type="button" aria-pressed={vista} onClick={() => setVista(!vista)}>
            {vista ? 'Seguir escribiendo' : 'Ver cómo queda'}
          </button>
          <button type="button" disabled={!cuerpo.trim()} onClick={preguntar}>
            Preguntar a {NOMBRE_AGENTE}
          </button>
          <button
            type="button"
            onClick={() =>
              compartiendo.poner({
                titulo,
                texto: `${titulo}\n\n${sinMarcas(cuerpo)}`,
                referencia: 'Ensayo personal. CEC: Catecismo de la Iglesia Católica',
                url: null,
              })
            }
          >
            Compartir
          </button>
          <button
            type="button"
            onClick={() =>
              descargar(
                new Blob([`# ${titulo}\n\n${cuerpo}`], { type: 'text/markdown' }),
                `${titulo.replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'ensayo'}.md`,
              )
            }
          >
            Descargar
          </button>
          <button type="button" onClick={imprimir}>
            Imprimir o PDF
          </button>
          <Borrar confirmar="Sí, borrar el ensayo" alBorrar={borrar} />
        </div>
        {falloAlBorrar && <p role="alert">No se pudo borrar. Inténtalo de nuevo.</p>}
      </div>
      <div className="ensayo-hoja">
        {vista ? (
          <div data-origen={origen}>
            <Escrito titulo={titulo} cuerpo={cuerpo} />
          </div>
        ) : (
          <>
            <h1 className="solo-lector">{titulo || 'Ensayo sin título'}</h1>
            <input
              className="ensayo-titulo"
              value={titulo}
              maxLength={200}
              aria-label="Título del ensayo"
              placeholder="Título"
              onChange={(e) => setTitulo(e.target.value)}
            />
            <textarea
              ref={campo}
              className="ensayo-cuerpo"
              value={cuerpo}
              maxLength={MAX_CUERPO}
              aria-label="Texto del ensayo"
              placeholder="Empieza a escribir"
              onSelect={(e) => {
                cursor.current = e.currentTarget.selectionEnd;
              }}
              onChange={(e) => {
                cursor.current = e.currentTarget.selectionEnd;
                setCuerpo(e.target.value);
              }}
            />
            <p className="nota">
              «# » hace un título, «&gt; » una cita y «- » una lista. *Cursiva*, **negrita** y CEC
              1213 enlaza el numeral.
            </p>
          </>
        )}
      </div>
      <Apoyos parrafo={parrafo} insertar={insertar} />
    </div>
  );
}
