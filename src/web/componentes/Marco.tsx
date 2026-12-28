import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router';
import { cercania, sinBarra } from '../acercarse.ts';
import { useCuaderno } from '../cuaderno.ts';
import { frenar } from '../desplazamiento.ts';
import { levantarTelon, prepararTelon } from '../telon.ts';
import { useRutaCatecismo } from '../usos.ts';
import { Barra } from './Barra.tsx';
import { Emblema } from './Emblema.tsx';
import { Herramientas } from './Herramientas.tsx';
import { IrYVolver } from './IrYVolver.tsx';
import { Pie } from './Pie.tsx';
import { Scrib } from './Scrib.tsx';

export function Marco() {
  const { pathname, search, hash, key } = useLocation();
  const navegar = useNavigate();
  const { disponible, requiereCuenta, autenticada } = useCuaderno();
  const rutaCatecismo = useRutaCatecismo();
  // El catecismo antiguo cuelga de la Biblioteca; donde es el del menú, solo se señala ese.
  const enElCatecismo = pathname.startsWith(rutaCatecismo);
  const contenido = useRef<HTMLElement>(null);
  const botonMenu = useRef<HTMLButtonElement>(null);
  const navegacion = useRef<HTMLElement>(null);
  const anterior = useRef(pathname);
  const rutaAnteriorTelon = useRef(pathname);
  const visita = useRef(key);
  const regresoConfiguracion = useRef('/');
  const [menuMovil, setMenuMovil] = useState(false);
  const cerca = cercania.usar();
  const abajo = sinBarra.usar();
  const conBarra = pathname !== '/' || !!cerca || !!abajo;
  const configuracionAbierta =
    pathname === '/configuracion' || pathname.startsWith('/configuracion/');

  // `ScrollRestoration` ya ha colocado la página nueva: el impulso de la anterior no la mueve.
  useLayoutEffect(() => {
    if (visita.current === key) return;
    visita.current = key;
    // Otra consulta del mismo estudio: la página ya va de camino a ella.
    if (pathname === '/estudio' && anterior.current === pathname) return;
    frenar();
  }, [key, pathname]);

  // Al volver a la portada se cubre primero; el scriptorio lo levanta cuando termina de cargar.
  useLayoutEffect(() => {
    const regresaALaPortada = pathname === '/' && rutaAnteriorTelon.current !== '/';
    rutaAnteriorTelon.current = pathname;
    if (pathname === '/') {
      if (regresaALaPortada) prepararTelon();
    } else levantarTelon({ deUnaVez: true });
  }, [pathname]);

  // Al cambiar de página, el foco va al contenido para que el lector de pantalla lo anuncie.
  useEffect(() => {
    if (anterior.current === pathname) return;
    anterior.current = pathname;
    setMenuMovil(false);
    contenido.current?.focus({ preventScroll: true });
  }, [pathname]);

  useEffect(() => {
    if (!configuracionAbierta) regresoConfiguracion.current = `${pathname}${search}${hash}`;
  }, [configuracionAbierta, pathname, search, hash]);

  useEffect(() => {
    if (!menuMovil) return;
    const escapar = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return;
      setMenuMovil(false);
      botonMenu.current?.focus({ preventScroll: true });
    };
    document.addEventListener('keydown', escapar);
    return () => document.removeEventListener('keydown', escapar);
  }, [menuMovil]);

  useEffect(() => {
    if (!menuMovil) return;
    const cerrarFuera = (evento: PointerEvent) => {
      const objetivo = evento.target;
      if (
        objetivo instanceof Node &&
        (navegacion.current?.contains(objetivo) || botonMenu.current?.contains(objetivo))
      )
        return;
      setMenuMovil(false);
    };
    document.addEventListener('pointerdown', cerrarFuera);
    return () => document.removeEventListener('pointerdown', cerrarFuera);
  }, [menuMovil]);

  return (
    <div className="marco">
      <a className="saltar" href="#contenido">
        Ir al contenido
      </a>
      <header className="cabecera" data-fija={(pathname === '/' && abajo) || undefined}>
        <Link to="/" className="marca">
          <Emblema />
          <span>El Scriptorio</span>
        </Link>
        <button
          ref={botonMenu}
          type="button"
          className="menu-toggle"
          aria-label={menuMovil ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menuMovil}
          aria-controls="navegacion-principal"
          onClick={() => setMenuMovil((abierto) => !abierto)}
        >
          <span className="menu-icono" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </button>
        <nav
          ref={navegacion}
          id="navegacion-principal"
          aria-label="Principal"
          data-abierto={menuMovil ? 'true' : 'false'}
        >
          <span className="menu-titulo">Navegación</span>
          <NavLink to={rutaCatecismo} viewTransition onClick={() => setMenuMovil(false)}>
            Catecismo
          </NavLink>
          <NavLink
            to="/biblioteca"
            end={enElCatecismo}
            viewTransition
            onClick={() => setMenuMovil(false)}
          >
            Biblioteca
          </NavLink>
          {disponible && (
            <NavLink to="/cuaderno" viewTransition onClick={() => setMenuMovil(false)}>
              Cuaderno
            </NavLink>
          )}
          {disponible && requiereCuenta && (
            <NavLink to="/ingresar" viewTransition onClick={() => setMenuMovil(false)}>
              {autenticada ? 'Mi cuenta' : 'Ingresar'}
            </NavLink>
          )}
          <NavLink
            to="/configuracion"
            className="ajustes"
            aria-label={configuracionAbierta ? 'Cerrar configuración' : 'Abrir configuración'}
            aria-expanded={configuracionAbierta}
            title={configuracionAbierta ? 'Cerrar configuración' : 'Abrir configuración'}
            viewTransition
            onClick={(evento) => {
              setMenuMovil(false);
              if (configuracionAbierta) {
                evento.preventDefault();
                const vuelveALaPortada =
                  new URL(regresoConfiguracion.current, window.location.origin).pathname === '/';
                navegar(regresoConfiguracion.current, { viewTransition: !vuelveALaPortada });
              } else {
                regresoConfiguracion.current = `${pathname}${search}${hash}`;
              }
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 7.5h9M19 7.5h1M4 16.5h1M11 16.5h9" />
              <circle cx="16" cy="7.5" r="2.6" />
              <circle cx="8" cy="16.5" r="2.6" />
            </svg>
            <span className="etiqueta-ajustes">
              {configuracionAbierta ? 'Cerrar configuración' : 'Configuración'}
            </span>
          </NavLink>
        </nav>
        {conBarra && (
          <div className="cabecera-busqueda">
            {pathname !== '/' && <IrYVolver />}
            <Barra />
          </div>
        )}
      </header>
      <main id="contenido" ref={contenido} tabIndex={-1}>
        <Outlet />
      </main>
      {pathname === '/' && <Pie />}
      <Herramientas />
      <Scrib />
      <ScrollRestoration />
    </div>
  );
}
