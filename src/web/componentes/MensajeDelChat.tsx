import { Link } from 'react-router';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';
import { citaDe, direccionDeCita } from '../citas.ts';
import { compartirRespuesta } from '../compartir.ts';
import type { Turno } from '../estudio.ts';
import { CONFIGURABLE, esperaDe, SIN_IA } from '../mensajes-ia.ts';
import { compartiendo } from '../pasaje.ts';
import { AvisosDelEquipo } from './AvisosDelEquipo.tsx';
import { DocumentosRelacionados } from './DocumentosRelacionados.tsx';
import { Icono } from './Iconos.tsx';
import { NotasUsadas } from './NotasUsadas.tsx';
import { AvisoDeEpoca, PasajeAntiguo } from './PasajeAntiguo.tsx';
import { Redaccion } from './Redaccion.tsx';
import { TextoAdjunto } from './TextoAdjunto.tsx';

/** Una pregunta del chat y su respuesta. */
export function MensajeDelChat({ turno, alAbrirFuente }: { turno: Turno; alAbrirFuente(): void }) {
  const antiguo = turno.numerales[0]?.antiguo;
  return (
    <article className="scrib-turno">
      <div className="scrib-usuario">
        <span>Tú</span>
        <p>{turno.texto}</p>
        {turno.adjunto && <TextoAdjunto adjunto={turno.adjunto} />}
      </div>
      <div className="scrib-respuesta">
        <strong>{NOMBRE_AGENTE}</strong>
        {turno.estado === 'en-curso' && <p role="status">{esperaDe(turno)}</p>}
        <AvisosDelEquipo turno={turno} />
        <Redaccion
          turno={turno}
          cita={(numero, numeral) => {
            const { cifra, nombre, ruta, referencia } = citaDe(numero, turno.numerales);
            return (
              <Link
                className="scrib-cita"
                data-cita={numero}
                data-referencia={referencia}
                data-pagina={numeral && direccionDeCita(numeral)}
                to={ruta}
                onClick={alAbrirFuente}
                aria-label={`Leer ${nombre}`}
              >
                {cifra}
              </Link>
            );
          }}
        />
        {antiguo && !turno.sinIa && turno.estado === 'lista' && (
          <>
            {turno.numerales.map((n, i) => (
              <details key={n.numero} className="scrib-pasaje">
                <summary>
                  {i + 1}. {n.titulo}
                </summary>
                <PasajeAntiguo numeral={n} />
              </details>
            ))}
            <AvisoDeEpoca libro={antiguo.libro} />
          </>
        )}
        <NotasUsadas materiales={turno.materiales} />
        <DocumentosRelacionados turno={turno} />
        {turno.estado === 'fallo' && (
          <p role="alert">No hubo respuesta del servidor. Intenta de nuevo.</p>
        )}
        {turno.estado === 'detenida' && <p>Respuesta detenida.</p>}
        {turno.sinIa && (
          <>
            <p role="status">{SIN_IA[turno.sinIa] ?? `${NOMBRE_AGENTE} no pudo responder.`}</p>
            {CONFIGURABLE.includes(turno.sinIa) && (
              <Link to="/configuracion" onClick={alAbrirFuente}>
                Revisar configuración
              </Link>
            )}
            {turno.numerales.map((n) => (
              <p key={n.numero}>
                <Link to={citaDe(n.numero, turno.numerales).ruta} onClick={alAbrirFuente}>
                  {n.antiguo ? n.antiguo.libro : `Numeral ${n.numero}`} · {n.titulo}
                </Link>
              </p>
            ))}
          </>
        )}
        {turno.estado === 'lista' && turno.literal && turno.respaldada && (
          <p className="scrib-nota">Frases copiadas de la fuente, sin redacción de IA.</p>
        )}
        {turno.estado === 'lista' && !turno.sinIa && !turno.literal && (
          <p className="scrib-nota">
            {turno.cierre === 'cortada' && 'Respuesta incompleta. '}
            {turno.cierre === 'rechazada' && 'No respondió a esta pregunta. '}
            {turno.cierre === 'completa' && !turno.respaldada && 'Sin citas verificadas. '}
            Respuesta redactada por IA.
          </p>
        )}
        {turno.estado === 'lista' && !turno.sinIa && turno.partes.length > 0 && (
          <button
            type="button"
            className="con-icono scrib-compartir"
            onClick={() => compartiendo.poner(compartirRespuesta(turno))}
          >
            <Icono nombre="compartir" /> Compartir la respuesta
          </button>
        )}
      </div>
    </article>
  );
}
