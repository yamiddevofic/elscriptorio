import type { LibroDeLaMesa } from '../pliegos.ts';
import { Dialogo } from './Dialogo.tsx';

interface Props {
  libro: LibroDeLaMesa;
  alElegir(pliego: number, ruta?: string): void;
  alCerrar(): void;
}

/** El índice del libro que está sobre la mesa: se elige un capítulo y el libro se abre por ahí. */
export function Capitulos({ libro, alElegir, alCerrar }: Props) {
  // El primer pliego del Catecismo solo resume las partes, que ya encabezan esta lista.
  const pliegos = libro.pliegos.map((p, n) => ({ ...p, n })).filter((p) => p.rotulo);
  return (
    <Dialogo titulo="Ir a un capítulo" alCerrar={alCerrar}>
      <div className="capitulos">
        {pliegos.map(({ n, rotulo, titulo, entradas }, i) => (
          <section key={n}>
            {titulo !== pliegos[i - 1]?.titulo && (
              <h3>
                <button type="button" onClick={() => alElegir(n)}>
                  <small>{rotulo}</small>
                  {titulo}
                </button>
              </h3>
            )}
            <ul>
              {entradas.map((e) => (
                <li key={e.ruta}>
                  <button type="button" onClick={() => alElegir(n, e.ruta)}>
                    <span>{e.titulo}</span>
                    {e.detalle && <small>{e.detalle}</small>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Dialogo>
  );
}
