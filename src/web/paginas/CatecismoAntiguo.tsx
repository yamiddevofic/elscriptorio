import '../estilos/antiguos.css';
import { Fragment, Suspense, use, useEffect } from 'react';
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
import { Cargando } from '../componentes/Estados.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { borrarAnotacionAstete, useCuaderno } from '../cuaderno.ts';
import { comentandoAstete, lugarDeNodo, textoActivo } from '../pasaje.ts';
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

function Portada({ catecismo }: { catecismo: Catecismo }) {
  const { id, titulo, autor, edicion, resumen, origen, secciones } = catecismo;
  return (
    <article className="hoja antiguo">
      <title>{`${titulo}, ${autor} · El Scriptorio`}</title>
      <p className="miga">
        <Link to="/biblioteca" viewTransition>
          Biblioteca
        </Link>
        {' / Catecismos antiguos'}
      </p>
      <h1>{titulo}</h1>
      <p className="entrada">
        {autor}. {resumen}
      </p>
      <Advertencia />
      <ol className="antiguo-secciones">
        {secciones.map((s) => (
          <li key={s.id}>
            <Link to={rutaAntigua(id, s.id)} viewTransition>
              {s.titulo}
            </Link>
          </li>
        ))}
      </ol>
      <p className="nota">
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
    <article className="hoja antiguo" key={seccion.id}>
      <title>{`${seccion.titulo} · ${autor} · El Scriptorio`}</title>
      <p className="miga">
        <Link to="/biblioteca" viewTransition>
          Biblioteca
        </Link>
        {' / '}
        <Link to={rutaAntigua(id)} viewTransition>
          {titulo}
        </Link>
      </p>
      <h1>{seccion.titulo}</h1>
      <Advertencia />
      <Suspense fallback={<Cargando texto="Abriendo el libro…" />}>
        <Texto id={id} seccion={seccion.id} origen={`${titulo}, ${autor}: ${seccion.titulo}`} />
      </Suspense>
      <p className="nota">
        {autor}, 1787. <a href={`${facsimil}${seccion.desde}`}>Compáralo con el facsímil</a>, desde
        la página {seccion.desde} del archivo.
      </p>
      <nav className="pasar" aria-label="Pasar de sección">
        {anterior && (
          <Link to={rutaAntigua(id, anterior.id)}>
            <Icono nombre="anterior" /> {anterior.titulo}
          </Link>
        )}
        {siguiente && (
          <Link to={rutaAntigua(id, siguiente.id)}>
            {siguiente.titulo} <Icono nombre="siguiente" />
          </Link>
        )}
      </nav>
    </article>
  );
}

function Texto({ id, seccion, origen }: { id: string; seccion: string; origen: string }) {
  const bloques = use(contenidoDe(id))[seccion] ?? [];
  const { hash } = useLocation();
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
    if (/^#p-\d+$/.test(hash)) document.querySelector(hash)?.scrollIntoView({ block: 'center' });
  }, [hash]);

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
