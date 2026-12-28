import { Link } from 'react-router';
import type { MaterialVista } from '../consultas.ts';
import { rutaDe } from '../fuentes.ts';

const CLASES = {
  apunte: 'Apunte',
  ensayo: 'Ensayo',
  investigacion: 'Investigación',
  recurso: 'Recurso',
  termino: 'Diccionario',
  pregunta: 'Preguntaste',
  seccion: 'Biblioteca',
};

/** Lista de cosas propias, cada una con el enlace a su sitio. */
export function Materiales({ materiales }: { materiales: MaterialVista[] }) {
  return (
    <ul className="materiales">
      {materiales.map((m) => (
        <li key={`${m.clase}-${m.id}`}>
          <Link to={rutaDe(m)} viewTransition>
            <small>
              {m.etiqueta && `[${m.etiqueta}] `}
              {m.clase === 'apunte' && m.numero ? m.titulo : CLASES[m.clase]}
            </small>
            <span>{m.clase === 'apunte' || m.clase === 'pregunta' ? m.texto : m.titulo}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
