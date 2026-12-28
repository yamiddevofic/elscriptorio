import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import type { EscenaDelEstante } from '../escena/estante.ts';
import type { Obra } from '../estante.ts';

interface Props {
  /** Nulo mientras se cargan: el estante aparece ya completo. */
  obras: Obra[] | null;
  senalada: string | null;
  alSenalar(id: string | null): void;
}

/**
 * Las obras de la Biblioteca como libros en un estante. Es otra forma de mirar la lista de abajo:
 * no añade nada que no esté en ella, y sin WebGL no aparece.
 */
export function Estante({ obras, senalada, alSenalar }: Props) {
  const marco = useRef<HTMLDivElement>(null);
  const escena = useRef<EscenaDelEstante | null>(null);
  const [disponible, setDisponible] = useState(true);
  const navegar = useNavigate();

  useEffect(() => {
    if (!obras || !marco.current) return;
    const control = new AbortController();
    // Al retirar la escena se libera su lienzo, que ya no sirve para otra: cada una trae el suyo.
    const lienzo = document.createElement('canvas');
    marco.current.replaceChildren(lienzo);
    const montar = async () => {
      const { montarEstante } = await import('../escena/estante.ts');
      if (control.signal.aborted) return;
      const montada = await montarEstante(
        lienzo,
        obras,
        {
          alSenalar,
          alAbrir: (id) => {
            const ruta = obras.find((o) => o.id === id)?.ruta;
            if (ruta) navegar(ruta, { viewTransition: true });
          },
        },
        control.signal,
      );
      if (control.signal.aborted) return;
      escena.current = montada;
      setDisponible(montada !== null);
    };
    montar().catch((error) => {
      console.warn('No se pudo dibujar el estante.', error);
      setDisponible(false);
    });
    return () => {
      control.abort();
      escena.current = null;
    };
  }, [obras, alSenalar, navegar]);

  useEffect(() => escena.current?.senalar(senalada), [senalada]);

  if (!disponible) return null;
  const obra = obras?.find((o) => o.id === senalada);
  return (
    <div className="estante" aria-hidden="true">
      <div className="estante-escena" ref={marco} />
      <p className="estante-rotulo" key={obra?.id ?? 'ninguna'}>
        {obra ? (
          <Link to={obra.ruta} tabIndex={-1} viewTransition>
            <strong>{obra.titulo}</strong>
            <span>{obra.detalle}</span>
          </Link>
        ) : (
          <span>Elige un libro para ver qué es.</span>
        )}
      </p>
    </div>
  );
}
