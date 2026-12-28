import { Link } from 'react-router';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';

export function Acerca() {
  return (
    <article className="hoja hoja-texto">
      <title>Acerca de · El Scriptorio</title>
      <h1>Acerca de El Scriptorio</h1>
      <p className="entrada">
        El Scriptorio es una plataforma web para consultar, estudiar y explorar el conocimiento
        católico. La versión actual integra el Catecismo de la Iglesia Católica en español, un
        catálogo de documentos eclesiales y herramientas de inteligencia artificial. Su contexto
        inicial es la Iglesia católica en Colombia y el rito romano.
      </p>
      <h2>Consulta y recuperación de información</h2>
      <p>
        <Link to="/" viewTransition>
          La barra principal
        </Link>{' '}
        clasifica la entrada en una de tres operaciones: búsqueda de términos en los numerales,
        apertura directa de un numeral o pregunta en lenguaje natural al asistente. La interfaz
        permite confirmar o cambiar la operación antes de enviarla. La búsqueda combina coincidencia
        léxica y, cuando el índice semántico está disponible, similitud mediante embeddings.
      </p>
      <h2>Texto base y trazabilidad</h2>
      <p>
        El texto del Catecismo procede de la{' '}
        <a href="https://www.vatican.va/archive/catechism_sp/index_sp.html">
          edición oficial en español de vatican.va
        </a>
        . Se corrigen únicamente erratas evidentes de la página web. Cada numeral conserva sus
        referencias y un enlace a la fuente oficial.
      </p>
      <h2>Generación de respuestas y fuentes</h2>
      <p>
        El asistente utiliza recuperación aumentada por generación (RAG): recupera numerales del
        Catecismo pertinentes a la consulta y los entrega al modelo junto con la pregunta. Las citas
        se verifican contra los numerales recuperados y enlazan al texto correspondiente. Si está
        habilitado, el contexto puede incluir documentos oficiales preparados localmente y
        materiales pertinentes del Cuaderno. Con un modelo de nube se muestran enlaces a los
        documentos complementarios para su consulta. Los apuntes, ensayos, investigaciones y
        recursos propios se identifican como contenido de la persona usuaria y no se consideran
        respaldo doctrinal. Si una respuesta no incluye citas verificadas de fuentes oficiales, la
        interfaz lo indica. El asistente puede equivocarse; no constituye una autoridad eclesiástica
        ni sustituye el acompañamiento pastoral o la vida sacramental.
      </p>
      <h2>Tratamiento de datos y privacidad</h2>
      <p>
        El tratamiento depende del proveedor seleccionado en{' '}
        <Link to="/configuracion" viewTransition>
          Configuración
        </Link>
        . En modo local, las preguntas y los numerales recuperados se procesan en este equipo. En
        modo nube, la pregunta y los numerales pertinentes se transmiten al proveedor configurado;
        los materiales del Cuaderno solo se incluyen si se autoriza esa opción. La conservación de
        datos en la nube depende de las condiciones vigentes del proveedor. Las credenciales se
        gestionan en el servidor y no se exponen al navegador. Las búsquedas y la lectura ordinaria
        se procesan en el servidor de la aplicación y no requieren una llamada al modelo generativo.
      </p>
      <p>
        El Cuaderno almacena apuntes, ensayos, investigaciones, recursos e historial en este equipo.
        En Configuración se puede desactivar el guardado del historial y controlar si el asistente
        utiliza materiales del Cuaderno; el historial almacenado se puede borrar desde su sección.
      </p>
      <h2>En el sitio público</h2>
      <p>
        El texto completo del Catecismo no se publica aquí, porque sus derechos pertenecen a la
        Libreria Editrice Vaticana. En su lugar, la búsqueda y {NOMBRE_AGENTE} usan el catecismo de
        Gaspar Astete, añadido por Gabriel Menéndez de Luarca (Valladolid, 1787), en dominio
        público. Cada pasaje se muestra entero, con su ortografía original. Es un testimonio de su
        época: varias normas y expresiones ya no están vigentes, y lo que la Iglesia enseña hoy está
        en el Catecismo actual.
      </p>
      <p>
        Responde la IA del sitio, con un límite de preguntas, o la que cada visitante conecte con su
        clave. Esa clave se guarda en su navegador; el servidor la usa para reenviar cada pregunta a
        su proveedor y no la almacena.
      </p>
      <h2>Alcance actual</h2>
      <p>
        La versión actual permite consultar el Catecismo, buscar numerales, leer sus fuentes y
        formular preguntas al asistente. Las demás secciones temáticas de la Biblioteca están en
        preparación. El contenido doctrinal requiere revisión y aprobación humana antes de su
        publicación.
      </p>
    </article>
  );
}
