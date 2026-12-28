import { type ReactNode, useEffect, useId, useRef } from 'react';

interface Props {
  titulo: string;
  alCerrar(): void;
  children: ReactNode;
}

/** Ventana sobre la página. El navegador se encarga del foco, de Escape y del fondo. */
export function Dialogo({ titulo, alCerrar, children }: Props) {
  const nodo = useRef<HTMLDialogElement>(null);
  const rotulo = useId();
  useEffect(() => {
    const dialogo = nodo.current;
    dialogo?.showModal();
    return () => dialogo?.close();
  }, []);

  return (
    <dialog
      ref={nodo}
      className="dialogo"
      aria-labelledby={rotulo}
      onCancel={(e) => {
        e.preventDefault();
        alCerrar();
      }}
      onPointerDown={(e) => {
        // El propio dialogo solo recibe el toque cuando cae en el fondo.
        if (e.target === e.currentTarget) alCerrar();
      }}
    >
      <button
        className="dialogo-cerrar"
        type="button"
        aria-label={`Cerrar ${titulo}`}
        onClick={alCerrar}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      </button>
      <div>
        <h2 id={rotulo}>{titulo}</h2>
        {children}
      </div>
    </dialog>
  );
}
