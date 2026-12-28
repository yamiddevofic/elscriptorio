import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router';
import { DOCUMENTOS } from '../../conocimiento/catalogo-fuentes.ts';
import { rutaAntigua } from '../../conocimiento/catecismos-antiguos.ts';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';
import { TOTAL_NUMERALES } from '../../dominio/catecismo.ts';
import { useCuaderno } from '../cuaderno.ts';
import { INDICE } from '../indice.ts';
import { useLibroAntiguo } from '../usos.ts';
import { CaraMonje } from './CaraMonje.tsx';
import { Caliz, Corazon, Libro, Vela } from './Dibujos.tsx';
import { colorDeParte } from './Numeral.tsx';

/** Títulos cortos y de épocas distintas; el resto se ve en la Biblioteca. */
const DE_MUESTRA = [
  'sacrosanctum-concilium',
  'dei-verbum',
  'duodecimum-saeculum',
  'in-unitate-fidei',
];
const muestra = DOCUMENTOS.filter((d) => DE_MUESTRA.includes(d.id));

const cifra = new Intl.NumberFormat('es-CO').format(TOTAL_NUMERALES);

/** «Lo que encontrarás»: cada parte de la aplicación, contada con una muestra. */
export function Hallazgos() {
  const { listo, disponible } = useCuaderno();
  const libro = useLibroAntiguo();
  return (
    <section className="encontraras" aria-labelledby="titulo-encontraras">
      <h2 id="titulo-encontraras">Lo que encontrarás</h2>
      <ul>
        <Hallazgo
          ruta={libro ? rutaAntigua(libro.id) : '/catecismo'}
          titulo="El Catecismo"
          texto={
            libro
              ? `El de ${libro.autor}, de ${libro.anio}, entero y con su texto original, en preguntas y respuestas.`
              : `${cifra} numerales por descubrir. Arranca por el tema que te dé curiosidad.`
          }
          clase="vitrina-partes"
        >
          {[<Libro key={1} />, <Caliz key={2} />, <Corazon key={3} />, <Vela key={4} />].map(
            (dibujo, i) => (
              <span
                key={dibujo.key}
                style={{ ...colorDeParte(i + 1), '--orden': i * 1.5 } as CSSProperties}
              >
                {dibujo}
                <small>{INDICE[i]?.titulo}</small>
              </span>
            ),
          )}
        </Hallazgo>
        <Hallazgo
          ruta="/acerca"
          titulo="Respuestas con sus citas"
          texto={`Conversa con ${NOMBRE_AGENTE} sin pena y revisa en el texto de dónde sale lo que dice.`}
          clase="vitrina-respuesta"
        >
          <b>¿Por qué bautizamos a los niños?</b>
          <span className="vitrina-dialogo">
            <CaraMonje gesto="explicando" />
            <span className="vitrina-lineas" style={colorDeParte(2)}>
              <Renglon ancho={92} />
              <Renglon ancho={58} cita={1250} />
              <Renglon ancho={74} cita={1251} />
              <Renglon ancho={40} cita={1252} />
            </span>
          </span>
        </Hallazgo>
        <Hallazgo
          ruta="/biblioteca"
          titulo="La Biblioteca"
          texto={
            disponible
              ? 'Ve más a fondo: junta fuentes, crúzalas con tus notas y súmalas a la conversación.'
              : 'Ve más a fondo con documentos de la Santa Sede y el enlace a cada original.'
          }
          clase="vitrina-documentos"
        >
          {muestra.slice(0, disponible ? 3 : 4).map((d) => (
            <span key={d.id}>
              {d.titulo}
              <small>{d.institucion}</small>
            </span>
          ))}
          {disponible && (
            <span>
              Y lo que tú sumes
              <small>Un libro, un artículo, una charla…</small>
            </span>
          )}
        </Hallazgo>
        <Hallazgo
          // Donde no hay cuaderno se cuenta igual, sin un enlace que no lleva a nada.
          ruta={listo && !disponible ? undefined : '/cuaderno'}
          titulo="Tu cuaderno"
          texto={
            listo && !disponible
              ? 'Subraya, anota y dale forma a tus ideas. Por ahora, solo al instalar El Scriptorio en tu equipo.'
              : `Subraya, anota y dale forma a tus ideas. ${NOMBRE_AGENTE} puede citarlas, siempre como tuyas.`
          }
          clase="vitrina-cuaderno"
        >
          <span className="vitrina-lineas">
            <Renglon ancho={100} />
            <Renglon ancho={100} marcado />
            <Renglon ancho={100} marcado />
            <Renglon ancho={100} />
          </span>
          <span className="vitrina-nota">Para el grupo del jueves</span>
        </Hallazgo>
      </ul>
    </section>
  );
}

interface PropsHallazgo {
  ruta: string | undefined;
  titulo: string;
  texto: string;
  clase: string;
  children: ReactNode;
}

/** Una parte de la aplicación, contada con una muestra de cómo se ve. */
function Hallazgo({ ruta, titulo, texto, clase, children }: PropsHallazgo) {
  return (
    <li>
      <h3>
        {ruta ? (
          <Link to={ruta} viewTransition>
            {titulo}
          </Link>
        ) : (
          titulo
        )}
      </h3>
      <p>{texto}</p>
      <div className={`vitrina ${clase}`} aria-hidden="true">
        {children}
      </div>
    </li>
  );
}

interface PropsRenglon {
  /** Largo de la línea, en porcentaje. */
  ancho: number;
  cita?: number;
  marcado?: boolean;
}

/** Texto figurado: enseña la forma de la página sin atribuirle palabras a nadie. */
const Renglon = ({ ancho, cita, marcado }: PropsRenglon) => (
  <span className="renglon" data-marcado={marcado || undefined}>
    <i style={{ width: `${ancho}%` }} />
    {cita && <span className="llamada">{cita}</span>}
  </span>
);
