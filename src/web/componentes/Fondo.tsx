import { useEffect, useRef } from 'react';

/** Fondo de la portada. Llega después que la página: sin él, todo lo demás funciona igual. */
export function Fondo() {
  const lienzo = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const control = new AbortController();
    const montar = async () => {
      const escena = await import('../escena/index.ts');
      const nodo = lienzo.current;
      if (!nodo || control.signal.aborted) return;
      const contenido = document.querySelectorAll(
        '.portada :is(h1, .lema, .campo, .portada-temas)',
      );
      await escena.montar(nodo, [...contenido], control.signal);
    };
    // Es un adorno: si no se puede cargar, la portada se queda con el fondo liso.
    montar().catch((error) => console.warn('No se pudo dibujar el fondo.', error));
    return () => control.abort();
  }, []);

  return (
    <div className="fondo" aria-hidden="true">
      <canvas ref={lienzo} />
    </div>
  );
}
