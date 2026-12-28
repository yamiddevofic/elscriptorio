import { Emblema } from './Emblema.tsx';
import { Lema } from './Lema.tsx';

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
