import { Link } from 'react-router';
import { detalleDe, type RecursoVista, rutaDeRecurso } from '../recursos.ts';

/** Recursos propios, cada uno con el enlace a su ficha. */
export const EnlacesDeRecursos = ({ recursos }: { recursos: RecursoVista[] }) => (
  <ul className="enlaces-recursos">
    {recursos.map((r) => (
      <li key={r.id}>
        <Link to={rutaDeRecurso(r.id)} viewTransition>
          {r.titulo}
        </Link>
        <small>{detalleDe(r)}</small>
      </li>
    ))}
  </ul>
);
