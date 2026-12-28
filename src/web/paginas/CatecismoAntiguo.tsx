import '../estilos/antiguos.css';
import { Suspense, use, useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import {
  type CatecismoAntiguo as Catecismo,
  catecismoAntiguo,
  rutaAntigua,
  type SeccionAntigua,
} from '../../conocimiento/catecismos-antiguos.ts';
import type { ContenidoAntiguo as Contenido } from '../../conocimiento/pasajes-antiguos.ts';
import { Cargando } from '../componentes/Estados.tsx';
import { Libro } from '../componentes/Libro.tsx';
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
    <article className="hoja antiguo en-libro">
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

  // El texto llega después que la dirección: el navegador ya no busca el ancla por su cuenta.
  useEffect(() => {
    if (/^#p-\d+$/.test(hash)) document.querySelector(hash)?.scrollIntoView({ block: 'center' });
  }, [hash]);

  return (
    <div className="antiguo-texto" lang="es" data-origen={origen}>
      {bloques.map(([tipo, texto], i) =>
        tipo === 'titulo' ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: el texto no cambia.
          <h2 key={i} id={`p-${i}`}>
            {texto}
          </h2>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: ídem.
          <p key={i} id={`p-${i}`} data-tipo={tipo}>
            {texto}
          </p>
        ),
      )}
    </div>
  );
}
