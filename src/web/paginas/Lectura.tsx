import { useEffect, useRef } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { useClient, useQuery } from 'urql';
import { PARTES, TOTAL_NUMERALES } from '../../dominio/catecismo.ts';
import { leerTramo, tramo } from '../../dominio/cita.ts';
import { MAX_RANGO } from '../../dominio/intencion.ts';
import { compartirTramo } from '../compartir.ts';
import { DeTuCuaderno } from '../componentes/DeTuCuaderno.tsx';
import { Cargando, FalloDeCarga } from '../componentes/Estados.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { Libro } from '../componentes/Libro.tsx';
import { colorDeParte, lugarDe, Numeral } from '../componentes/Numeral.tsx';
import { NUMERALES, RELACIONADOS } from '../consultas.ts';
import { recordar, useCuaderno } from '../cuaderno.ts';
import { type Capitulo, capituloDe, parteDelLibro } from '../indice.ts';
import { compartiendo } from '../pasaje.ts';
import { porTemas, type TemaDeLectura } from '../temas-de-lectura.ts';
import { useFuente } from '../usos.ts';
import { NoEncontrada } from './Avisos.tsx';

/** Cada pasaje tiene su dirección: se puede guardar, enlazar y volver a él. */
export function Lectura() {
  const leido = leerTramo(useParams().pasaje ?? '');
  if (!leido) return <NoEncontrada />;
  const { desde, hasta } = leido;
  return <Tramo desde={desde} hasta={Math.min(hasta, desde + MAX_RANGO - 1)} />;
}

function Tramo({ desde, hasta }: { desde: number; hasta: number }) {
  const [{ data, fetching }, releer] = useQuery({ query: NUMERALES, variables: { desde, hasta } });
  const fuente = useFuente();
  const { disponible, apuntes } = useCuaderno();
  const { state } = useLocation();
  const anotado = useRef('');
  const pasaje = tramo(desde, hasta);
  const solo = desde === hasta;

  // Pasar página no es buscar un pasaje: solo se anota lo que se abrió a propósito.
  useEffect(() => {
    if (!data || state?.pasando || anotado.current === pasaje) return;
    anotado.current = pasaje;
    recordar('numeral', pasaje);
  }, [data, state, pasaje]);

  // El pasaje de al lado se pide antes de que haga falta: la hoja cae sobre él sin esperas.
  const cliente = useClient();
  useEffect(() => {
    const cuantos = hasta - desde + 1;
    const pedir = setTimeout(() => {
      for (const [a, b] of [
        [hasta + 1, Math.min(TOTAL_NUMERALES, hasta + cuantos)],
        [Math.max(1, desde - cuantos), desde - 1],
      ] as const)
        if (a <= b) cliente.query(NUMERALES, { desde: a, hasta: b }).toPromise();
    }, 700);
    return () => clearTimeout(pedir);
  }, [cliente, desde, hasta]);

  if (!data) {
    if (fetching)
      return (
        <Cargando
          texto={
            desde === hasta
              ? `Abriendo el numeral ${desde}…`
              : `Abriendo los numerales ${desde}–${hasta}…`
          }
        />
      );
    return <FalloDeCarga alReintentar={() => releer({ requestPolicy: 'network-only' })} />;
  }
  const { numerales } = data;
  const [primero] = numerales;
  // Al pasar al siguiente, un instante se tiene todavía el texto del anterior.
  if (fetching && primero?.numero !== desde) return <Cargando texto="Pasando la página…" />;
  if (!primero) return <NoEncontrada />;
  const capitulo = capituloDe(desde);
  const cuantos = hasta - desde + 1;
  const titulo = solo ? lugarDe(primero) : (capitulo?.titulo ?? lugarDe(primero));
  // Donde el texto no se puede mostrar, la página es un índice hacia la edición oficial.
  const sinTexto = numerales.every((n) => n.texto === null);
  const temas = porTemas(numerales);

  const vecino = (a: number, b: number) => {
    const pasaje = tramo(Math.max(1, a), Math.min(TOTAL_NUMERALES, b));
    return { ruta: `/catecismo/${pasaje}`, texto: pasaje };
  };

  return (
    <div className="hoja lectura en-libro" style={colorDeParte(primero.parte)}>
      <title>{`Catecismo ${pasaje} · El Scriptorio`}</title>
      <article>
        <div className="lectura-arriba">
          <p className="miga">
            <Link to="/catecismo" viewTransition>
              Catecismo
            </Link>
            {' / '}
            {solo && capitulo ? (
              <Link to={rutaDeCapitulo(capitulo)} viewTransition>
                {capitulo.titulo}
              </Link>
            ) : (
              PARTES[primero.parte]
            )}
          </p>
          {solo ? (
            <Link
              to={vecino(desde - 2, desde + 2).ruta}
              state={{ pasando: true }}
              className="enlace"
            >
              Leer en su contexto
            </Link>
          ) : (
            <button
              type="button"
              className="con-icono"
              onClick={() => compartiendo.poner(compartirTramo(numerales))}
            >
              <Icono nombre="compartir" /> Compartir
            </button>
          )}
        </div>
        <Libro
          clave={pasaje}
          rotulo="Pasar página"
          avance={desde / TOTAL_NUMERALES}
          anterior={desde > 1 ? vecino(desde - cuantos, desde - 1) : undefined}
          siguiente={hasta < TOTAL_NUMERALES ? vecino(hasta + 1, hasta + cuantos) : undefined}
        >
          <header>
            <h1>{titulo}</h1>
            {!solo && (
              <p className="nota">
                Numerales {desde} a {hasta}
                {sinTexto && '. Elige un tema para leerlo en la edición oficial, en vatican.va'}.
              </p>
            )}
          </header>
          {solo && <Numeral numeral={primero} nivel="h2" lugar="parte" />}
          {!solo && sinTexto && <IndiceOficial temas={temas} />}
          {!solo &&
            !sinTexto &&
            temas.map((tema) => {
              const conTitulo = tema.titulo !== titulo;
              return (
                <section key={tema.desde} className="tema-de-lectura">
                  {conTitulo && <h2>{tema.titulo}</h2>}
                  {tema.numerales.map((n) => (
                    <Numeral
                      key={n.numero}
                      numeral={n}
                      nivel={conTitulo ? 'h3' : 'h2'}
                      lugar="nada"
                    />
                  ))}
                </section>
              );
            })}
          {solo && <Relacionado numero={desde} />}
        </Libro>
        {disponible && apuntes.length === 0 && (
          <p className="nota">
            Selecciona una frase para subrayarla, comentarla, compartirla o preguntar sobre ella.
          </p>
        )}
        {fuente && (
          <p className="nota">
            {fuente.titulo}, © {fuente.institucion}.{' '}
            {!sinTexto && <a href={primero.pagina}>Léelo en la edición oficial, en vatican.va</a>}
          </p>
        )}
      </article>
      {!solo && <Capitulos parte={primero.parte} actual={capitulo} />}
    </div>
  );
}

const rutaDeCapitulo = ({ desde, hasta }: Capitulo) =>
  `/catecismo/${tramo(desde, Math.min(hasta, desde + MAX_RANGO - 1))}`;

/** Un renglón por tema, y el renglón entero lleva a leerlo. */
function IndiceOficial({ temas }: { temas: TemaDeLectura[] }) {
  return (
    <ul className="indice-oficial">
      {temas.map(({ titulo, desde, hasta, numerales }) => (
        <li key={desde}>
          <a href={numerales[0]?.pagina}>
            <span className="numeral-cifra">{tramo(desde, hasta)}</span>
            <span>{titulo}</span>
            <Icono nombre="fuera" />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Dónde está este capítulo dentro de su parte, y los que tiene al lado. */
function Capitulos({ parte, actual }: { parte: number; actual: Capitulo | null }) {
  const libro = parteDelLibro(parte);
  if (!libro) return null;
  return (
    <nav className="capitulos-vecinos" aria-labelledby="capitulos-vecinos">
      <h2 id="capitulos-vecinos">{libro.titulo}</h2>
      <ul>
        {libro.capitulos.map((c) => (
          <li key={c.desde}>
            <Link
              to={rutaDeCapitulo(c)}
              aria-current={c === actual ? 'true' : undefined}
              viewTransition
            >
              {c.titulo}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Relacionado({ numero }: { numero: number }) {
  const [{ data }] = useQuery({ query: RELACIONADOS, variables: { numero } });
  const { numerales = [], secciones = [] } = data?.relacionados ?? {};
  return (
    <aside className="relacionado" aria-label="Relacionado">
      {numerales.length > 0 && (
        <section aria-labelledby="afines">
          <h2 id="afines">Numerales relacionados</h2>
          <ul className="materiales">
            {numerales.map((n) => (
              <li key={n.numero} style={colorDeParte(n.parte)}>
                <Link to={`/catecismo/${n.numero}`} viewTransition>
                  <small className="glosa-cifra">{n.numero}</small>
                  <span>{lugarDe(n)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <DeTuCuaderno numero={numero} nivel="h2" />
      {secciones.length > 0 && (
        <section aria-labelledby="secciones">
          <h2 id="secciones">En la Biblioteca</h2>
          <ul className="materiales">
            {secciones.map((s) => (
              <li key={s.slug}>
                <Link to={`/biblioteca/${s.slug}`} viewTransition>
                  <span>{s.nombre}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}
