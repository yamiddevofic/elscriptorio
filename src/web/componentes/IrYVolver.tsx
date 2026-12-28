import { useNavigate, useNavigationType } from 'react-router';
import { Icono } from './Iconos.tsx';

/** El lugar más avanzado al que se ha llegado: hasta ahí se puede volver a adelantar. */
let tope = 0;

/** El enrutador numera cada visita en el historial de la pestaña. */
const aqui = (): number => window.history.state?.idx ?? 0;

/** Regresa a lo que se consultó antes, sea un numeral, un documento o una búsqueda, o adelanta. */
export function IrYVolver() {
  const navegar = useNavigate();
  const nueva = useNavigationType() === 'PUSH';
  const lugar = aqui();
  // Al abrir algo nuevo, lo que hubiera por delante deja de existir.
  tope = nueva ? lugar : Math.max(tope, lugar);
  return (
    <fieldset className="ir-y-volver">
      <legend className="solo-lector">Lo que has consultado</legend>
      <button
        type="button"
        aria-label="Regresar"
        title="Regresar"
        disabled={lugar === 0}
        onClick={() => navegar(-1)}
      >
        <Icono nombre="anterior" />
      </button>
      <button
        type="button"
        aria-label="Adelantar"
        title="Adelantar"
        disabled={lugar >= tope}
        onClick={() => navegar(1)}
      >
        <Icono nombre="siguiente" />
      </button>
    </fieldset>
  );
}
