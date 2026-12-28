import { Link } from 'react-router';
import { rutaAntigua } from '../../conocimiento/catecismos-antiguos.ts';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';
import { AUTOR } from '../contacto.ts';
import { useCuaderno } from '../cuaderno.ts';
import { useLibroAntiguo } from '../usos.ts';
import { Emblema } from './Emblema.tsx';
import { Lema } from './Lema.tsx';

/** Pie de la portada: a dónde ir y de quién es cada cosa. */
export function Pie() {
  const { disponible } = useCuaderno();
  const libro = useLibroAntiguo();
  const enlaces = [
    [libro ? rutaAntigua(libro.id) : '/catecismo', 'Catecismo'],
    ['/biblioteca', 'Biblioteca'],
    ...(disponible ? [['/cuaderno', 'Cuaderno']] : []),
    ['/preguntas-frecuentes', 'Preguntas frecuentes'],
    ['/contacto', 'Contacto'],
    ['/acerca', 'Acerca de'],
    ['/configuracion', 'Configuración'],
  ] as [string, string][];

  return (
    <footer className="pie">
      <div className="pie-marca">
        <Emblema />
        <p>
          <Lema />
        </p>
      </div>
      <nav aria-label="Pie de página">
        <ul>
          {enlaces.map(([ruta, nombre]) => (
            <li key={ruta}>
              <Link to={ruta} viewTransition>
                {nombre}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <p className="pie-nota">
        {NOMBRE_AGENTE} es una ayuda para el estudio y puede equivocarse.{' '}
        {libro
          ? `Aquí se apoya en el catecismo de ${libro.autor}, de ${libro.anio}, en dominio público.`
          : 'El texto del Catecismo pertenece a la Libreria Editrice Vaticana.'}
      </p>
      <p className="pie-autor">
        Desarrollado por{' '}
        <a href={AUTOR.url} rel="author">
          {AUTOR.nombre}
        </a>
      </p>
    </footer>
  );
}
