import { enviar, type Turno as TurnoVista } from '../estudio.ts';
import { Respuesta } from './Respuesta.tsx';
import { Resultados } from './Resultados.tsx';

/**
 * Una pregunta o una búsqueda del estudio, con lo que se obtuvo. Lo que se busca se hojea como un
 * libro; lo que responde Antonio se escribe en un pliego que crece con él.
 */
export function Turno({ turno }: { turno: TurnoVista }) {
  const { texto, tipo, estado } = turno;

  const rotulo = <h2 id={`turno-${turno.id}`}>{texto}</h2>;

  return (
    <section className="turno" aria-labelledby={`turno-${turno.id}`} data-tipo={tipo}>
      {estado === 'fallo' ? (
        <div className="pliego">
          {rotulo}
          <div className="aviso" role="alert">
            <p>No hubo respuesta del servidor. Comprueba que esté en marcha.</p>
            <button type="button" onClick={() => enviar(texto, tipo)}>
              Reintentar
            </button>
          </div>
        </div>
      ) : tipo === 'pregunta' && !turno.sinIa ? (
        <div className="pliego">
          {rotulo}
          <Respuesta turno={turno} />
        </div>
      ) : (
        <Resultados turno={turno}>{rotulo}</Resultados>
      )}
    </section>
  );
}
