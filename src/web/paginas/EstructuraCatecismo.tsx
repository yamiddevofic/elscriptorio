import { Link } from 'react-router';
import { tramo } from '../../dominio/cita.ts';
import { MAX_RANGO } from '../../dominio/intencion.ts';
import { Caliz, Corazon, Libro, Vela } from '../componentes/Dibujos.tsx';
import { colorDeParte } from '../componentes/Numeral.tsx';
import { INDICE } from '../indice.ts';

const DIBUJOS = [<Libro key="1" />, <Caliz key="2" />, <Corazon key="3" />, <Vela key="4" />];

const PARTES = [
  {
    numerales: '26–1065',
    pregunta: '¿Qué creemos?',
    descripcion:
      'Presenta la Revelación de Dios y la respuesta de fe de las personas. Después recorre el Credo: Dios Padre, Jesucristo, el Espíritu Santo y la Iglesia.',
    secciones: [
      {
        titulo: 'I. «Creo» – «Creemos»',
        texto:
          'Explica la búsqueda humana de Dios, cómo Dios se da a conocer y cómo respondemos con fe, tanto personalmente como en la Iglesia.',
        recorrido:
          'Capítulos: el hombre es capaz de Dios; Dios al encuentro del hombre; la respuesta del hombre a Dios.',
      },
      {
        titulo: 'II. La profesión de la fe cristiana',
        texto:
          'Despliega el Símbolo de la fe en torno al Padre, Jesucristo y el Espíritu Santo, e incluye lo que la fe confiesa sobre la Iglesia.',
        recorrido: 'Capítulos: Creo en Dios Padre; Creo en Jesucristo; Creo en el Espíritu Santo.',
      },
    ],
  },
  {
    numerales: '1066–1690',
    pregunta: '¿Cómo se celebra la fe?',
    descripcion:
      'Muestra cómo la salvación realizada por Cristo se hace presente en la liturgia de la Iglesia, de modo particular en los sacramentos.',
    secciones: [
      {
        titulo: 'I. La economía sacramental',
        texto:
          'Presenta la liturgia como obra de la Trinidad y celebración del misterio pascual de Cristo en la Iglesia.',
        recorrido: 'Explica qué se celebra y cómo la vida litúrgica comunica ese misterio.',
      },
      {
        titulo: 'II. Los siete sacramentos de la Iglesia',
        texto:
          'Ordena los sacramentos en iniciación cristiana, curación y servicio a la comunión. También aborda los sacramentales y las exequias cristianas.',
        recorrido:
          'Iniciación: Bautismo, Confirmación y Eucaristía. Curación: Penitencia y Unción de los enfermos. Servicio a la comunión: Orden y Matrimonio.',
      },
    ],
  },
  {
    numerales: '1691–2557',
    pregunta: '¿Cómo vivimos la fe?',
    descripcion:
      'Relaciona la dignidad y la vocación de la persona con una vida libre y responsable, sostenida por la ley y la gracia de Dios.',
    secciones: [
      {
        titulo: 'I. La vocación del hombre: la vida en el Espíritu',
        texto:
          'Recorre la dignidad humana, la vida en comunidad y la ayuda de Dios para vivir y obrar bien.',
        recorrido:
          'Capítulos: la dignidad de la persona humana; la comunidad humana; la salvación de Dios: la ley y la gracia.',
      },
      {
        titulo: 'II. Los diez mandamientos',
        texto:
          'Presenta la vida moral a la luz del amor a Dios y al prójimo, desarrollada en los mandamientos.',
        recorrido:
          'Los tres primeros mandamientos tratan del amor a Dios; del cuarto al décimo, del amor al prójimo.',
      },
    ],
  },
  {
    numerales: '2558–2865',
    pregunta: '¿Cómo oramos?',
    descripcion:
      'Explica el sentido de la oración en la vida cristiana y culmina con el Padre Nuestro, modelo y resumen de la oración del creyente.',
    secciones: [
      {
        titulo: 'I. La oración en la vida cristiana',
        texto:
          'Explora cómo se revela la oración, cómo la Iglesia la transmite y cómo se vive en sus distintas formas.',
        recorrido:
          'Capítulos: la revelación de la oración; la tradición de la oración; la vida de oración.',
      },
      {
        titulo: 'II. La oración del Señor: «Padre nuestro»',
        texto: 'Comenta las siete peticiones del Padre Nuestro y la esperanza que expresan.',
        recorrido: 'El camino concluye con la oración que Jesús enseñó a sus discípulos.',
      },
    ],
  },
];

const TEMAS_PROLOGO = [
  'La vida del hombre: conocer y amar a Dios',
  'Transmitir la fe: la catequesis',
  'Fin y destinatarios de este Catecismo',
  'La estructura del Catecismo',
  'Indicaciones prácticas para su uso',
  'Las necesarias adaptaciones',
];

const rutaDeCapitulo = (desde: number, hasta: number) =>
  `/catecismo/${tramo(desde, Math.min(hasta, desde + MAX_RANGO - 1))}`;

/** Explica el recorrido del Catecismo y enlaza cada capítulo a su lectura. */
export function EstructuraCatecismo() {
  return (
    <article className="hoja estructura-detalle en-libro">
      <title>Estructura del Catecismo · El Scriptorio</title>
      <p className="miga">
        <Link to="/catecismo" viewTransition>
          Catecismo
        </Link>{' '}
        / Estructura
      </p>
      <h1>El mapa del Catecismo</h1>
      <p className="entrada">
        Primero presenta el prólogo. Luego sigue un recorrido en cuatro pasos: creer, celebrar,
        vivir y orar.
      </p>

      <section className="prologo-catecismo" aria-labelledby="prologo-catecismo">
        <div>
          <p className="estructura-etiqueta">Numerales 1–25</p>
          <h2 id="prologo-catecismo">Prólogo: cómo acercarse al Catecismo</h2>
        </div>
        <p>
          Antes de desarrollar la doctrina, presenta el propósito del libro, la catequesis, a quién
          se dirige y cómo leerlo. También explica su estructura y la necesidad de adaptar la
          enseñanza a las personas y sus circunstancias.
        </p>
        <p className="nota">
          Antes del prólogo, el índice incluye la constitución apostólica <i>Fidei Depositum</i>,
          que promulga el Catecismo, y la carta <i>Laetamur Magnopere</i>, que aprueba su edición
          típica latina. Estos documentos introductorios dan paso al prólogo y a las cuatro partes.
        </p>
        <ul className="temas-prologo">
          {TEMAS_PROLOGO.map((tema) => (
            <li key={tema}>{tema}</li>
          ))}
        </ul>
      </section>

      <section className="recorrido-visual" aria-labelledby="recorrido-visual-titulo">
        <h2 id="recorrido-visual-titulo">El recorrido, de un vistazo</h2>
        <p>Cuatro preguntas guían la lectura, en este orden:</p>
        <ol>
          {INDICE.map(({ parte, titulo }) => {
            const explicacion = PARTES[parte - 1];
            if (!explicacion) return null;
            return (
              <li key={parte} style={colorDeParte(parte)}>
                <div className="recorrido-visual-icono">{DIBUJOS[parte - 1]}</div>
                <div>
                  <p className="estructura-etiqueta">Paso {parte}</p>
                  <h3>{explicacion.pregunta}</h3>
                  <p>{titulo}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="mapa-estructura" aria-labelledby="partes-catecismo">
        <h2 id="partes-catecismo">Las cuatro partes</h2>
        <p className="nota">
          Cada parte responde una pregunta y se divide en dos secciones. Este orden conecta lo que
          creemos con la forma en que celebramos, vivimos y expresamos la fe.
        </p>
        <div className="estructura-partes">
          {INDICE.map(({ parte, titulo, capitulos }) => {
            const explicacion = PARTES[parte - 1];
            if (!explicacion) return null;
            return (
              <section
                className="estructura-parte"
                key={parte}
                aria-labelledby={`estructura-parte-${parte}`}
                style={colorDeParte(parte)}
              >
                <header className="estructura-parte-titulo">
                  {DIBUJOS[parte - 1]}
                  <div>
                    <p className="estructura-etiqueta">
                      Parte {parte} · numerales {explicacion.numerales}
                    </p>
                    <h3 id={`estructura-parte-${parte}`}>{titulo}</h3>
                  </div>
                </header>
                <p className="estructura-pregunta">{explicacion.pregunta}</p>
                <p className="estructura-descripcion">{explicacion.descripcion}</p>
                <div className="estructura-secciones">
                  {explicacion.secciones.map((seccion) => (
                    <section className="estructura-seccion" key={seccion.titulo}>
                      <h4>{seccion.titulo}</h4>
                      <p>{seccion.texto}</p>
                      <p className="estructura-recorrido">{seccion.recorrido}</p>
                    </section>
                  ))}
                </div>
                <details className="estructura-accesos">
                  <summary>Ir a una lectura de esta parte</summary>
                  <ul>
                    {capitulos.map((capitulo) => (
                      <li key={capitulo.desde}>
                        <Link to={rutaDeCapitulo(capitulo.desde, capitulo.hasta)} viewTransition>
                          <span>{capitulo.titulo}</span>
                          <small>
                            {capitulo.desde}–{capitulo.hasta}
                          </small>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              </section>
            );
          })}
        </div>
      </section>

      <section className="leer-numerales" aria-labelledby="leer-numerales">
        <h2 id="leer-numerales">Cómo leer sus referencias</h2>
        <p>
          La ruta va de parte a sección, capítulo, artículo y párrafo; su extensión depende del
          tema. Los numerales son los párrafos numerados del Catecismo: permiten citar un pasaje con
          precisión y encontrarlo aunque cambie la página de una edición.
        </p>
        <p className="estructura-etiqueta">De lo general a lo concreto</p>
        <ol className="jerarquia-estructura">
          <li>
            <strong>Parte</strong>
            <small>una de las cuatro grandes áreas</small>
          </li>
          <li>
            <strong>Sección</strong>
            <small>organiza el tema principal</small>
          </li>
          <li>
            <strong>Capítulo</strong>
            <small>desarrolla una parte del tema</small>
          </li>
          <li>
            <strong>Artículo</strong>
            <small>precisa una enseñanza</small>
          </li>
          <li>
            <strong>Párrafo numerado</strong>
            <small>el numeral que puedes citar</small>
          </li>
        </ol>
        <p className="ejemplo-estructura">
          <span>
            Parte I → Sección II → Capítulo I → Artículo 1 → Párrafo 1 → numerales 199–231
          </span>
          <Link className="enlace-referencia" to="/catecismo/199" viewTransition>
            Abrir el numeral 199
          </Link>
        </p>
        <p>
          Los números pequeños que remiten a otros numerales conectan enseñanzas relacionadas. Al
          final de muchas unidades, los resúmenes reúnen sus ideas principales para repasarlas.
        </p>
      </section>

      <section className="fuente-estructura" aria-labelledby="fuentes-estructura">
        <h2 id="fuentes-estructura">Fuentes oficiales</h2>
        <p>Esta explicación sigue el prólogo y el índice general publicados por la Santa Sede.</p>
        <div className="enlaces-fuente">
          <a
            href="https://www.vatican.va/archive/catechism_sp/prologue_sp.html"
            target="_blank"
            rel="noopener noreferrer"
          >
            Prólogo <span aria-hidden="true">↗</span>
          </a>
          <a
            href="https://www.vatican.va/archive/catechism_sp/index_sp.html"
            target="_blank"
            rel="noopener noreferrer"
          >
            Índice general <span aria-hidden="true">↗</span>
          </a>
        </div>
      </section>
      <p className="estructura-volver">
        <Link className="enlace" to="/catecismo" viewTransition>
          Volver a explorar el Catecismo
        </Link>
      </p>
    </article>
  );
}
