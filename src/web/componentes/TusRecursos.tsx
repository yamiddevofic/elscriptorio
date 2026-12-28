import { Link } from 'react-router';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';
import { useRecursos } from '../recursos.ts';
import { EnlacesDeRecursos } from './EnlacesDeRecursos.tsx';

/** En la Biblioteca basta con lo último: todo lo demás está en su página. */
const A_LA_VISTA = 4;

export function TusRecursos() {
  const { recursos = [] } = useRecursos();
  return (
    <section className="tus-recursos">
      <header>
        <h2>Tus recursos</h2>
        <p className="nota">
          El libro que estás leyendo, un artículo, una charla que te gustó. Guárdalos aquí y súmalos
          a tus conversaciones con {NOMBRE_AGENTE}.
        </p>
      </header>
      <div>
        {recursos.length > 0 && <EnlacesDeRecursos recursos={recursos.slice(0, A_LA_VISTA)} />}
        <Link to="/biblioteca/recursos" viewTransition>
          {recursos.length > A_LA_VISTA
            ? `Ver los ${recursos.length} recursos`
            : recursos.length > 0
              ? 'Añadir o editar recursos'
              : 'Añadir un recurso'}
        </Link>
      </div>
    </section>
  );
}
