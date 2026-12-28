import { Emblema } from './Emblema.tsx';
import { Lema } from './Lema.tsx';

/** Lo que se ve al abrir la aplicación. `index.html` trae el mismo dibujo mientras llega el código. */
export function Arranque() {
  return (
    <div className="arranque" role="status" aria-label="Abriendo El Scriptorio">
      <Emblema animado />
      <p aria-hidden="true">
        <Lema />
      </p>
    </div>
  );
}

export function Cargando({ texto }: { texto: string }) {
  return (
    <div className="aviso cargando" role="status" aria-live="polite">
      <Emblema animado />
      <p className="cargando-texto">{texto}</p>
      <p className="cargando-lema" aria-hidden="true">
        <Lema />
      </p>
    </div>
  );
}

export function FalloDeCarga({ alReintentar }: { alReintentar(): void }) {
  return (
    <div className="aviso" role="alert">
      <p>No pudimos abrir la biblioteca. Comprueba que el servidor esté en marcha.</p>
      <button type="button" onClick={alReintentar}>
        Reintentar
      </button>
    </div>
  );
}
