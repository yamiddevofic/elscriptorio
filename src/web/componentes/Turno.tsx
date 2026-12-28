import { enviar, type Turno as TurnoVista } from '../estudio.ts';
import { Respuesta } from './Respuesta.tsx';
import { Resultados } from './Resultados.tsx';

/** Una pregunta o una búsqueda del estudio, con lo que se obtuvo. */
export function Turno({ turno }: { turno: TurnoVista }) {
  const { texto, tipo, estado } = turno;

  return (
    <section className="turno" aria-labelledby={`turno-${turno.id}`} data-tipo={tipo}>
      <h2 id={`turno-${turno.id}`}>{texto}</h2>
      {estado === 'fallo' ? (
        <div className="aviso" role="alert">
          <p>No hubo respuesta del servidor. Comprueba que esté en marcha.</p>
          <button type="button" onClick={() => enviar(texto, tipo)}>
            Reintentar
          </button>
        </div>
      ) : tipo === 'pregunta' && !turno.sinIa ? (
        <Respuesta turno={turno} />
      ) : (
        <Resultados turno={turno} />
      )}
    </section>
  );
}
