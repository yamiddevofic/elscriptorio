import '../estilos/antiguos.css';
import { Fragment, type ReactNode, Suspense, use, useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import {
  type CatecismoAntiguo as Catecismo,
  catecismoAntiguo,
  rutaAntigua,
  type SeccionAntigua,
} from '../../conocimiento/catecismos-antiguos.ts';
import type { ContenidoAntiguo as Contenido } from '../../conocimiento/pasajes-antiguos.ts';
import { type AnotacionAstete, rangoAsteteValido } from '../../dominio/anotacion-astete.ts';
import { trocear } from '../../dominio/cuaderno.ts';
import { Borrar } from '../componentes/Borrar.tsx';
import {
  Balanza,
  Caliz,
  Corazon,
  Libro as LibroDibujado,
  Tablas,
  Vela,
} from '../componentes/Dibujos.tsx';
import { Cargando } from '../componentes/Estados.tsx';
import { ExploradorCatecismo } from '../componentes/ExploradorCatecismo.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { AbrirPor, Libro } from '../componentes/Libro.tsx';
import { borrarAnotacionAstete, useCuaderno } from '../cuaderno.ts';
import { comentandoAstete, lugarDeNodo, textoActivo } from '../pasaje.ts';
import { useLibroAntiguo } from '../usos.ts';
import { NoEncontrada } from './Avisos.tsx';

/** El texto pesa: se baja solo cuando alguien va a leerlo. */
const CONTENIDOS: Record<string, () => Promise<{ default: unknown }>> = {
  astete: () => import('../../contenido/astete-1787.json'),
};
const pedidos = new Map<string, Promise<Contenido>>();
const contenidoDe = (id: string): Promise<Contenido> => {
  const pedido =
    pedidos.get(id) ??
    (CONTENIDOS[id]?.() ?? Promise.reject(new Error(`Falta el texto de ${id}.`))).then(
      (m) => m.default as Contenido,
    );
  pedidos.set(id, pedido);
  pedido.catch(() => pedidos.delete(id));
  return pedido;
};

export function CatecismoAntiguo() {
  const { id, seccion } = useParams();
  const catecismo = catecismoAntiguo(id);
  if (!catecismo) return <NoEncontrada />;
  if (!seccion) return <Portada catecismo={catecismo} />;
  const elegida = catecismo.secciones.find((s) => s.id === seccion);
  return elegida ? <Seccion catecismo={catecismo} seccion={elegida} /> : <NoEncontrada />;
}

function Advertencia() {
  return (
    <p className="nota">
      Es un testimonio de su época, con su ortografía. Varias normas y expresiones ya no están
      vigentes, como lo que dice de otros pueblos y religiones. Para lo que la Iglesia enseña hoy,
      lee el{' '}
      <Link to="/catecismo" viewTransition>
        Catecismo actual
      </Link>
      .
    </p>
  );
}

type Asunto = {
  titulo: string;
  /** En qué parte del libro está, o qué dice de ellas. */
  detalle: string;
  ruta: [seccion: string, bloque?: number];
  color: number;
  dibujo: ReactNode;
};
/** Los asuntos de siempre, y dónde los trata este libro. */
const ASUNTOS: Asunto[] = [
  {
    titulo: 'Credo',
    detalle: 'Primera parte',
    ruta: ['credo'],
    color: 1,
    dibujo: <LibroDibujado />,
  },
  {
    titulo: 'Sacramentos',
    detalle: 'Cuarta parte',
    ruta: ['sacramentos'],
    color: 2,
    dibujo: <Caliz />,
  },
  {
    titulo: 'Mandamientos',
    detalle: 'Tercera parte',
    ruta: ['mandamientos'],
    color: 3,
    dibujo: <Tablas />,
  },
  {
    titulo: 'Virtudes',
    detalle: 'Teologales',
    ruta: ['virtudes', 76],
    color: 3,
    dibujo: <Corazon />,
  },
  {
    titulo: 'Bienaventuranzas',
    detalle: 'Son ocho',
    ruta: ['dones', 67],
    color: 3,
    dibujo: <Balanza />,
  },
  { titulo: 'Oración', detalle: 'Segunda parte', ruta: ['oracion'], color: 4, dibujo: <Vela /> },
];
const DE_CADA_PARTE: [color: number, dibujo: ReactNode][] = [
  [4, <Vela key="d" />],
  [1, <LibroDibujado key="d" />],
  [3, <Tablas key="d" />],
  [2, <Caliz key="d" />],
  [3, <Corazon key="d" />],
  [4, <Balanza key="d" />],
];

function Portada({ catecismo }: { catecismo: Catecismo }) {
  const { id, titulo, autor, anio, edicion, origen, partes } = catecismo;
  // Donde este es el Catecismo del menú, no se llega a él desde la Biblioteca.
  const esElDeAqui = useLibroAntiguo()?.id === id;
  const rutaA = (seccion: string, bloque?: number) =>
    `${rutaAntigua(id, seccion)}${bloque ? `#p-${bloque}` : ''}`;
  return (
    <article className="hoja catecismo antiguo en-libro">
      <title>{`${titulo}, ${autor} · El Scriptorio`}</title>
      {!esElDeAqui && (
        <p className="miga">
          <Link to="/biblioteca" viewTransition>
            Biblioteca
          </Link>
          {' / Catecismos antiguos'}
        </p>
      )}
      <h1>{titulo}</h1>
      <p className="entrada">Elige cómo quieres recorrerlo.</p>
      <p className="nota antiguo-aviso">
        {autor}, {anio}. Es de su época y varias normas ya no están vigentes: lo que la Iglesia
        enseña hoy está en el{' '}
        <Link to="/catecismo" viewTransition>
          Catecismo actual
        </Link>
        .
      </p>
      <ExploradorCatecismo
        temas={ASUNTOS.map(({ ruta, color, ...a }) => ({
          ...a,
          ruta: rutaA(...ruta),
          color: `var(--parte-${color})`,
        }))}
        alElegirTema="Elige un asunto para abrirlo en el libro."
        partes={partes.map((p, i) => ({
          titulo: p.titulo,
          color: `var(--parte-${DE_CADA_PARTE[i]?.[0] ?? 0})`,
          dibujo: DE_CADA_PARTE[i]?.[1],
          capitulos: p.entradas.map((e) => ({
            titulo: e.titulo,
            ruta: rutaA(e.seccion, e.bloque),
          })),
        }))}
        alElegirCapitulo={`Abre un capítulo para leerlo en el orden de ${autor}.`}
      />
      <div className="antiguo-origen">
        <Advertencia />
      </div>
      <p className="nota antiguo-procedencia">
        {edicion}. Obra en dominio público. Texto de la{' '}
        <a href={origen}>transcripción de Wikisource</a> (
        <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.es">CC BY-SA 4.0</a>), con las
        erratas evidentes de la digitalización corregidas.
      </p>
    </article>
  );
}

function Seccion({ catecismo, seccion }: { catecismo: Catecismo; seccion: SeccionAntigua }) {
  const { id, titulo, autor, facsimil } = catecismo;
  const lugar = catecismo.secciones.indexOf(seccion);
  const anterior = catecismo.secciones[lugar - 1];
  const siguiente = catecismo.secciones[lugar + 1];
  return (
    <article className="hoja antiguo lectura en-libro">
      <title>{`${seccion.titulo} · ${autor} · El Scriptorio`}</title>
      <div className="lectura-arriba">
        <p className="miga">
          <Link to="/biblioteca" viewTransition>
            Biblioteca
          </Link>
          {' / '}
          <Link to={rutaAntigua(id)} viewTransition>
            {titulo}
          </Link>
        </p>
      </div>
      <Libro
        clave={seccion.id}
        rotulo="Pasar de sección"
        avance={lugar / catecismo.secciones.length}
        anterior={anterior && { ruta: rutaAntigua(id, anterior.id), texto: anterior.titulo }}
        siguiente={siguiente && { ruta: rutaAntigua(id, siguiente.id), texto: siguiente.titulo }}
      >
        <header>
          <h1>{seccion.titulo}</h1>
        </header>
        <Advertencia />
        <Suspense fallback={<Cargando texto="Abriendo el libro…" />}>
          <Texto id={id} seccion={seccion.id} origen={`${titulo}, ${autor}: ${seccion.titulo}`} />
        </Suspense>
      </Libro>
      <p className="nota">
        {autor}, 1787. <a href={`${facsimil}${seccion.desde}`}>Compáralo con el facsímil</a>, desde
        la página {seccion.desde} del archivo.
      </p>
    </article>
  );
}

function Texto({ id, seccion, origen }: { id: string; seccion: string; origen: string }) {
  const bloques = use(contenidoDe(id))[seccion] ?? [];
  const { hash } = useLocation();
  const abrirPor = use(AbrirPor);
  const { anotacionesAstete } = useCuaderno();
  const anotaciones = anotacionesAstete.filter(
    (anotacion) => anotacion.seccion === seccion && rangoAsteteValido(anotacion),
  );
  const porId = new Map(anotaciones.map((anotacion) => [anotacion.id, anotacion]));

  const abrir = (anotacion: AnotacionAstete, nodo: HTMLElement) => {
    window.getSelection()?.removeAllRanges();
    textoActivo.poner(null);
    comentandoAstete.poner({
      seleccion: {
        origen,
        texto: anotacion.cita,
        lugar: lugarDeNodo(nodo),
        fuente: 'astete',
        rango: anotacion,
      },
      anotacion,
    });
  };

  const contenidoDeBloque = (texto: string, indice: number) => {
    const marcas = anotaciones
      .filter((anotacion) => anotacion.desdeBloque <= indice && anotacion.hastaBloque >= indice)
      .map((anotacion) => ({
        id: anotacion.id,
        inicio: anotacion.desdeBloque === indice ? Math.min(anotacion.desde, texto.length) : 0,
        fin:
          anotacion.hastaBloque === indice ? Math.min(anotacion.hasta, texto.length) : texto.length,
      }))
      .filter((marca) => marca.fin > marca.inicio);
    return trocear(texto, 0, marcas).map((parte) => {
      const anotacion = parte.marca == null ? undefined : porId.get(parte.marca);
      if (!anotacion) return <Fragment key={`${indice}-${parte.inicio}`}>{parte.texto}</Fragment>;
      return (
        <mark
          key={`${indice}-${parte.inicio}`}
          className="subrayado antiguo-subrayado"
          data-comentado={!!anotacion.texto || undefined}
        >
          {parte.texto}
        </mark>
      );
    });
  };

  // El texto llega después que la dirección: el navegador ya no busca el ancla por su cuenta.
  useEffect(() => {
    const lugar = /^#p-\d+$/.test(hash) && document.querySelector(hash);
    if (lugar) abrirPor(lugar);
  }, [hash, abrirPor]);

  return (
    <div className="antiguo-texto" lang="es">
      <div data-origen={origen} data-fuente="astete" data-seccion={seccion}>
        {bloques.map(([tipo, texto], i) => {
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: los bloques históricos no cambian.
            <Fragment key={i}>
              {tipo === 'titulo' ? (
                <h2 id={`p-${i}`} data-bloque={i}>
                  {contenidoDeBloque(texto, i)}
                </h2>
              ) : (
                <p id={`p-${i}`} data-bloque={i} data-tipo={tipo}>
                  {contenidoDeBloque(texto, i)}
                </p>
              )}
            </Fragment>
          );
        })}
      </div>
      {anotaciones.length > 0 && (
        <section className="antiguo-anotaciones" aria-labelledby="anotaciones-astete-titulo">
          <h3 id="anotaciones-astete-titulo">Tus fragmentos anotados en esta sección</h3>
          <ul className="comentarios">
            {anotaciones.map((anotacion) => (
              <li key={anotacion.id}>
                <blockquote className="cita-breve">{anotacion.cita}</blockquote>
                {anotacion.texto ? <p>{anotacion.texto}</p> : <p className="nota">Subrayado</p>}
                <a className="enlace" href={`#p-${anotacion.desdeBloque}`}>
                  Ver subrayado
                </a>
                <button
                  type="button"
                  className="enlace"
                  onClick={(evento) => abrir(anotacion, evento.currentTarget)}
                >
                  {anotacion.texto ? 'Cambiar comentario' : 'Comentar'}
                </button>
                <Borrar
                  texto="Quitar subrayado"
                  confirmar="Sí, quitar"
                  alBorrar={() => void borrarAnotacionAstete(anotacion.id)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
