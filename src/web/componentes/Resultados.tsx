import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from 'urql';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';
import { TOTAL_NUMERALES } from '../../dominio/catecismo.ts';
import { SUGERENCIAS } from '../consultas.ts';
import { enviar, type Turno } from '../estudio.ts';
import { CONFIGURABLE, SIN_IA } from '../mensajes-ia.ts';
import { useLibroAntiguo } from '../usos.ts';
import { AvisosDelEquipo } from './AvisosDelEquipo.tsx';
import { DeTuCuaderno } from './DeTuCuaderno.tsx';
import { Cargando } from './Estados.tsx';
import { Libro } from './Libro.tsx';
import { Numeral } from './Numeral.tsx';
import { AvisoDeEpoca, PasajeAntiguo } from './PasajeAntiguo.tsx';

const PRIMEROS = 6;

interface Props {
  turno: Turno;
  /** El título del turno, que encabeza la primera página. */
  children: ReactNode;
}

/** Numerales encontrados, sin redacción de IA: el libro abierto por ellos. */
export function Resultados({ turno, children }: Props) {
  const { texto, tipo, estado, numerales, sinIa } = turno;
  const libro = useLibroAntiguo();
  const [todos, setTodos] = useState(false);
  const [{ data }] = useQuery({
    query: SUGERENCIAS,
    variables: { consulta: texto },
    pause: tipo !== 'consulta',
  });
  const biblioteca = data?.sugerencias.filter((s) => s.tipo !== 'numeral') ?? [];
  const visibles = todos ? numerales : numerales.slice(0, PRIMEROS);
  const restantes = numerales.length - visibles.length;

  if (estado === 'en-curso')
    return (
      <Libro clave={turno.id} rotulo="Pasar página" avance={0.5}>
        {children}
        <Cargando
          texto={`Buscando «${texto}» en el ${libro ? 'catecismo antiguo' : 'Catecismo'}…`}
        />
      </Libro>
    );

  return (
    <Libro
      clave={turno.id}
      rotulo="Pasar página"
      avance={libro ? 0.5 : (numerales[0]?.numero ?? 0) / TOTAL_NUMERALES}
    >
      {children}
      {sinIa && (
        <p className="nota" role="status">
          {SIN_IA[sinIa] ?? 'La IA no pudo responder.'}{' '}
          {CONFIGURABLE.includes(sinIa) && (
            <Link to="/configuracion" viewTransition>
              Revisar la configuración
            </Link>
          )}
          {numerales.length > 0 &&
            ` Estos son los ${libro ? 'pasajes' : 'numerales'} más cercanos a tu pregunta.`}
        </p>
      )}
      <AvisosDelEquipo turno={turno} />
      {numerales.length === 0 && (
        <p role="status">
          Ningún {libro ? 'pasaje' : 'numeral'} contiene esas palabras. Prueba con un sinónimo o con
          una sola palabra.
        </p>
      )}
      {tipo === 'consulta' && biblioteca.length > 0 && (
        <section className="resultados-biblioteca" aria-label="En la biblioteca">
          <h3>En la biblioteca</h3>
          <ul>
            {biblioteca.map((s) => (
              <li key={s.ruta}>
                <Link to={s.ruta} viewTransition>
                  {s.titulo}
                </Link>{' '}
                <small>· {s.detalle}</small>
              </li>
            ))}
          </ul>
        </section>
      )}
      {visibles.map((n) =>
        n.antiguo ? (
          <section key={n.numero} className="resultado-antiguo">
            <h3>{n.titulo}</h3>
            <PasajeAntiguo numeral={n} consulta={texto} />
          </section>
        ) : (
          <Numeral key={n.numero} numeral={n} consulta={texto} plegable />
        ),
      )}
      {restantes > 0 && (
        <button type="button" onClick={() => setTodos(true)}>
          Ver {restantes} más
        </button>
      )}
      {numerales[0]?.antiguo && <AvisoDeEpoca libro={numerales[0].antiguo.libro} />}
      <DeTuCuaderno texto={texto} />
      {tipo === 'consulta' && (
        <p className="turno-pie">
          <button
            type="button"
            className="enlace"
            onClick={() =>
              enviar(
                libro
                  ? `Explícame qué dice el catecismo de ${libro.autor} sobre «${texto}»`
                  : `Explícame qué enseña el Catecismo sobre «${texto}»`,
                'pregunta',
              )
            }
          >
            Pedir a {NOMBRE_AGENTE} que lo explique
          </button>
        </p>
      )}
    </Libro>
  );
}
