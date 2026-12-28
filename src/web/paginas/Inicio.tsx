import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { cercania, sinBarra } from '../acercarse.ts';
import { Barra } from '../componentes/Barra.tsx';
import { Fondo } from '../componentes/Fondo.tsx';
import { Presentacion } from '../componentes/Presentacion.tsx';
import { useLibroAntiguo, useRutaCatecismo } from '../usos.ts';

export function Inicio() {
  const libro = useLibroAntiguo();
  const rutaCatecismo = useRutaCatecismo();
  const portada = useRef<HTMLDivElement>(null);
  const cerca = cercania.usar();
  const oculta = sinBarra.usar();

  // Al dejar atrás la barra, la cabecera ofrece la suya. En el teléfono taparía lo que se lee.
  useEffect(() => {
    const barra = portada.current?.querySelector('.barra');
    const campo = barra?.querySelector('.campo');
    if (!barra || !campo) return;
    const ancha = window.matchMedia('(min-width: 48.01rem)');
    let fuera = false;
    // Mientras se escribe en ella no se cambia por la otra: se perdería lo escrito.
    const decidir = () =>
      sinBarra.poner(
        fuera && ancha.matches && !barra.contains(document.activeElement) ? true : null,
      );
    const alSalir = () => requestAnimationFrame(decidir);
    const vigia = new IntersectionObserver((avisos) => {
      fuera = !avisos.at(-1)?.isIntersecting;
      decidir();
    });
    vigia.observe(campo);
    barra.addEventListener('focusout', alSalir);
    return () => {
      vigia.disconnect();
      barra.removeEventListener('focusout', alSalir);
      sinBarra.poner(null);
    };
  }, []);

  return (
    <>
      <title>El Scriptorio</title>
      <Fondo />
      <div className="portada" ref={portada} data-aparte={cerca || oculta ? '' : undefined}>
        <h1>¿Qué quieres comprender hoy?</h1>
        <p className="lema">
          El Scriptorio es una biblioteca católica para estudiar: busca en{' '}
          {libro
            ? `el catecismo de ${libro.autor}, de ${libro.anio},`
            : 'el Catecismo y sus fuentes,'}{' '}
          o pregúntale a Antonio.
        </p>
        <Barra portada />
        <div className="portada-temas">
          <Link className="enlace" to={rutaCatecismo} viewTransition>
            o explorar por temas
          </Link>
        </div>
      </div>
      <Presentacion />
    </>
  );
}
