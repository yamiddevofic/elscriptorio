import { Link } from 'react-router';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';
import { useCuaderno } from '../cuaderno.ts';
import { useLibroAntiguo } from '../usos.ts';
import { Grabado } from './Grabado.tsx';
import { Hallazgos } from './Hallazgos.tsx';

/** Lo que hay debajo de la primera pantalla: qué es y qué se encuentra. */
export function Presentacion() {
  const { disponible } = useCuaderno();
  const libro = useLibroAntiguo();
  return (
    <div className="presentacion">
      <section id="que-es" className="que-es" aria-labelledby="titulo-que-es" data-hoja>
        <h2 id="titulo-que-es">Qué es El Scriptorio</h2>
        <Grabado />
        <div className="que-es-texto">
          <p>
            En los monasterios, el <i lang="la">scriptorium</i> era el lugar donde se copiaban y
            guardaban los libros de la fe. Este espacio recoge ese testigo, pero con un giro: aquí
            los textos no solo se leen, conversan contigo. Explora la tradición católica, sigue el
            hilo de una cita a otra y descubre adónde te lleva esa búsqueda para fortalecer tu
            relación con Dios. Como escribió san Agustín:{' '}
            <em>
              «Nos hiciste, Señor, para ti, y nuestro corazón está inquieto hasta que descanse en
              ti»
            </em>{' '}
            <a
              href="https://www.vatican.va/content/dam/wss/roman_curia/congregations/csaints/documents/rc_con_csaints_doc_20021210_martins-rosto-de-cristo_sp.html"
              target="_blank"
              rel="noreferrer"
            >
              (<em>Confesiones</em>, I, 1)
            </a>
            .
          </p>
          <p>
            Para acompañar tu estudio contarás con {NOMBRE_AGENTE}, un asistente de inteligencia
            artificial pensado para ayudarte a consultar, conectar y profundizar en las fuentes con
            agilidad.{' '}
            {libro
              ? `Aquí responde con el catecismo de ${libro.autor}, de ${libro.anio}, y te muestra su texto tal cual.`
              : `Apoyado en el Catecismo como brújula doctrinal, se complementa con la Biblioteca${disponible ? ' y tus propias notas' : ''}.`}{' '}
            Eso sí: no habla en nombre de la Iglesia ni sustituye a un sacerdote o a un catequista.
          </p>
          <p>
            Úsalo como apoyo en la catequesis, la investigación personal, la lectura en familia o
            tus primeros pasos en la fe. Entra a tu ritmo y empieza por la página que hoy te llame.
          </p>
          <Link to="/acerca" viewTransition>
            Cómo funciona y de dónde sale cada texto
          </Link>
        </div>
      </section>

      <Hallazgos />
    </div>
  );
}
