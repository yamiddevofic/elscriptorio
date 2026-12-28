/**
 * Marca del proyecto: el dibujo de `public/icono.svg` con los colores del tema.
 * Animado, la pluma escribe dos renglones en el libro; se usa mientras algo carga.
 */
export function Emblema({ animado = false }: { animado?: boolean }) {
  return (
    <svg
      className={`emblema${animado ? ' emblema-escribiendo' : ''}`}
      viewBox="7 5 50 53"
      aria-hidden="true"
    >
      <g className="emblema-hueco">
        <path d="M31 26c-4.5-3.5-11-4.3-18-3v16.5c7-1.3 13.5-.5 18 3 4.5-3.5 11-4.3 18-3V23c-7-1.3-13.5-.5-18 3z" />
        <path d="M31 26v16" />
      </g>
      <path
        className="emblema-lleno"
        d="M9 42.5h46v5.5H9zM13 48h38v7.5h-8.5c0-4-4.5-5.5-10.5-5.5s-10.5 1.5-10.5 5.5H13z"
      />
      {animado && (
        <g className="emblema-renglones">
          <path pathLength={1} d="M17.5 29.4c3-.3 6.3 0 9 1.1" />
          <path pathLength={1} d="M17.5 34.4c2.5-.2 5 0 7.2.8" />
        </g>
      )}
      <g className="emblema-hueco emblema-pluma">
        <path d="M37 32.5C36.5 22 41.5 13 53 8.5c1 11-4 19.5-13.5 23.5z" />
        <path d="M34.5 38.5 46.5 18" />
      </g>
    </svg>
  );
}
