import { lazy, type ReactNode, Suspense, useState } from 'react';
import { alejarse, cercania } from '../acercarse.ts';
import type { LibroDeLaMesa } from '../pliegos.ts';
import { BotonMovimiento } from './BotonMovimiento.tsx';

const Capitulos = lazy(() => import('./Capitulos.tsx').then((m) => ({ default: m.Capitulos })));

interface Props {
  libro: LibroDeLaMesa;
  /** Sin la escena no hay a qué acercarse. */
  lista: boolean;
  pasar(paso: 1 | -1): void;
  alElegir(pliego: number, ruta?: string): void;
}

/** Una sola pieza al pie de la portada: lo que ofrece depende de cuánto se haya acercado la persona. */
export function Mando({ libro, lista, pasar, alElegir }: Props) {
  const vista = cercania.usar();
  const [eligiendo, setEligiendo] = useState(false);
  return (
    <>
      <div className="portada-pie">
        <BotonMovimiento />
        <fieldset className="mando">
          <legend className="solo-lector">El scriptorio</legend>
          {lista && vista && (
            <button type="button" className="mando-icono" onClick={alejarse} title="Alejarse">
              <span className="solo-lector">Alejarse</span>
              <Trazo d="M20 12H5m6-6.5L4.500 12l6.500 6.500" />
            </button>
          )}
          {lista && !vista && (
            <button type="button" onClick={() => cercania.poner('mesa')}>
              Acercarse
            </button>
          )}
          {lista && vista === 'mesa' && (
            <button type="button" onClick={() => cercania.poner('libro')}>
              Al libro
            </button>
          )}
          {lista && vista === 'libro' && (
            <button
              type="button"
              className="mando-icono"
              onClick={() => pasar(-1)}
              title="Página anterior"
            >
              <span className="solo-lector">Página anterior</span>
              <Trazo d="m14.500 6-6 6 6 6" />
            </button>
          )}
          {lista && vista && (
            <button type="button" onClick={() => setEligiendo(true)}>
              Capítulos
            </button>
          )}
          {lista && vista === 'libro' && (
            <button
              type="button"
              className="mando-icono"
              onClick={() => pasar(1)}
              title="Página siguiente"
            >
              <span className="solo-lector">Página siguiente</span>
              <Trazo d="m9.500 6 6 6-6 6" />
            </button>
          )}
          {!vista && (
            <a className="bajar mando-icono" href="#que-es" title="Qué es El Scriptorio">
              <span className="solo-lector">Qué es El Scriptorio</span>
              <Trazo d="m6 9.500 6 6 6-6" />
            </a>
          )}
        </fieldset>
      </div>
      {eligiendo && (
        <Suspense>
          <Capitulos
            libro={libro}
            alCerrar={() => setEligiendo(false)}
            alElegir={(pliego, ruta) => {
              setEligiendo(false);
              alElegir(pliego, ruta);
            }}
          />
        </Suspense>
      )}
    </>
  );
}

const Trazo = ({ d }: { d: string }): ReactNode => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);
