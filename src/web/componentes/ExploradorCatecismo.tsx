import { type CSSProperties, type ReactNode, useState } from 'react';
import { Link } from 'react-router';

interface Lugar {
  titulo: string;
  detalle?: string;
  ruta: string;
}

export interface Tema extends Lugar {
  color: string;
  dibujo: ReactNode;
}

export interface Parte {
  titulo: string;
  color: string;
  dibujo: ReactNode;
  capitulos: Lugar[];
}

interface Props {
  temas: Tema[];
  /** Qué se abre al elegir un tema. */
  alElegirTema: string;
  partes: Parte[];
  alElegirCapitulo: string;
}

export function Temas({ temas }: { temas: Tema[] }) {
  return (
    <ul className="temas">
      {temas.map(({ titulo, detalle, ruta, color, dibujo }, i) => (
        <li key={titulo} style={{ '--orden': i, '--tema': color } as CSSProperties}>
          <Link to={ruta} viewTransition>
            {dibujo}
            <strong>{titulo}</strong>
            {detalle && <small>{detalle}</small>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Las dos formas de recorrer un catecismo, el actual o uno antiguo: por tema o en su orden. */
export function ExploradorCatecismo({ temas, alElegirTema, partes, alElegirCapitulo }: Props) {
  const [modo, setModo] = useState<'tema' | 'capitulo'>('tema');
  return (
    <>
      <div className="selector-catecismo-contenedor">
        <h2 id="selector-catecismo-titulo">Explora el Catecismo</h2>
        <fieldset className="selector-catecismo" aria-labelledby="selector-catecismo-titulo">
          <legend className="solo-lector">Elige una forma de explorarlo</legend>
          <button type="button" aria-pressed={modo === 'tema'} onClick={() => setModo('tema')}>
            <strong>Por tema</strong>
            <small>Encuentra un asunto concreto</small>
          </button>
          <button
            type="button"
            aria-pressed={modo === 'capitulo'}
            onClick={() => setModo('capitulo')}
          >
            <strong>Por capítulo</strong>
            <small>Sigue el orden del libro</small>
          </button>
        </fieldset>
      </div>
      {modo === 'tema' ? (
        <section className="temas-catecismo" aria-labelledby="temas-catecismo">
          <h2 id="temas-catecismo">Temas del Catecismo</h2>
          <p className="nota">{alElegirTema}</p>
          <Temas temas={temas} />
        </section>
      ) : (
        <section className="capitulos-catecismo" aria-labelledby="capitulos-catecismo">
          <h2 id="capitulos-catecismo">Partes y capítulos</h2>
          <p className="nota">{alElegirCapitulo}</p>
          <div className="partes">
            {partes.map(({ titulo, color, dibujo, capitulos }, i) => (
              <section
                key={titulo}
                aria-labelledby={`parte-${i + 1}`}
                style={{ '--parte': color } as CSSProperties}
              >
                {dibujo}
                <h2 id={`parte-${i + 1}`}>{titulo}</h2>
                <ul>
                  {capitulos.map((c) => (
                    <li key={c.ruta}>
                      <Link to={c.ruta} viewTransition>
                        <span>{c.titulo}</span>
                        {c.detalle && <small>{c.detalle}</small>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
