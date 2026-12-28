import type { ReactNode } from 'react';
import type { Adjunto } from '../../dominio/adjunto.ts';

/** El fragmento sobre el que se pregunta, con su procedencia. */
export function TextoAdjunto({ adjunto, children }: { adjunto: Adjunto; children?: ReactNode }) {
  return (
    <figure className="adjunto">
      <figcaption>{adjunto.origen}</figcaption>
      <blockquote>{adjunto.texto}</blockquote>
      {children}
    </figure>
  );
}
