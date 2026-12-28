import { type FormEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';
import { tramo } from '../../dominio/cita.ts';
import { seccionDeRuta } from '../../dominio/contexto-pagina.ts';
import { interpretar, MAX_TEXTO } from '../../dominio/intencion.ts';
import { cliente } from '../cliente.ts';
import { DESTINO, type DestinoVista, SUGERENCIAS, type SugerenciaVista } from '../consultas.ts';
import { useCuaderno } from '../cuaderno.ts';
import { empezarDeNuevo, enviar, type Visita, visitaActual } from '../estudio.ts';
import { useNombreIaPropia } from '../ia-propia.ts';
import { crearInvestigacion } from '../investigaciones.ts';
import { destinoDe } from '../mensajes-ia.ts';
import { type Hallazgo, orientarAhora, useOrientacion } from '../orientacion.ts';
import { entrarAlLibro } from '../umbral.ts';
import { Directa, lugarDe, rutaDe, yaMostrada } from './Directa.tsx';

/** En la portada se ofrecen pocas, para que lo que sigue quede a la vista. */
const SUGERENCIAS_EN_PORTADA = 4;
/** Con la respuesta ya a la vista, las demás solo acompañan. */
const CON_RESPUESTA = 2;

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
  const hallazgo = useOrientacion(consulta, mostrar);
  const vigente = hallazgo?.consulta === consulta;
  /** Qué hará Intro. Mientras no se sepa, lo que dicen las palabras. */
  const decidido = vigente
    ? hallazgo.destino
    : intencion.tipo === 'pregunta'
      ? 'antonio'
      : 'resultados';
  const responde = hallazgo?.destino === 'texto';
  const ofrecidas = sugerencias
    .filter((s) => !responde || !yaMostrada(hallazgo, s.ruta))
    .slice(0, responde ? CON_RESPUESTA : undefined);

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

  /** Desde la portada se llega entrando en el libro. */
  const irA = async (ruta: string, visita?: Visita) => {
    setAbierta(false);
    campo.current?.blur();
    const entro = pathname === '/' && (await entrarAlLibro());
    setTexto('');
    navegar(ruta, { viewTransition: !entro, state: visita });
  };
  const abrirHallazgo = (h: Hallazgo) => irA(rutaDe(h));
  const mandar = (modo: 'consulta' | 'pregunta') => {
    if (!consulta) return campo.current?.focus();
    if (intencion.tipo === 'numeral' && modo === 'consulta') {
      return irA(`/catecismo/${tramo(intencion.desde, intencion.hasta)}`);
    }
    if (pathname !== '/estudio') empezarDeNuevo();
    // La respuesta se va buscando mientras se entra en el libro.
    enviar(consulta, modo, seccionDeRuta(pathname));
    if (pathname !== '/estudio') return irA('/estudio', visitaActual());
    // Cada consulta es una parada: con las flechas se vuelve a la anterior.
    navegar('/estudio', { state: visitaActual(), preventScrollReset: true });
    setTexto('');
    setAbierta(false);
  };
  /** Intro y la lupa: el texto si responde, Antonio si hay que explicar, o la lista. */
  const decidir = async () => {
    if (!consulta || intencion.tipo === 'numeral') return mandar('consulta');
    const h = vigente ? hallazgo : await orientarAhora(consulta);
    if (campo.current?.value.trim() !== consulta) return;
    if (h.destino === 'texto') return abrirHallazgo(h);
    mandar(h.destino === 'antonio' ? 'pregunta' : 'consulta');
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
    const elegida = mostrar ? ofrecidas[activa] : undefined;
    if (elegida) irA(elegida.ruta);
    else decidir();
  };
  const alTeclar = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setAbierta(false);
      setActiva(-1);
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && ofrecidas.length && mostrar) {
      e.preventDefault();
      const paso = e.key === 'ArrowDown' ? 1 : -1;
      setActiva((a) =>
        a < 0
          ? paso > 0
            ? 0
            : ofrecidas.length - 1
          : (a + paso + ofrecidas.length) % ofrecidas.length,
      );
    }
  };

  return (
    <search
      className="barra"
      data-portada={portada || undefined}
      style={{ viewTransitionName: pathname === '/' ? 'none' : 'barra' }}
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
        <div className="sugerencias" data-responde={responde || undefined}>
          {hallazgo?.numeral && (
            <Directa
              hallazgo={hallazgo}
              vigente={vigente}
              alAbrir={() => abrirHallazgo(hallazgo)}
            />
          )}
          <p className="solo-lector" role="status">
            {vigente &&
              (decidido === 'texto'
                ? `Intro abre ${lugarDe(hallazgo).replace(/^N/, 'el n')}, que responde a esto.`
                : decidido === 'antonio'
                  ? `Intro se lo pregunta a ${NOMBRE_AGENTE}.`
                  : 'Intro muestra los resultados.')}
          </p>
          <div id={lista} role="listbox" aria-label="Resultados sugeridos">
            {ofrecidas.map((s, i) => (
              <button
                key={s.ruta}
                id={`${lista}-${i}`}
                type="button"
                role="option"
                aria-selected={activa === i}
                tabIndex={-1}
                onClick={() => irA(s.ruta)}
              >
                <span>{s.titulo}</span>
                <small>{s.detalle}</small>
              </button>
            ))}
          </div>
          <div className="sugerencias-acciones">
            {intencion.tipo === 'numeral' && !hallazgo?.numeral && (
              <button type="button" onClick={() => mandar('consulta')}>
                Abrir numeral {intencion.desde}
              </button>
            )}
            <button
              type="button"
              className="preguntar"
              data-intro={decidido === 'antonio' || undefined}
              onClick={() => mandar('pregunta')}
            >
              Preguntar a {NOMBRE_AGENTE}
            </button>
            {destino && (
              <small className="sugerencias-privacidad">{destinoDe(destino, iaPropia)}</small>
            )}
            <button
              type="button"
              data-intro={decidido === 'resultados' || undefined}
              onClick={() => mandar('consulta')}
            >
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
