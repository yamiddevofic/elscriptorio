import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useQuery } from 'urql';
import { alejarse, cercania } from '../acercarse.ts';
import { LIBRO_PUBLICO } from '../consultas.ts';
import { useCuaderno } from '../cuaderno.ts';
import type { Scriptorio } from '../escena/scriptorio.ts';
import { libroDeLaMesa } from '../pliegos.ts';
import { detenerLimiteTelon, levantarTelon, reiniciarLimiteTelon } from '../telon.ts';
import { elegirTema, esOscuro } from '../tema.ts';
import { entrarAlLibro } from '../umbral.ts';
import { useLibroAntiguo } from '../usos.ts';
import { Mando } from './Mando.tsx';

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
  const libro = useMemo(() => libroDeLaMesa(antiguo), [antiguo]);
  const [lista, setLista] = useState(false);
  // Qué libro hay sobre la mesa se sabe al preguntar: montar antes sería hacerlo dos veces.
  const sabido = !useQuery({ query: LIBRO_PUBLICO })[0].fetching && listo;

  const entrar = useCallback(
    async (ruta: string) => {
      const entro = await entrarAlLibro();
      navegar(ruta, { viewTransition: !entro });
    },
    [navegar],
  );

  // Se llega siempre desde la sala, y Escape da un paso atrás.
  useEffect(() => {
    const dejar = cercania.suscribir(() => {
      escena.current?.mirarDesde(cercania.leer() ?? 'sala');
    });
    const escapar = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !cercania.leer()) return;
      if (
        document.querySelector('dialog[open], .sugerencias, .scrib-panel, nav[data-abierto=true]')
      )
        return;
      alejarse();
    };
    document.addEventListener('keydown', escapar);
    return () => {
      dejar();
      document.removeEventListener('keydown', escapar);
      cercania.poner(null);
    };
  }, []);

  useEffect(() => {
    if (!sabido || !marco.current) {
      reiniciarLimiteTelon();
      return;
    }
    detenerLimiteTelon();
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
          libro,
          contenido: [
            ...document.querySelectorAll('.portada :is(h1, .lema, .campo, .portada-temas)'),
          ],
          rotulos: [...document.querySelectorAll('.portada :is(h1, .lema)')],
          hojas: () => [...document.querySelectorAll('.presentacion [data-hoja]')],
          rotulo: rotulo.current,
          nombres: {
            vela: 'La vela: día o noche',
            antorchas: 'Las antorchas: día o noche',
            libros: 'La Biblioteca',
            estantes: 'La Biblioteca',
            ...(disponible && { cuaderno: 'Tu cuaderno' }),
          },
          ir: entrar,
          acercar: cercania.poner,
          tocar(cosa) {
            if (cosa === 'vela' || cosa === 'antorchas')
              return elegirTema(esOscuro() ? 'claro' : 'oscuro');
            navegar(cosa === 'cuaderno' ? '/cuaderno' : '/biblioteca', { viewTransition: true });
          },
        },
        control.signal,
      );
      if (escena.current) setLista(true);
    };
    // Es un adorno: si no se puede cargar, la portada se queda con el fondo liso.
    montar()
      .catch((error) => console.warn('No se pudo dibujar el scriptorio.', error))
      .finally(() => !control.signal.aborted && levantarTelon());
    return () => {
      control.abort();
      escena.current = null;
      setLista(false);
    };
  }, [navegar, entrar, libro, sabido, disponible]);

  return (
    <>
      <div className="fondo" aria-hidden="true">
        <div className="fondo-lienzo" ref={marco} />
        <p className="rotulo" ref={rotulo} />
      </div>
      <Mando
        libro={libro}
        lista={lista}
        pasar={(paso) => escena.current?.pasar(paso)}
        alElegir={async (pliego, ruta) => {
          cercania.poner('libro');
          await escena.current?.abrirPor(pliego);
          if (ruta) entrar(ruta);
        }}
      />
    </>
  );
}
