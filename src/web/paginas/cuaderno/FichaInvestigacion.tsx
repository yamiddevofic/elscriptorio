import { type FormEvent, useEffect, useRef, useState } from 'react';
import { NOMBRE_AGENTE } from '../../../dominio/agente.ts';
import { MAX_TEXTO } from '../../../dominio/intencion.ts';
import { ESTADOS_INVESTIGACION, type EstadoInvestigacion } from '../../../dominio/investigacion.ts';
import { AvisosDelEquipo } from '../../componentes/AvisosDelEquipo.tsx';
import { Borrar } from '../../componentes/Borrar.tsx';
import { DocumentosRelacionados } from '../../componentes/DocumentosRelacionados.tsx';
import { NotasUsadas } from '../../componentes/NotasUsadas.tsx';
import type { DestinoVista } from '../../consultas.ts';
import { consultarIA, type Turno } from '../../estudio.ts';
import { comoLinea, complementosDe } from '../../fuentes.ts';
import {
  cambiarInvestigacion,
  type InvestigacionVista,
  NOMBRES_ESTADO,
} from '../../investigaciones.ts';
import { destinoDe, esperaDe, SIN_IA } from '../../mensajes-ia.ts';
import { RecursosDeInvestigacion } from './RecursosDeInvestigacion.tsx';

/** Una investigación: la pregunta, sus fuentes, la conclusión propia y la ayuda de la IA. */
export function FichaInvestigacion({
  investigacion: p,
  destino,
  destacar,
  alGuardar,
  alBorrar,
}: {
  investigacion: InvestigacionVista;
  destino: DestinoVista | null;
  destacar: boolean;
  alGuardar(p: InvestigacionVista): void;
  alBorrar(): void;
}) {
  const [pregunta, setPregunta] = useState(p.pregunta);
  const [respuesta, setRespuesta] = useState(p.respuesta);
  const [fuentes, setFuentes] = useState(p.fuentes);
  const [estado, setEstado] = useState<EstadoInvestigacion>(p.estado);
  const [mensaje, setMensaje] = useState('');
  const [turno, setTurno] = useState<Turno | null>(null);
  const [preguntaIA, setPreguntaIA] = useState('');
  const [usada, setUsada] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const cancelar = useRef<(() => void) | null>(null);
  const detalle = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (destacar && detalle.current) detalle.current.open = true;
  }, [destacar]);
  useEffect(() => () => cancelar.current?.(), []);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setMensaje('');
    setGuardando(true);
    const guardada = await cambiarInvestigacion(p.id, { pregunta, respuesta, fuentes, estado });
    setGuardando(false);
    if (!guardada) return setMensaje('No se pudieron guardar los cambios.');
    alGuardar(guardada);
    setMensaje('Cambios guardados.');
  };
  const consultar = () => {
    if (!pregunta.trim()) return;
    cancelar.current?.();
    setPreguntaIA(pregunta.trim());
    setUsada(false);
    cancelar.current = consultarIA(pregunta.trim(), setTurno);
  };
  const textoIA =
    turno?.partes.map((x) => (x.tipo === 'texto' ? x.texto : ` [CEC ${x.numero}]`)).join('') ?? '';
  const usar = () => {
    if (!textoIA.trim() || !turno) return;
    setRespuesta((previa) => [previa.trim(), textoIA.trim()].filter(Boolean).join('\n\n'));
    const referencias = [
      ...turno.numerales.map((n) => `Catecismo ${n.numero} · ${n.pagina}`),
      ...complementosDe(turno).map(comoLinea),
    ];
    if (referencias.length)
      setFuentes((previa) => [previa.trim(), ...referencias].filter(Boolean).join('\n'));
    setEstado('investigando');
    setUsada(true);
    setMensaje('Borrador añadido. Revísalo y guarda los cambios cuando estés conforme.');
  };

  return (
    <details className="investigacion" ref={detalle}>
      <summary>
        <span>{p.pregunta}</span>
        <small>{NOMBRES_ESTADO[p.estado]}</small>
      </summary>
      <form onSubmit={guardar}>
        <label>
          Pregunta
          <textarea
            value={pregunta}
            maxLength={MAX_TEXTO}
            rows={2}
            required
            onChange={(e) => setPregunta(e.target.value)}
          />
        </label>
        <label>
          Mi respuesta
          <textarea
            value={respuesta}
            maxLength={10000}
            rows={6}
            placeholder="Escribe lo que descubriste con tus propias palabras."
            onChange={(e) => setRespuesta(e.target.value)}
          />
        </label>
        <label>
          Fuentes y referencias
          <textarea
            value={fuentes}
            maxLength={10000}
            rows={3}
            placeholder="Numerales, documentos, enlaces o notas de lectura"
            onChange={(e) => setFuentes(e.target.value)}
          />
        </label>
        <label>
          Estado
          <select value={estado} onChange={(e) => setEstado(e.target.value as EstadoInvestigacion)}>
            {ESTADOS_INVESTIGACION.map((s) => (
              <option key={s} value={s} disabled={s === 'respondida' && !respuesta.trim()}>
                {NOMBRES_ESTADO[s]}
              </option>
            ))}
          </select>
        </label>
        <div className="investigacion-acciones">
          <button
            type="submit"
            disabled={
              guardando || !pregunta.trim() || (estado === 'respondida' && !respuesta.trim())
            }
          >
            Guardar cambios
          </button>
          <Borrar etiqueta={`Borrar pregunta: ${p.pregunta}`} alBorrar={alBorrar} />
        </div>
        {mensaje && (
          <p role="status" className="nota">
            {mensaje}
          </p>
        )}
      </form>
      <RecursosDeInvestigacion investigacionId={p.id} />
      <div className="investigacion-ia">
        <p className="nota">
          {destino ? destinoDe(destino) : 'Comprobando la conexión con la IA…'}
        </p>
        <button
          type="button"
          disabled={!pregunta.trim() || !destino || turno?.estado === 'en-curso'}
          onClick={consultar}
        >
          Investigar con {NOMBRE_AGENTE}
        </button>
        {turno?.estado === 'en-curso' && (
          <button
            type="button"
            className="enlace"
            onClick={() => {
              cancelar.current?.();
              setTurno({ ...turno, estado: 'detenida' });
            }}
          >
            Detener
          </button>
        )}
        {turno && (
          <div aria-live="polite">
            {turno.estado === 'en-curso' && <p>{esperaDe(turno)}</p>}
            <AvisosDelEquipo turno={turno} />
            {(turno.estado === 'fallo' || turno.sinIa) && (
              <p className="nota">
                {SIN_IA[turno.sinIa ?? ''] ?? `${NOMBRE_AGENTE} no pudo responder.`}
              </p>
            )}
            {textoIA && <p className="ficha-texto">{textoIA}</p>}
            {turno.numerales.map((n) => (
              <p key={n.numero} className="nota">
                <a href={`/catecismo/${n.numero}`} target="_blank" rel="noreferrer">
                  Catecismo · numeral {n.numero} ↗
                </a>
              </p>
            ))}
            <DocumentosRelacionados turno={turno} />
            <NotasUsadas materiales={turno.materiales} />
            {turno.estado === 'lista' && !turno.sinIa && textoIA && (
              <>
                <p className="nota">Borrador de IA. Comprueba las fuentes antes de usarlo.</p>
                <button
                  type="button"
                  disabled={
                    usada ||
                    pregunta.trim() !== preguntaIA ||
                    respuesta.length + textoIA.length + 2 > 10000
                  }
                  onClick={usar}
                >
                  Añadir a mi borrador
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </details>
  );
}
