import { useEffect, useRef } from 'react';
import jeronimoPequeno from '../imagenes/san-jeronimo-durero-720.avif';
import jeronimo from '../imagenes/san-jeronimo-durero-1080.avif';

/**
 * San Jerónimo, de Durero. Dominio público: The Metropolitan Museum of Art, n.º 19.73.68.
 * Recortado y sin color. Al bajar, lo componen las letras que caen del libro de la portada.
 */
export function Grabado() {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const imagen = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const control = new AbortController();
    const montar = async () => {
      const { montarGrabado } = await import('../escena/grabado.ts');
      const seccion = lienzo.current?.closest('section');
      const titulo = seccion?.querySelector('h2');
      const texto = seccion?.querySelector('.que-es-texto');
      if (!lienzo.current || !imagen.current || !titulo || !texto || control.signal.aborted) return;
      await montarGrabado(lienzo.current, imagen.current, [titulo, texto], control.signal);
    };
    // Es un adorno: si no se puede cargar, queda la imagen.
    montar().catch((error) => console.warn('No se pudo animar el grabado.', error));
    return () => control.abort();
  }, []);

  return (
    <>
      <div className="lluvia" aria-hidden="true">
        <canvas ref={lienzo} />
      </div>
      <figure className="grabado">
        <img
          ref={imagen}
          src={jeronimo}
          srcSet={`${jeronimoPequeno} 720w, ${jeronimo} 1080w`}
          sizes="(min-width: 60rem) 31rem, (max-width: 48rem) 85vw, 42rem"
          width={1080}
          height={1415}
          loading="lazy"
          decoding="async"
          alt="San Jerónimo, con aureola, escribe inclinado sobre un atril. En la sala hay ventanales, libros, un crucifijo sobre la mesa, una calavera junto a la ventana y un león echado en el suelo."
        />
        <figcaption>
          San Jerónimo, traductor de la Biblia al latín, en su gabinete. Grabado de Alberto Durero,
          1514.{' '}
          <a href="https://www.metmuseum.org/art/collection/search/336229">
            The Metropolitan Museum of Art
          </a>
        </figcaption>
      </figure>
    </>
  );
}
