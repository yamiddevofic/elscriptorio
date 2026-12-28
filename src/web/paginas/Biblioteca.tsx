import {
  type ComponentProps,
  type CSSProperties,
  type PointerEvent,
  useMemo,
  useState,
} from 'react';
import { Link } from 'react-router';
import { Provider } from 'urql';
import { DOCUMENTOS } from '../../conocimiento/catalogo-fuentes.ts';
import { colorDeTema } from '../colores.ts';
import { Documento } from '../componentes/Documento.tsx';
import { ElDiccionario } from '../componentes/ElDiccionario.tsx';
import { Cargando, FalloDeCarga } from '../componentes/Estados.tsx';
import { Estante } from '../componentes/Estante.tsx';
import { TusInvestigaciones } from '../componentes/TusInvestigaciones.tsx';
import { TusRecursos } from '../componentes/TusRecursos.tsx';
import type { SeccionVista } from '../consultas.ts';
import { clienteCuaderno } from '../consultas-cuaderno.ts';
import { useCuaderno } from '../cuaderno.ts';
import { ANTIGUOS, coleccionDe, enPreparacion, OFICIALES } from '../estante.ts';
import { useLibroAntiguo, useSecciones } from '../usos.ts';

/** Lo que acompaña al Catecismo, reunido por el uso que se le da. */
const GRUPOS = [
  { nombre: 'Textos e historia', slugs: ['escritura', 'historia'] },
  { nombre: 'Celebrar y vivir la fe', slugs: ['liturgia', 'santos'] },
  { nombre: 'Arte y signos', slugs: ['arte', 'simbolos'] },
];

export const agrupar = (secciones: SeccionVista[]) =>
  GRUPOS.map(({ nombre, slugs }) => ({
    nombre,
    secciones: slugs.flatMap((slug) => secciones.find((s) => s.slug === slug) ?? []),
  }));

export function Biblioteca() {
  const { secciones, cargando, error, reintentar } = useSecciones();
  const { disponible } = useCuaderno();
  const [senalada, setSenalada] = useState<string | null>(null);
  const obras = useMemo(() => {
    if (!secciones && !error) return null;
    const colecciones = agrupar(secciones ?? []).flatMap((g) => g.secciones);
    return [...ANTIGUOS, ...OFICIALES, ...enPreparacion(colecciones)];
  }, [secciones, error]);

  /** Señalar una obra en la lista saca su libro del estante, y al revés. */
  const alSenalar = (id: string) => ({
    'data-senalada': senalada === id || undefined,
    // Al tocar con el dedo también «entra», y cambiar algo entonces estorba a la pulsación.
    onPointerEnter: (e: PointerEvent) => e.pointerType === 'mouse' && setSenalada(id),
    onPointerLeave: () => setSenalada(null),
    onFocus: () => setSenalada(id),
    onBlur: () => setSenalada(null),
  });
  const libro = useLibroAntiguo();
  const colecciones = agrupar(secciones ?? []).flatMap((g) => g.secciones);

  return (
    <div className="hoja biblioteca en-biblioteca">
      <title>Biblioteca · El Scriptorio</title>
      <header className="biblioteca-cabecera">
        <h1>Biblioteca</h1>
        <p className="entrada">
          Aquí se va más a fondo: catecismos antiguos y documentos de la Santa Sede.
        </p>
        <Estante obras={obras} senalada={senalada} alSenalar={setSenalada} />
      </header>
      <section className="sala" aria-labelledby="catecismos">
        <header>
          <h2 id="catecismos">Catecismos</h2>
          <p className="nota">
            {libro
              ? 'El antiguo se lee entero aquí; del actual está el índice, que lleva a cada texto oficial.'
              : 'El que enseña la Iglesia hoy y, a su lado, el que se aprendía de memoria.'}
          </p>
        </header>
        <ul className="tomos">
          {ANTIGUOS.map(({ id, titulo, detalle, ruta, lomo }) => (
            <Tomo
              key={id}
              titulo={titulo}
              detalle={detalle}
              pie={lomo?.join(', ') ?? ''}
              ruta={ruta}
              {...alSenalar(id)}
            />
          )).concat(
            <Tomo
              key="actual"
              actual
              titulo="Catecismo de la Iglesia Católica"
              detalle={
                libro ? 'Su índice, con enlace al texto oficial' : 'Completo, numeral a numeral'
              }
              pie=""
              ruta="/catecismo"
            />,
          )}
        </ul>
      </section>
      <div className="colecciones">
        <h2 className="solo-lector">Colecciones</h2>
        {error && <FalloDeCarga alReintentar={reintentar} />}
        {cargando && <Cargando texto="Abriendo la biblioteca…" />}
        {colecciones.map(({ slug, nombre, resumen }) => (
          <section
            key={slug}
            className="sala"
            aria-labelledby={`coleccion-${slug}`}
            style={{ '--seccion': colorDeTema(slug) } as CSSProperties}
          >
            <header>
              <h3 id={`coleccion-${slug}`}>
                <Link to={`/biblioteca/${slug}`} viewTransition {...alSenalar(slug)}>
                  {nombre}
                </Link>
              </h3>
              <p className="nota">{resumen}</p>
            </header>
            <ul className="documentos">
              {DOCUMENTOS.filter((d) => coleccionDe(d) === slug).map((d) => (
                <Documento key={d.id} documento={d} {...alSenalar(d.id)} />
              ))}
            </ul>
          </section>
        ))}
      </div>
      {disponible && (
        <Provider value={clienteCuaderno}>
          <ElDiccionario />
          <TusInvestigaciones />
          <TusRecursos />
        </Provider>
      )}
    </div>
  );
}

interface DatosDeTomo extends Omit<ComponentProps<typeof Link>, 'to'> {
  titulo: string;
  detalle: string;
  /** Lo que lleva estampado al pie de la tapa. */
  pie: string;
  ruta: string;
  actual?: boolean;
}

/** Un libro de tapa dura, visto de frente. */
function Tomo({ titulo, detalle, pie, ruta, actual, ...resto }: DatosDeTomo) {
  return (
    <li className="tomo" data-actual={actual || undefined}>
      <Link to={ruta} viewTransition {...resto}>
        <span className="tapa">
          <strong>{titulo}</strong>
          {pie && <span aria-hidden="true">{pie}</span>}
        </span>
        <small>{detalle}</small>
      </Link>
    </li>
  );
}
