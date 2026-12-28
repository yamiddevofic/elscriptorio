import { type FormEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';
import { tramo } from '../../dominio/cita.ts';
import { seccionDeRuta } from '../../dominio/contexto-pagina.ts';
import { interpretar, MAX_TEXTO } from '../../dominio/intencion.ts';
import { cliente } from '../cliente.ts';
import { DESTINO, type DestinoVista, SUGERENCIAS, type SugerenciaVista } from '../consultas.ts';
import { useCuaderno } from '../cuaderno.ts';
import { empezarDeNuevo, enviar } from '../estudio.ts';
import { useNombreIaPropia } from '../ia-propia.ts';
import { crearInvestigacion } from '../investigaciones.ts';
import { destinoDe } from '../mensajes-ia.ts';

/** En la portada se ofrecen pocas, para que lo que sigue quede a la vista. */
const SUGERENCIAS_EN_PORTADA = 4;

export function Lupa() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5" />
    </svg>
  );
}

/** Una misma búsqueda en la portada y en la cabecera de las demás páginas. */
export function Barra({ portada = false }: { portada?: boolean }) {
  const { state, key, pathname } = useLocation();
  const navegar = useNavigate();
  const { disponible } = useCuaderno();
  const [texto, setTexto] = useState('');
  const [abierta, setAbierta] = useState(false);
  const [sugerencias, setSugerencias] = useState<SugerenciaVista[]>([]);
  const [activa, setActiva] = useState(-1);
  const [guardada, setGuardada] = useState(false);
  const [fallo, setFallo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [destino, setDestino] = useState<DestinoVista | null>(null);
  const iaPropia = useNombreIaPropia();
  const campo = useRef<HTMLInputElement>(null);
  const lista = useId();
  const consulta = texto.trim();
  const intencion = interpretar(consulta);
  const mostrar = abierta && !!consulta;

  useEffect(() => {
    if (portada && window.matchMedia('(pointer: fine)').matches)
      campo.current?.focus({ preventScroll: true });
  }, [portada]);

  // Un borrador preparado desde la lectura llega sin enviarse.
  // biome-ignore lint/correctness/useExhaustiveDependencies: la clave distingue visitas iguales.
  useEffect(() => {
    setTexto(state?.borrador ?? '');
    setAbierta(!!state?.borrador);
    setGuardada(false);
    setFallo(false);
    if (state?.borrador) campo.current?.focus();
  }, [pathname, state, key]);

  useEffect(() => {
    setActiva(-1);
    setSugerencias([]);
    if (!mostrar || consulta.length < 2 || intencion.tipo === 'numeral') return;
    let vigente = true;
    const reloj = setTimeout(async () => {
      const { data } = await cliente.query(SUGERENCIAS, { consulta }).toPromise();
      const encontradas = data?.sugerencias ?? [];
      if (vigente)
        setSugerencias(portada ? encontradas.slice(0, SUGERENCIAS_EN_PORTADA) : encontradas);
    }, 250);
    return () => {
      vigente = false;
      clearTimeout(reloj);
    };
  }, [consulta, mostrar, intencion.tipo, portada]);

  // En el teléfono la barra sube al empezar a escribir: el teclado taparía las sugerencias.
  useEffect(() => {
    if (!mostrar || !portada || !window.matchMedia('(max-width: 48rem)').matches) return;
    campo.current?.form?.scrollIntoView({ block: 'start' });
  }, [mostrar, portada]);

  useEffect(() => {
    if (!mostrar) return;
    let vigente = true;
    cliente
      .query(DESTINO, {}, { requestPolicy: 'network-only' })
      .toPromise()
      .then(({ data }) => {
        if (vigente) setDestino(data?.destino ?? null);
      });
    return () => {
      vigente = false;
    };
  }, [mostrar]);

  const abrirRuta = (ruta: string) => {
    setAbierta(false);
    setTexto('');
    navegar(ruta, { viewTransition: true });
  };
  const mandar = (modo: 'consulta' | 'pregunta') => {
    if (!consulta) return campo.current?.focus();
    if (intencion.tipo === 'numeral' && modo === 'consulta') {
      return abrirRuta(`/catecismo/${tramo(intencion.desde, intencion.hasta)}`);
    }
    if (pathname !== '/estudio') empezarDeNuevo();
    enviar(consulta, modo, seccionDeRuta(pathname));
    setTexto('');
    setAbierta(false);
    if (pathname !== '/estudio') navegar('/estudio', { viewTransition: true });
  };
  const guardar = async () => {
    if (!consulta || guardando) return;
    setGuardando(true);
    setFallo(false);
    const ok = await crearInvestigacion(consulta);
    setGuardando(false);
    setGuardada(!!ok);
    setFallo(!ok);
    if (ok) setAbierta(false);
  };
  const enviarFormulario = (e: FormEvent) => {
    e.preventDefault();
    const elegida = mostrar ? sugerencias[activa] : undefined;
    if (elegida) abrirRuta(elegida.ruta);
    else mandar('consulta');
  };
  const alTeclar = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setAbierta(false);
      setActiva(-1);
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && sugerencias.length && mostrar) {
      e.preventDefault();
      const paso = e.key === 'ArrowDown' ? 1 : -1;
      setActiva((a) =>
        a < 0
          ? paso > 0
            ? 0
            : sugerencias.length - 1
          : (a + paso + sugerencias.length) % sugerencias.length,
      );
    }
  };

  return (
    <search
      className="barra"
      data-portada={portada || undefined}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setAbierta(false);
      }}
    >
      <form className="campo" onSubmit={enviarFormulario}>
        <input
          ref={campo}
          type="text"
          role="combobox"
          aria-label={
            portada ? 'Busca en El Scriptorio o pregunta a Antonio' : 'Buscar en El Scriptorio'
          }
          aria-autocomplete="list"
          aria-expanded={mostrar}
          aria-controls={lista}
          aria-activedescendant={mostrar && activa >= 0 ? `${lista}-${activa}` : undefined}
          autoComplete="off"
          value={texto}
          maxLength={MAX_TEXTO}
          placeholder={portada ? 'Tema, numeral, documento o pregunta' : 'Buscar en El Scriptorio'}
          enterKeyHint="search"
          onFocus={() => setAbierta(true)}
          onChange={(e) => {
            setTexto(e.target.value);
            setAbierta(true);
            setGuardada(false);
            setFallo(false);
          }}
          onKeyDown={alTeclar}
        />
        <button type="submit" className="lupa" aria-label="Buscar" title="Buscar">
          <Lupa />
        </button>
      </form>
      {mostrar && (
        <div className="sugerencias">
          <div id={lista} role="listbox" aria-label="Resultados sugeridos">
            {sugerencias.map((s, i) => (
              <button
                key={s.ruta}
                id={`${lista}-${i}`}
                type="button"
                role="option"
                aria-selected={activa === i}
                tabIndex={-1}
                onClick={() => abrirRuta(s.ruta)}
              >
                <span>{s.titulo}</span>
                <small>{s.detalle}</small>
              </button>
            ))}
          </div>
          <div className="sugerencias-acciones">
            {intencion.tipo === 'numeral' && (
              <button type="button" onClick={() => mandar('consulta')}>
                Abrir numeral {intencion.desde}
              </button>
            )}
            <button type="button" className="preguntar" onClick={() => mandar('pregunta')}>
              Preguntar a {NOMBRE_AGENTE}
            </button>
            {destino && (
              <small className="sugerencias-privacidad">{destinoDe(destino, iaPropia)}</small>
            )}
            <button type="button" onClick={() => mandar('consulta')}>
              Ver resultados de búsqueda
            </button>
            {disponible && (
              <button type="button" disabled={guardando} onClick={guardar}>
                Guardar como pregunta
              </button>
            )}
          </div>
        </div>
      )}
      {(guardada || fallo) && (
        <p className="barra-estado" role="status">
          {guardada ? (
            <>
              Pregunta guardada. <Link to="/cuaderno/preguntas">Abrir mis preguntas</Link>
            </>
          ) : (
            'No se pudo guardar la pregunta. Inténtalo de nuevo.'
          )}
        </p>
      )}
    </search>
  );
}
