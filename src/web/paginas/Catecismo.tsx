import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { tramo } from '../../dominio/cita.ts';
import { MAX_RANGO } from '../../dominio/intencion.ts';
import { Caliz, Corazon, Libro, Vela } from '../componentes/Dibujos.tsx';
import { colorDeParte } from '../componentes/Numeral.tsx';
import { Temas } from '../componentes/Temas.tsx';
import { INDICE } from '../indice.ts';

const DIBUJOS: Record<number, ReactNode> = {
  1: <Libro />,
  2: <Caliz />,
  3: <Corazon />,
  4: <Vela />,
};

/** El índice del libro. Preguntar y buscar se hace desde la portada; leer, desde aquí. */
export function Catecismo() {
  const [modo, setModo] = useState<'tema' | 'capitulo'>('tema');

  return (
    <div className="hoja catecismo en-libro">
      <title>Catecismo · El Scriptorio</title>
      <h1>Catecismo de la Iglesia Católica</h1>
      <p className="entrada">Elige cómo quieres recorrerlo.</p>
      <Link className="enlace estructura-enlace" to="/catecismo/estructura" viewTransition>
        ¿Cómo está organizado? <span>Conoce el prólogo y sus cuatro partes</span>
      </Link>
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
          <p className="nota">Elige un asunto para abrir los numerales relacionados.</p>
          <Temas />
        </section>
      ) : (
        <section className="capitulos-catecismo" aria-labelledby="capitulos-catecismo">
          <h2 id="capitulos-catecismo">Partes y capítulos</h2>
          <p className="nota">Abre un capítulo para leerlo en el orden del Catecismo.</p>
          <div className="partes">
            {INDICE.map(({ parte, titulo, capitulos }) => (
              <section key={parte} aria-labelledby={`parte-${parte}`} style={colorDeParte(parte)}>
                {DIBUJOS[parte]}
                <h2 id={`parte-${parte}`}>{titulo}</h2>
                <ul>
                  {capitulos.map((c) => (
                    <li key={c.desde}>
                      <Link
                        to={`/catecismo/${tramo(c.desde, Math.min(c.hasta, c.desde + MAX_RANGO - 1))}`}
                        viewTransition
                      >
                        <span>{c.titulo}</span>
                        <small>
                          {c.desde}–{c.hasta}
                        </small>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
