import '../estilos/frecuentes.css';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';
import { useCuaderno } from '../cuaderno.ts';
import { useDestino } from '../usos.ts';

interface Pregunta {
  pregunta: string;
  respuesta: ReactNode;
}

const preguntasCon = (cuaderno: boolean, publico: boolean): Pregunta[] => [
  {
    pregunta: `¿Quién es ${NOMBRE_AGENTE}?`,
    respuesta: `Tu compañero de estudio: una inteligencia artificial que se llama así en honor a san Antonio de Padua.`,
  },
  {
    pregunta: '¿Para qué me sirve en mis estudios?',
    respuesta:
      'Para preparar una catequesis o una clase, aclarar lo que te quedó sonando de la homilía o investigar un tema con calma. Es como conversar con el Catecismo: preguntas, lees la fuente, anotas lo que te llama la atención y sigues preguntando.',
  },
  {
    pregunta: '¿Tengo que ser católico para usarlo?',
    respuesta:
      'No. Es para cualquiera que quiera conocer lo que enseña la Iglesia Católica: por fe, por estudio o por pura curiosidad. Pregunta con libertad y ve a tu ritmo.',
  },
  {
    pregunta: '¿En qué se basa para responder?',
    respuesta: cuaderno
      ? 'El Catecismo es la fuente de verdad. La Biblioteca, tus notas y tus recursos lo complementan: si algo no concuerda, manda el Catecismo. Cada cita indica de dónde sale, y lo que escribiste o guardaste tú aparece como tuyo. Con una IA de nube, de la Biblioteca solo recibes enlaces de lectura.'
      : publico
        ? 'En el catecismo de Gaspar Astete, de 1787, que es de dominio público. Cada cita abre el pasaje con sus palabras originales. Es un texto de su época y varias normas ya no están vigentes: para lo que la Iglesia enseña hoy, consulta el Catecismo actual.'
        : 'El Catecismo es la fuente de verdad, y los documentos de la Biblioteca lo complementan. Si algo no concuerda, manda el Catecismo.',
  },
  {
    pregunta: '¿Puedo confiar en sus respuestas?',
    respuesta: `Confía, pero revisa: cada cita abre su texto. ${NOMBRE_AGENTE} puede equivocarse. No es una autoridad de la Iglesia ni reemplaza a un sacerdote o a un catequista.`,
  },
  {
    pregunta: '¿De dónde sale el texto del Catecismo?',
    respuesta: (
      <>
        De la{' '}
        <a href="https://www.vatican.va/archive/catechism_sp/index_sp.html">
          edición oficial en español de vatican.va
        </a>
        . Cada numeral enlaza a su original, que es el que vale.
        {publico &&
          ' Los derechos son de la Libreria Editrice Vaticana, así que aquí no copiamos el texto: para buscar y responder usamos el catecismo de Gaspar Astete, de 1787, que es de dominio público.'}
      </>
    ),
  },
  {
    pregunta: '¿Qué es la Biblioteca?',
    respuesta: cuaderno
      ? 'El lugar para ir más a fondo. Tiene documentos de la Santa Sede, con enlace a cada original. Y también es tuya: ahí ves tus investigaciones y los recursos que vas sumando.'
      : 'El lugar para ir más a fondo, con documentos de la Santa Sede y el enlace a cada original.',
  },
  {
    pregunta: '¿Hay otros catecismos?',
    respuesta: (
      <>
        Sí: en la{' '}
        <Link to="/biblioteca" viewTransition>
          Biblioteca
        </Link>{' '}
        puedes leer catecismos antiguos de dominio público, como el del padre Astete. Son un
        testimonio de su época.{' '}
        {publico
          ? `En este sitio ${NOMBRE_AGENTE} responde con ese texto y te lo muestra tal cual.`
          : `${NOMBRE_AGENTE} no los usa para responder.`}
      </>
    ),
  },
  ...(cuaderno
    ? [
        {
          pregunta: '¿Puedo añadir mis propios libros, páginas o videos?',
          respuesta: `Claro. En la Biblioteca, entra a «Tus recursos» y guarda el título, el enlace y un fragmento o un resumen. ${NOMBRE_AGENTE} no abre enlaces ni archivos: solo lee lo que escribas ahí, y lo cita como tuyo, nunca como documento oficial.`,
        },
        {
          pregunta: '¿Para qué sirve el Cuaderno y quién lo ve?',
          respuesta: `Para subrayar, comentar, escribir ensayos y llevar tus investigaciones. Se guarda en este equipo. ${NOMBRE_AGENTE} recibe lo que se relacione con tu pregunta, y a un proveedor de nube solo le llega si lo permites en Configuración.`,
        },
      ]
    : []),
  {
    pregunta: '¿Qué pasa con lo que pregunto?',
    respuesta: publico ? (
      <>
        Para responderte, tu pregunta va a un modelo de IA: el del sitio o el que conectes en{' '}
        <Link to="/configuracion" viewTransition>
          Configuración
        </Link>
        . Si no hay uno disponible, ves los numerales relacionados. Sin cuenta, aquí no se guarda.
        No escribas datos personales ni nada que no contarías en público.
      </>
    ) : (
      <>
        Depende de lo que elijas en{' '}
        <Link to="/configuracion" viewTransition>
          Configuración
        </Link>
        . Con un modelo de este equipo, tus preguntas no salen de aquí. Con uno de nube, se envían a
        ese proveedor. Buscar y leer no usa la IA.
      </>
    ),
  },
  {
    pregunta: '¿Puedo compartir una respuesta?',
    respuesta:
      'Claro que sí. Usa «Compartir la respuesta» para enviarla entera, o selecciona una parte y elige «Compartir fragmento». Siempre se indica que la redactó una IA, y tus notas no se incluyen en la lista de fuentes.',
  },
];

export function PreguntasFrecuentes() {
  const { disponible } = useCuaderno();
  const publico = useDestino()?.publico ?? false;
  return (
    <div className="hoja">
      <title>Preguntas frecuentes · El Scriptorio</title>
      <h1>Preguntas frecuentes</h1>
      <div className="frecuentes">
        {preguntasCon(!!disponible, publico).map(({ pregunta, respuesta }) => (
          <details key={pregunta} name="preguntas-frecuentes">
            <summary>
              {pregunta}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m6 9.5 6 6 6-6" />
              </svg>
            </summary>
            <p>{respuesta}</p>
          </details>
        ))}
      </div>
      <p className="nota">
        ¿Te quedó sonando otra pregunta?{' '}
        <Link to="/contacto" viewTransition>
          Escríbenos
        </Link>
      </p>
    </div>
  );
}
