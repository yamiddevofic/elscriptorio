import type { CSSProperties, ReactNode } from 'react';

/** Mismo trazo que el icono de la aplicación: línea del color del texto y macizos para dar peso. */
const Dibujo = ({ children }: { children: ReactNode }) => (
  <svg className="dibujo" viewBox="0 0 96 96" aria-hidden="true">
    {children}
  </svg>
);

export function Libro() {
  return (
    <Dibujo>
      <path className="lleno" d="M9 45v39c15-3 29-2 39 5 10-7 24-8 39-5V45z" />
      <path d="M48 46C39 39 27 37 14 40v37c13-3 25-1 34 6 9-7 21-9 34-6V40c-13-3-25-1-34 6z" />
      <path className="hoja-que-pasa" d="M48 46c9-7 21-9 34-6v37c-13-3-25-1-34 6z" />
      <path d="M48 46v37" />
      <path className="cruz" d="M48 7v24M39.5 15.5h17" />
    </Dibujo>
  );
}

export function Caliz() {
  return (
    <Dibujo>
      <g className="hostia">
        <circle cx="48" cy="21" r="12" />
        <path d="M48 15v12M42 21h12" />
      </g>
      <path className="rayos" d="M27 21h-7M69 21h7M32 6.5l-4-4M64 6.5l4-4" />
      <path d="M26 41h44c0 17-9 25-22 25s-22-8-22-25z" />
      <path className="lleno" d="M28 47h40c-2 12-9 17-20 17s-18-5-20-17z" />
      <path d="M48 66v15" />
      <circle className="lleno" cx="48" cy="73" r="3.5" />
      <path className="lleno" d="M31 88c0-5 8-7.5 17-7.5s17 2.5 17 7.5z" />
    </Dibujo>
  );
}

export function Tablas() {
  return (
    <Dibujo>
      <path
        className="lleno"
        d="M16 86V35c0-11 7-17 17-17 7 0 12 3 15 8 3-5 9-8 16-8 10 0 17 6 17 17v51z"
      />
      <path d="M11 82V32c0-11 7-18 17-18s17 7 17 18v50z" />
      <path d="M45 82V32c0-11 7-18 17-18s17 7 17 18v50z" />
      {[36, 46, 56, 66].map((y, i) => (
        <path
          key={y}
          className="escrito"
          style={{ '--linea': i } as CSSProperties}
          d={`M19 ${y}h${i === 3 ? 10 : 18}M53 ${y}h${i === 3 ? 10 : 18}`}
          pathLength={1}
        />
      ))}
    </Dibujo>
  );
}

export function Corazon() {
  const contorno =
    'M46 80C25 65 12 53 12 37c0-11 8-19 18-19 7 0 13 4 16 10 3-6 9-10 16-10 10 0 18 8 18 19 0 16-13 28-34 43z';
  return (
    <Dibujo>
      <g className="corazon">
        <path className="lleno" d={contorno} transform="translate(5 5)" />
        <path d={contorno} />
        <path d="M22 38c0-6 3-10 8.5-10.5" />
      </g>
    </Dibujo>
  );
}

export function Balanza() {
  return (
    <Dibujo>
      <path d="M48 16v64" />
      <path className="lleno" d="M29 88c0-6 7-9 19-9s19 3 19 9z" />
      <g className="brazo">
        <path d="M17 28h62" />
        {[17, 79].map((x) => (
          <g key={x} className="platillo" style={{ transformOrigin: `${x}px 28px` }}>
            <path d={`M${x} 28l-11 27M${x} 28l11 27`} />
            <path className="lleno" d={`M${x - 14} 55h28c0 8-6 12-14 12s-14-4-14-12z`} />
          </g>
        ))}
      </g>
      <circle cx="48" cy="14" r="5" />
    </Dibujo>
  );
}

export function Vela() {
  return (
    <Dibujo>
      <path className="rayos" d="M25 27h-8M71 27h8M30 11l-5-5M66 11l5-5" />
      <g className="llama">
        <path d="M48 6c8 10 11 15 11 21a11 11 0 0 1-22 0c0-6 3-11 11-21z" />
        <path className="lleno" d="M48 21c3 4 4.5 6 4.5 9a4.5 4.5 0 0 1-9 0c0-3 1.5-5 4.5-9z" />
      </g>
      <path d="M48 38v8" />
      <path d="M38 47h20v33H38z" />
      <path d="M38 52c4 0 4 9 7.5 9s2.5-9 6-9" />
      <path className="lleno" d="M22 79h52c0 6-5 9-11 9H33c-6 0-11-3-11-9z" />
    </Dibujo>
  );
}
