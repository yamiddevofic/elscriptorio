import { Link } from 'react-router';
import { useQuery } from 'urql';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';
import { INVESTIGACIONES, NOMBRES_ESTADO } from '../investigaciones.ts';
import { useRecursos } from '../recursos.ts';
import { EnlacesDeRecursos } from './EnlacesDeRecursos.tsx';

/** Lo que la persona investiga: su pregunta, las fuentes que reunió y su conclusión. */
export function TusInvestigaciones() {
  const [{ data }] = useQuery({ query: INVESTIGACIONES, requestPolicy: 'cache-and-network' });
  const investigaciones = data?.investigaciones ?? [];
  const { recursos = [] } = useRecursos();
  const recursosDe = (id: number) => recursos.filter((r) => r.investigacionId === id);
  return (
    <section className="tus-investigaciones">
      <header>
        <h2>Tus investigaciones</h2>
        <p className="nota">
          ¿Qué tema te tiene dando vueltas? Reúne fuentes, crúzalas con tus notas y escribe tu
          conclusión. {NOMBRE_AGENTE} puede citar las que marques como respondidas, siempre como
          tuyas.
        </p>
      </header>
      <div>
        {investigaciones.map(({ id, pregunta, respuesta, fuentes, estado }) => (
          <details key={id}>
            <summary>
              {pregunta} <small>{NOMBRES_ESTADO[estado]}</small>
            </summary>
            <h3>Fuentes</h3>
            {(fuentes.trim() || recursosDe(id).length === 0) && (
              <p>{fuentes.trim() || 'Aún no has anotado ninguna.'}</p>
            )}
            <EnlacesDeRecursos recursos={recursosDe(id)} />
            <h3>Conclusión</h3>
            <p>{respuesta.trim() || 'Aún no la has escrito.'}</p>
          </details>
        ))}
        <Link to="/cuaderno/preguntas" viewTransition>
          {investigaciones.length ? 'Seguir investigando' : 'Empezar una investigación'}
        </Link>
      </div>
    </section>
  );
}
