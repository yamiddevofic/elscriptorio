import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { useQuery } from 'urql';
import { LIBRO_PUBLICO } from '../consultas.ts';
import { useCuaderno } from '../cuaderno.ts';
import type { Scriptorio } from '../escena/scriptorio.ts';
import { libroDeLaMesa } from '../pliegos.ts';
import { levantarTelon } from '../telon.ts';
import { elegirTema, esOscuro } from '../tema.ts';
import { entrarAlLibro } from '../umbral.ts';
import { useLibroAntiguo } from '../usos.ts';

/**
 * El scriptorio sobre el que está la portada. Al abrir la aplicación, la pantalla de carga espera a que
 * esté completo; sin él, todo lo demás funciona igual. Es otra forma de llegar a lo que ya enlaza la página, por eso no se anuncia.
 */
export function Fondo() {
  const marco = useRef<HTMLDivElement>(null);
  const rotulo = useRef<HTMLParagraphElement>(null);
  const escena = useRef<Scriptorio | null>(null);
  const navegar = useNavigate();
  const antiguo = useLibroAntiguo();
  const { listo, disponible } = useCuaderno();
  // Qué libro hay sobre la mesa se sabe al preguntar: montar antes sería hacerlo dos veces.
  const sabido = !useQuery({ query: LIBRO_PUBLICO })[0].fetching && listo;

  useEffect(() => {
    if (!sabido || !marco.current) return;
    const control = new AbortController();
    // Al retirar la escena se pierde su lienzo: cada una trae el suyo.
    const lienzo = document.createElement('canvas');
    marco.current.replaceChildren(lienzo);
    const montar = async () => {
      const { montar: abrir } = await import('../escena/scriptorio.ts');
      if (control.signal.aborted || !rotulo.current) return;
      escena.current = await abrir(
        lienzo,
        {
          libro: libroDeLaMesa(antiguo),
          contenido: [
            ...document.querySelectorAll('.portada :is(h1, .lema, .campo, .portada-temas)'),
          ],
          hojas: () => [...document.querySelectorAll('.presentacion [data-hoja]')],
          rotulo: rotulo.current,
          nombres: {
            vela: 'La vela: día o noche',
            libros: 'La Biblioteca',
            ...(disponible && { cuaderno: 'Tu cuaderno' }),
          },
          async ir(ruta) {
            const entro = await entrarAlLibro();
            navegar(ruta, { viewTransition: !entro });
          },
          tocar(cosa) {
            if (cosa === 'vela') return elegirTema(esOscuro() ? 'claro' : 'oscuro');
            navegar(cosa === 'libros' ? '/biblioteca' : '/cuaderno', { viewTransition: true });
          },
        },
        control.signal,
      );
    };
    // Es un adorno: si no se puede cargar, la portada se queda con el fondo liso.
    montar()
      .catch((error) => console.warn('No se pudo dibujar el scriptorio.', error))
      .finally(() => !control.signal.aborted && levantarTelon());
    return () => {
      control.abort();
      escena.current = null;
    };
  }, [navegar, antiguo, sabido, disponible]);

  return (
    <>
      <div className="fondo" aria-hidden="true">
        <div className="fondo-lienzo" ref={marco} />
        <p className="rotulo" ref={rotulo} />
      </div>
      <div className="hojear" aria-hidden="true">
        <button type="button" tabIndex={-1} onClick={() => escena.current?.pasar(-1)}>
          <Punta />
        </button>
        <button type="button" tabIndex={-1} onClick={() => escena.current?.pasar(1)}>
          <Punta />
        </button>
      </div>
    </>
  );
}

const Punta = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m9.5 6 6 6-6 6" />
  </svg>
);
