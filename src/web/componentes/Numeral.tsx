import { type CSSProperties, useId, useState } from 'react';
import { Link } from 'react-router';
import { PARTES } from '../../dominio/catecismo.ts';
import type { NumeralVista } from '../consultas.ts';
import { borrarApunte, useCuaderno } from '../cuaderno.ts';
import { comentando } from '../pasaje.ts';
import { Acciones } from './Acciones.tsx';
import { Borrar } from './Borrar.tsx';
import { Imagenes } from './Imagenes.tsx';
import { Previo, TextoDeNumeral } from './TextoDeNumeral.tsx';

/** A partir de aquí el numeral se muestra plegado en una lista de resultados. */
const LARGO = 480;

/** Cada parte del Catecismo tiene un color, el mismo en toda la aplicación. */
export const colorDeParte = (parte: number) =>
  ({ '--parte': `var(--parte-${parte})` }) as CSSProperties;

/** Lugar del numeral en el libro, con el dato más cercano que tenga. */
export const lugarDe = ({ epigrafe, titulo }: Pick<NumeralVista, 'epigrafe' | 'titulo'>) =>
  epigrafe && epigrafe !== 'Resumen' ? epigrafe : titulo;

function corteDe(texto: string) {
  const corte = texto.lastIndexOf(' ', LARGO);
  return corte > 0 ? corte : LARGO;
}

interface Props {
  numeral: NumeralVista;
  /** Las palabras buscadas, para resaltarlas. */
  consulta?: string;
  /** En una lista, los numerales largos empiezan plegados y la cifra lleva a leerlos. */
  plegable?: boolean;
  nivel?: 'h2' | 'h3';
  /** Cuánto dice de su lugar en el libro: menos si la página ya lo cuenta. */
  lugar?: 'entero' | 'parte' | 'nada';
}

export function Numeral({
  numeral,
  consulta,
  plegable = false,
  nivel: Titulo = 'h3',
  lugar = 'entero',
}: Props) {
  const [abierto, setAbierto] = useState(false);
  const rotulo = useId();
  const { numero, texto, previo, pagina } = numeral;
  const plegado = plegable && !abierto && (texto?.length ?? 0) > LARGO + 80;

  return (
    <article className="numeral" aria-labelledby={rotulo} style={colorDeParte(numeral.parte)}>
      {!plegable && previo && <Previo texto={previo} />}
      <Titulo id={rotulo}>
        <span className="numeral-cifra">
          {plegable ? (
            <Link to={`/catecismo/${numero}`} viewTransition>
              {numero}
            </Link>
          ) : (
            numero
          )}
        </span>
        {lugar !== 'nada' && (
          <span className="numeral-lugar">
            {lugar === 'entero' && `${lugarDe(numeral)} · `}
            <small>{PARTES[numeral.parte]}</small>
          </span>
        )}
      </Titulo>
      <div className="numeral-texto" data-plegado={plegado || undefined}>
        <TextoDeNumeral
          numeral={numeral}
          consulta={consulta}
          hasta={plegado && texto ? corteDe(texto) : undefined}
        />
        {plegado && (
          <button type="button" className="enlace" onClick={() => setAbierto(true)}>
            Leer completo
          </button>
        )}
        <Comentarios numeral={numeral} />
        {texto !== null && !plegado && (
          <div className="numeral-acciones">
            <Acciones pasaje={{ numero, cita: texto, inicio: 0, pagina }} entero />
          </div>
        )}
      </div>
    </article>
  );
}

function Comentarios({ numeral: { numero, pagina } }: { numeral: NumeralVista }) {
  const { apuntes } = useCuaderno();
  const suyos = apuntes.filter((a) => a.numero === numero && (a.texto || a.imagenes.length));
  if (suyos.length === 0) return null;
  return (
    <ul className="comentarios" aria-label={`Tus comentarios sobre el numeral ${numero}`}>
      {suyos.map(({ id, cita, inicio, texto, imagenes }) => (
        <li key={id}>
          {texto && (
            <p
              data-origen={`Comentario al numeral ${numero} del Catecismo`}
              data-del-numeral={numero}
            >
              {texto}
            </p>
          )}
          <Imagenes imagenes={imagenes} />
          <button
            type="button"
            className="enlace"
            onClick={() =>
              comentando.poner({
                numero,
                cita: cita ?? '',
                inicio: inicio ?? 0,
                pagina,
                apunte: id,
              })
            }
          >
            Cambiar
          </button>
          <Borrar alBorrar={() => borrarApunte(id)} />
        </li>
      ))}
    </ul>
  );
}
