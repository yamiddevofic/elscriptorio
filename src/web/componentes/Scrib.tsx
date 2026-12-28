import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { useQuery } from 'urql';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';
import { seccionDeRuta } from '../../dominio/contexto-pagina.ts';
import { MAX_TEXTO } from '../../dominio/intencion.ts';
import { DESTINO } from '../consultas.ts';
import { consultarIA, type Turno, useTurnos, vueltasDe } from '../estudio.ts';
import { useGesto } from '../gesto.ts';
import { useNombreIaPropia } from '../ia-propia.ts';
import { destinoDe } from '../mensajes-ia.ts';
import { preguntando } from '../pasaje.ts';
import { useLibroAntiguo } from '../usos.ts';
import { CaraMonje, SenalMonje } from './CaraMonje.tsx';
import { Globo } from './Globo.tsx';
import { MensajeDelChat } from './MensajeDelChat.tsx';
import { TextoAdjunto } from './TextoAdjunto.tsx';

/** Con un fragmento delante no hace falta escribir: enviar sin más pide que lo explique. */
const EXPLICAR = 'Explícame este fragmento';

/** Lo que conviene saber con el chat cerrado: quien espera puede seguir leyendo mientras tanto. */
function avisoDe(turno: Turno | undefined, visto: number): string {
  if (!turno || turno.id === visto || turno.estado === 'detenida') return '';
  if (turno.estado === 'en-curso')
    return turno.avisos.length > 0 ? 'Puede tardar: mira por qué' : '';
  return turno.estado === 'fallo' || turno.sinIa
    ? 'No pude responder: mira por qué'
    : 'Ya tienes tu respuesta';
}

/** El mismo asistente de la biblioteca, disponible sin abandonar la lectura. */
export function Scrib() {
  const { pathname } = useLocation();
  const [abierto, setAbierto] = useState(false);
  const [mostrarDetalles, setMostrarDetalles] = useState(false);
  const [sobreLanzador, setSobreLanzador] = useState(false);
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [pregunta, setPregunta] = useState('');
  const adjunto = preguntando.usar();
  /** El último turno que la persona vio terminado o fallido. */
  const [visto, setVisto] = useState(0);
  const privacidadId = useId();
  const turnosEstudio = useTurnos();
  const cancelar = useRef<(() => void) | null>(null);
  const lanzador = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const entrada = useRef<HTMLTextAreaElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const alFinal = useRef(true);
  const devolverFoco = useRef(false);
  const [{ data, fetching }, reconsultar] = useQuery({
    query: DESTINO,
    requestPolicy: 'network-only',
    pause: !abierto,
  });
  const destino = data?.destino ?? null;
  const iaPropia = useNombreIaPropia();
  const libro = useLibroAntiguo();
  const enCurso = turnos.at(-1)?.estado === 'en-curso';
  const localActivo = turnos.at(-1);
  const turnoActivo =
    localActivo?.estado === 'en-curso'
      ? localActivo
      : [...turnosEstudio]
          .reverse()
          .find((turno) => turno.tipo === 'pregunta' && turno.estado === 'en-curso');
  const respuestaActiva = !!turnoActivo;
  const pendiente = abierto ? '' : avisoDe(localActivo, visto);
  const gesto = useGesto(pathname, turnoActivo, abierto || sobreLanzador);

  useEffect(() => () => cancelar.current?.(), []);
  useEffect(() => {
    if (abierto) entrada.current?.focus({ preventScroll: true });
    else if (devolverFoco.current) {
      lanzador.current?.focus({ preventScroll: true });
      devolverFoco.current = false;
    }
  }, [abierto]);
  useEffect(() => {
    if (abierto && localActivo && localActivo.estado !== 'en-curso') setVisto(localActivo.id);
  }, [abierto, localActivo]);
  // «Preguntar» sobre un fragmento abre el chat aquí mismo, sin salir de la lectura.
  useEffect(() => {
    if (!adjunto) return;
    setAbierto(true);
    entrada.current?.focus({ preventScroll: true });
  }, [adjunto]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: cada fragmento recibido puede desplazar la lista.
  useEffect(() => {
    if (abierto && alFinal.current && lista.current) {
      lista.current.scrollTop = lista.current.scrollHeight;
    }
  }, [abierto, turnos]);
  useEffect(() => {
    if (!abierto) return;
    const escapar = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      devolverFoco.current = true;
      setAbierto(false);
    };
    document.addEventListener('keydown', escapar);
    return () => document.removeEventListener('keydown', escapar);
  }, [abierto]);
  useEffect(() => {
    if (!abierto) return;
    const cerrarFuera = (evento: PointerEvent) => {
      const destino = evento.target;
      if (
        destino instanceof Element &&
        // Compartir se abre desde el chat, en su propia barra y ventana: usarlas no lo cierra.
        (panel.current?.contains(destino) ||
          lanzador.current?.contains(destino) ||
          destino.closest('dialog, .flotante'))
      )
        return;
      devolverFoco.current = false;
      setAbierto(false);
    };
    document.addEventListener('pointerdown', cerrarFuera);
    return () => document.removeEventListener('pointerdown', cerrarFuera);
  }, [abierto]);

  const cerrar = () => {
    devolverFoco.current = true;
    setAbierto(false);
  };
  const detener = () => {
    cancelar.current?.();
    cancelar.current = null;
    setTurnos((anteriores) =>
      anteriores.map((t) => (t.estado === 'en-curso' ? { ...t, estado: 'detenida' } : t)),
    );
  };
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const texto = pregunta.trim() || (adjunto ? EXPLICAR : '');
    if (!texto || enCurso || !destino || fetching) return;
    const previas = vueltasDe(turnos);
    alFinal.current = true;
    setPregunta('');
    preguntando.poner(null);
    cancelar.current = consultarIA(
      texto,
      (turno) =>
        setTurnos((anteriores) =>
          anteriores.some((t) => t.id === turno.id)
            ? anteriores.map((t) => (t.id === turno.id ? turno : t))
            : [...anteriores, turno],
        ),
      previas,
      seccionDeRuta(pathname),
      adjunto,
    );
  };

  return (
    <div className="scrib">
      <p className="solo-lector" role="status">
        {pendiente}
      </p>
      <button
        ref={lanzador}
        type="button"
        className="scrib-lanzador"
        aria-label={`Chatea con ${NOMBRE_AGENTE}`}
        aria-busy={respuestaActiva}
        aria-expanded={abierto}
        aria-controls="scrib-panel"
        onClick={() => (abierto ? cerrar() : setAbierto(true))}
        onPointerEnter={() => setSobreLanzador(true)}
        onPointerLeave={() => setSobreLanzador(false)}
        onFocus={() => setSobreLanzador(true)}
        onBlur={() => setSobreLanzador(false)}
      >
        <span className="scrib-cara">
          <CaraMonje gesto={gesto} />
        </span>
        {pathname === '/' && !abierto && !respuestaActiva && !pendiente && <Globo />}
        {pendiente && (
          <span className="scrib-globo scrib-globo-aviso" aria-hidden="true">
            {pendiente}
          </span>
        )}
        {/* En la portada duerme en silencio, para no distraer de la pregunta. */}
        {!(gesto === 'durmiendo' && pathname === '/') && <SenalMonje gesto={gesto} />}
      </button>
      {abierto && (
        <section
          ref={panel}
          id="scrib-panel"
          className="scrib-panel"
          role="dialog"
          aria-labelledby="scrib-titulo"
        >
          <div className="scrib-cabecera">
            <span className="scrib-marca">
              <CaraMonje gesto={gesto} />
            </span>
            <div>
              <h2 id="scrib-titulo">{NOMBRE_AGENTE}</h2>
              <p>Asistente de estudio</p>
            </div>
            <button
              type="button"
              className="scrib-cerrar"
              aria-label="Cerrar chat"
              onClick={cerrar}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <div
            className="scrib-mensajes"
            ref={lista}
            onScroll={(e) => {
              const el = e.currentTarget;
              alFinal.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
            }}
          >
            {turnos.length === 0 && (
              <p className="scrib-saludo">
                Hola, soy {NOMBRE_AGENTE}. Pregúntame lo que te dé curiosidad:{' '}
                {libro
                  ? `respondo con el catecismo de ${libro.autor}, de ${libro.anio}, y te muestro su texto tal cual.`
                  : `respondo con el Catecismo y lo completo con la Biblioteca${destino?.conCuaderno ? ' y con tus notas' : ''}.`}
              </p>
            )}
            {turnos.map((turno) => (
              <MensajeDelChat
                key={turno.id}
                turno={turno}
                alAbrirFuente={() => setAbierto(false)}
              />
            ))}
          </div>
          <form className="scrib-formulario" onSubmit={enviar}>
            <div className="scrib-privacidad">
              {destino ? (
                <>
                  {/* En público la persona debe saberlo antes de escribir, sin tener que buscarlo. */}
                  {!destino.publico && (
                    <button
                      type="button"
                      className="enlace"
                      aria-expanded={mostrarDetalles}
                      aria-controls={privacidadId}
                      onClick={() => setMostrarDetalles((abierto) => !abierto)}
                    >
                      {mostrarDetalles ? 'Ocultar detalles' : 'Privacidad y contexto'}
                    </button>
                  )}
                  <p
                    id={privacidadId}
                    className="scrib-detalles"
                    hidden={!mostrarDetalles && !destino.publico}
                  >
                    {destinoDe(destino, iaPropia)}
                    {!destino.publico &&
                      ' La conversación puede guardarse en tu cuaderno si está habilitado.'}
                    {turnos.length > 0 &&
                      ' Las preguntas anteriores acompañan tu próxima consulta.'}
                  </p>
                </>
              ) : (
                <>
                  <p>
                    {fetching
                      ? 'Consultando la conexión con la IA…'
                      : 'No se pudo consultar la conexión con la IA.'}
                  </p>
                  {!fetching && (
                    <button
                      type="button"
                      className="enlace"
                      onClick={() => reconsultar({ requestPolicy: 'network-only' })}
                    >
                      Reintentar
                    </button>
                  )}
                </>
              )}
            </div>
            {adjunto && (
              <div className="scrib-adjunto">
                <TextoAdjunto adjunto={adjunto}>
                  {destino && !destino.local && <p>Se envía junto con tu pregunta.</p>}
                </TextoAdjunto>
                <button
                  type="button"
                  className="scrib-cerrar"
                  aria-label="Quitar el fragmento"
                  onClick={() => {
                    preguntando.poner(null);
                    entrada.current?.focus();
                  }}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="m6 6 12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
            )}
            <label className="solo-lector" htmlFor="scrib-pregunta">
              Pregunta a {NOMBRE_AGENTE}
            </label>
            <textarea
              id="scrib-pregunta"
              ref={entrada}
              rows={2}
              maxLength={MAX_TEXTO}
              placeholder={
                adjunto
                  ? 'Pregunta algo, o envía para que lo explique'
                  : `Pregúntale a ${NOMBRE_AGENTE}…`
              }
              value={pregunta}
              onChange={(e) => setPregunta(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
            />
            <div className="scrib-acciones">
              {turnos.length > 0 && (
                <button
                  type="button"
                  className="enlace"
                  onClick={() => {
                    detener();
                    setTurnos([]);
                    preguntando.poner(null);
                    alFinal.current = true;
                    entrada.current?.focus();
                  }}
                >
                  Nuevo chat
                </button>
              )}
              {enCurso ? (
                <button type="button" className="scrib-enviar" onClick={detener}>
                  Detener
                </button>
              ) : (
                <button
                  type="submit"
                  className="scrib-enviar"
                  disabled={!(pregunta.trim() || adjunto) || !destino || fetching}
                >
                  Enviar
                </button>
              )}
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
