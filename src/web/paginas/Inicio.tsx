import { Link } from 'react-router';
import { Barra } from '../componentes/Barra.tsx';
import { BotonMovimiento } from '../componentes/BotonMovimiento.tsx';
import { Fondo } from '../componentes/Fondo.tsx';
import { Presentacion } from '../componentes/Presentacion.tsx';
import { useLibroAntiguo, useRutaCatecismo } from '../usos.ts';

export function Inicio() {
  const libro = useLibroAntiguo();
  const rutaCatecismo = useRutaCatecismo();
  return (
    <>
      <title>El Scriptorio</title>
      <Fondo />
      <div className="portada">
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
      <div className="portada-pie">
        <BotonMovimiento />
        <a className="bajar boton-redondo" href="#que-es">
          <span className="solo-lector">Qué es El Scriptorio</span>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 9.5 6 6 6-6" />
          </svg>
        </a>
      </div>
      <Presentacion />
    </>
  );
}
