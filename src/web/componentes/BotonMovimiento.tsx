import { detenerMovimiento, useMovimiento } from '../movimiento.ts';

/** Lo que se mueve solo tiene que poder detenerse (WCAG 2.2.2). */
export function BotonMovimiento() {
  const { quieto, loDecideElSistema } = useMovimiento();
  if (loDecideElSistema) return null;
  const nombre = quieto ? 'Reanudar las animaciones' : 'Detener las animaciones';
  return (
    <button
      type="button"
      className="boton-redondo"
      aria-label={nombre}
      title={nombre}
      onClick={() => detenerMovimiento(!quieto)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {quieto ? <path d="M9 6.5v11l8.5-5.5z" /> : <path d="M9 7v10M15 7v10" />}
      </svg>
    </button>
  );
}
