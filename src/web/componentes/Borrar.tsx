import { useState } from 'react';

interface Props {
  texto?: string;
  /** Lo que se pierde, para la segunda pulsación. */
  confirmar?: string;
  /** Qué se borra, para quien no ve lo que hay alrededor. */
  etiqueta?: string;
  alBorrar(): void;
}

/** Borrar no se puede deshacer: pide una segunda pulsación en el mismo sitio. */
export function Borrar({ texto = 'Borrar', confirmar = 'Sí, borrar', etiqueta, alBorrar }: Props) {
  const [seguro, setSeguro] = useState(false);
  return (
    <button
      type="button"
      className="enlace"
      data-peligro={seguro || undefined}
      aria-label={etiqueta && !seguro ? etiqueta : undefined}
      onBlur={() => setSeguro(false)}
      onClick={() => (seguro ? alBorrar() : setSeguro(true))}
    >
      {seguro ? confirmar : texto}
    </button>
  );
}
