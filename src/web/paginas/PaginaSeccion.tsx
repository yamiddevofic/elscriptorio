import type { CSSProperties } from 'react';
import { Link, NavLink, useParams } from 'react-router';
import { colorDeTema } from '../colores.ts';
import { Cargando, FalloDeCarga } from '../componentes/Estados.tsx';
import { useSecciones } from '../usos.ts';
import { NoEncontrada } from './Avisos.tsx';
import { agrupar } from './Biblioteca.tsx';

export function PaginaSeccion() {
  const { slug = '' } = useParams();
  const { secciones, cargando, error, reintentar } = useSecciones();

  if (error) return <FalloDeCarga alReintentar={reintentar} />;
  if (cargando || !secciones) return <Cargando texto="Buscando la sección…" />;

  const grupos = agrupar(secciones);
  const seccion = grupos.flatMap((g) => g.secciones).find((s) => s.slug === slug);
  if (!seccion) return <NoEncontrada />;

  return (
    <div
      className="hoja con-lateral seccion"
      style={{ '--seccion': colorDeTema(slug) } as CSSProperties}
    >
      <title>{`${seccion.nombre} · El Scriptorio`}</title>
      <article>
        <p className="miga">
          <Link to="/biblioteca" viewTransition>
            Biblioteca
          </Link>
        </p>
        <h1>{seccion.nombre}</h1>
        <p className="entrada">{seccion.resumen}</p>
        <section aria-labelledby="temas">
          <h2 id="temas">Qué reunirá</h2>
          <ul className="anuncio">
            {seccion.temas.map((tema) => (
              <li key={tema}>{tema}</li>
            ))}
          </ul>
          <p className="nota">
            Aún no tiene contenidos publicados. Cada texto aparecerá con su fuente y después de una
            revisión humana.
          </p>
        </section>
      </article>
      <nav className="lateral" aria-label="Secciones de la biblioteca">
        {grupos.map((grupo) => (
          <div key={grupo.nombre}>
            <p>{grupo.nombre}</p>
            {grupo.secciones.map((s) => (
              <NavLink key={s.slug} to={`/biblioteca/${s.slug}`} viewTransition>
                {s.nombre}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
    </div>
  );
}
