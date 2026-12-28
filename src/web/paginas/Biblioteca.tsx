import { type CSSProperties, type PointerEvent, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Provider } from 'urql';
import { colorDeTema } from '../colores.ts';
import { ElDiccionario } from '../componentes/ElDiccionario.tsx';
import { Cargando, FalloDeCarga } from '../componentes/Estados.tsx';
import { Estante } from '../componentes/Estante.tsx';
import { TusInvestigaciones } from '../componentes/TusInvestigaciones.tsx';
import { TusRecursos } from '../componentes/TusRecursos.tsx';
import type { SeccionVista } from '../consultas.ts';
import { clienteCuaderno } from '../consultas-cuaderno.ts';
import { useCuaderno } from '../cuaderno.ts';
import { ANTIGUOS, enPreparacion, type Obra, OFICIALES } from '../estante.ts';
import { useSecciones } from '../usos.ts';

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
  const lista = (obrasDeLaLista: Obra[]) => (
    <ul className="obras">
      {obrasDeLaLista.map(({ id, titulo, detalle, ruta, coleccion }) => (
        <li key={id} style={{ '--seccion': colorDeTema(coleccion) } as CSSProperties}>
          <Link to={ruta} viewTransition {...alSenalar(id)}>
            {titulo}
          </Link>
          <small>{detalle}</small>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="hoja biblioteca">
      <title>Biblioteca · El Scriptorio</title>
      <header className="biblioteca-cabecera">
        <h1>Biblioteca</h1>
        <p className="entrada">
          Aquí se va más a fondo: catecismos antiguos y documentos de la Santa Sede.
        </p>
        <Estante obras={obras} senalada={senalada} alSenalar={setSenalada} />
      </header>
      <section>
        <header>
          <h2>Catecismos antiguos</h2>
          <p className="nota">De dominio público, para leerlos aquí con su texto original.</p>
        </header>
        {lista(ANTIGUOS)}
      </section>
      <section>
        <header>
          <h2>Fuentes oficiales</h2>
          <p className="nota">Documentos de la Santa Sede, con enlace a cada original.</p>
        </header>
        {lista(OFICIALES)}
      </section>
      {disponible && (
        <Provider value={clienteCuaderno}>
          <ElDiccionario />
          <TusInvestigaciones />
          <TusRecursos />
        </Provider>
      )}
      <section>
        <header>
          <h2>Colecciones</h2>
          <p className="nota">Están en preparación: ya puedes ver qué reunirá cada una.</p>
        </header>
        <div>
          {error && <FalloDeCarga alReintentar={reintentar} />}
          {cargando && <Cargando texto="Abriendo la biblioteca…" />}
          {secciones && (
            <div className="grupos">
              {agrupar(secciones).map((grupo) => (
                <section key={grupo.nombre}>
                  <h3>{grupo.nombre}</h3>
                  <ul>
                    {grupo.secciones.map(({ slug, nombre, resumen }) => (
                      <li key={slug} style={{ '--seccion': colorDeTema(slug) } as CSSProperties}>
                        <Link to={`/biblioteca/${slug}`} viewTransition {...alSenalar(slug)}>
                          <strong>{nombre}</strong>
                          <span>{resumen}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
