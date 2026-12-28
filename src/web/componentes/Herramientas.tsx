import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';
import { mismaSeleccionAstete } from '../../dominio/anotacion-astete.ts';
import { compartirFragmento, compartirTextoAstete } from '../compartir.ts';
import { borrarAnotacionAstete, crearAnotacionAstete, useCuaderno } from '../cuaderno.ts';
import {
  activo,
  type Comentario,
  comentando,
  comentandoAstete,
  compartiendo,
  fragmento,
  leerFragmento,
  leerSeleccion,
  leerTexto,
  preguntando,
  textoActivo,
} from '../pasaje.ts';
import { Acciones } from './Acciones.tsx';
import { Borrar } from './Borrar.tsx';
import { Compartir } from './Compartir.tsx';
import { Dialogo } from './Dialogo.tsx';
import { FormularioAnotacionAstete } from './FormularioAnotacionAstete.tsx';
import { FormularioApunte } from './FormularioApunte.tsx';
import { Icono } from './Iconos.tsx';

/** Lo que tarda en asentarse una selección que se está ajustando con el dedo o el teclado. */
const REPOSO = 140;
/** Sitio que necesita la barra por encima del texto. */
const ALTO = 64;

/** Herramientas de lectura. Hay una sola copia y sirve a cualquier página con numerales. */
export function Herramientas() {
  const comentario = comentando.usar();
  const comentarioAstete = comentandoAstete.usar();
  return (
    <>
      <Flotante />
      {comentario && (
        <Comentar key={comentario.apunte ?? comentario.inicio} comentario={comentario} />
      )}
      {comentarioAstete && (
        <Dialogo
          titulo={comentarioAstete.anotacion ? 'Cambiar comentario de Astete' : 'Comentar Astete'}
          alCerrar={() => comentandoAstete.poner(null)}
        >
          <blockquote className="cita-breve">{comentarioAstete.seleccion.texto}</blockquote>
          {comentarioAstete.seleccion.rango && (
            <FormularioAnotacionAstete
              rango={comentarioAstete.seleccion.rango}
              cita={comentarioAstete.seleccion.texto}
              anotacion={comentarioAstete.anotacion}
              alTerminar={() => comentandoAstete.poner(null)}
              alCancelar={() => comentandoAstete.poner(null)}
            />
          )}
        </Dialogo>
      )}
      <Compartir />
    </>
  );
}

function Flotante() {
  const pasaje = activo.usar();
  const suelto = textoActivo.usar();
  const trozo = fragmento.usar();
  const nodo = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let pulsado = false;
    let reloj: ReturnType<typeof setTimeout>;
    const revisar = () => {
      clearTimeout(reloj);
      reloj = setTimeout(() => {
        if (pulsado) return;
        const nuevo = leerSeleccion();
        // Sobre un subrayado no hay nada seleccionado: se cierra al tocar fuera.
        if (nuevo || !activo.leer()?.apunte) activo.poner(nuevo);
        const texto = nuevo ? null : leerTexto();
        textoActivo.poner(texto);
        fragmento.poner(nuevo || texto ? null : leerFragmento());
      }, REPOSO);
    };
    const alPulsar = (e: PointerEvent) => {
      pulsado = true;
      if (!nodo.current?.contains(e.target as Node) && activo.leer()?.apunte) activo.poner(null);
    };
    const alSoltar = () => {
      pulsado = false;
      revisar();
    };
    const alMenuDeSeleccion = () => {
      // Safari y algunos navegadores móviles abren su menú después del pointerup.
      pulsado = false;
      revisar();
    };
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      activo.poner(null);
      textoActivo.poner(null);
      fragmento.poner(null);
    };
    // En el chat, la conversación se desplaza por dentro: la barra sigue a lo seleccionado.
    const alDesplazar = () => {
      if (fragmento.leer() || textoActivo.leer()) revisar();
    };
    document.addEventListener('selectionchange', revisar);
    document.addEventListener('scroll', alDesplazar, { capture: true, passive: true });
    document.addEventListener('pointerdown', alPulsar);
    document.addEventListener('pointerup', alSoltar);
    document.addEventListener('pointercancel', alSoltar);
    document.addEventListener('touchend', alSoltar, { passive: true });
    document.addEventListener('contextmenu', alMenuDeSeleccion);
    document.addEventListener('keydown', alTeclear);
    return () => {
      clearTimeout(reloj);
      document.removeEventListener('selectionchange', revisar);
      document.removeEventListener('scroll', alDesplazar, { capture: true });
      document.removeEventListener('pointerdown', alPulsar);
      document.removeEventListener('pointerup', alSoltar);
      document.removeEventListener('pointercancel', alSoltar);
      document.removeEventListener('touchend', alSoltar);
      document.removeEventListener('contextmenu', alMenuDeSeleccion);
      document.removeEventListener('keydown', alTeclear);
    };
  }, []);

  // Un subrayado se abre pulsándolo: el foco pasa a sus acciones y vuelve al cerrarlas.
  const abierto = pasaje?.apunte;
  useEffect(() => {
    if (!abierto) return;
    const anterior = document.activeElement;
    nodo.current?.querySelector('button')?.focus({ preventScroll: true });
    return () => {
      if (
        anterior instanceof HTMLElement &&
        anterior.isConnected &&
        !document.querySelector('dialog[open]')
      )
        anterior.focus({ preventScroll: true });
    };
  }, [abierto]);

  const lugar = (pasaje ?? suelto ?? trozo)?.lugar;
  if (!lugar) return null;
  const { x, arriba, abajo } = lugar;
  const cabe = arriba - window.scrollY > ALTO;
  return (
    <div
      ref={nodo}
      role="toolbar"
      aria-label={pasaje ? 'Acciones sobre el pasaje' : 'Acciones sobre el fragmento'}
      className="flotante"
      data-debajo={!cabe || undefined}
      style={{ '--x': `${x}px`, '--y': `${cabe ? arriba : abajo}px` } as CSSProperties}
      // Sin esto, pulsar un botón desharía la selección.
      onMouseDown={(e) => e.preventDefault()}
    >
      {pasaje ? (
        <Acciones pasaje={pasaje} apunte={pasaje.apunte} />
      ) : suelto ? (
        suelto.fuente === 'astete' && suelto.rango ? (
          <AccionesAstete texto={suelto} />
        ) : (
          <button
            type="button"
            className="con-icono"
            onClick={() => {
              const { origen, texto, numero } = suelto;
              preguntando.poner({ origen, texto, numero });
              window.getSelection()?.removeAllRanges();
              textoActivo.poner(null);
            }}
          >
            <Icono nombre="preguntar" /> Preguntar a {NOMBRE_AGENTE}
          </button>
        )
      ) : (
        trozo && (
          <button
            type="button"
            className="con-icono"
            onClick={() => {
              compartiendo.poner(compartirFragmento(trozo));
              window.getSelection()?.removeAllRanges();
              fragmento.poner(null);
            }}
          >
            <Icono nombre="compartir" /> Compartir fragmento
          </button>
        )
      )}
    </div>
  );
}

function AccionesAstete({ texto }: { texto: NonNullable<ReturnType<typeof leerTexto>> }) {
  const { disponible, requiereCuenta, autenticada, anotacionesAstete } = useCuaderno();
  const navegar = useNavigate();
  const { pathname, search, hash } = useLocation();
  const [aviso, setAviso] = useState('');
  const [guardando, setGuardando] = useState(false);
  const rango = texto.rango;
  if (!rango) return null;
  const anotacion = anotacionesAstete.find((a) => mismaSeleccionAstete(a, rango));
  const puedeAnotar = disponible && (!requiereCuenta || autenticada);
  const cerrar = () => {
    window.getSelection()?.removeAllRanges();
    textoActivo.poner(null);
  };
  const iniciarSesion = () => {
    cerrar();
    navegar('/ingresar', { state: { volver: `${pathname}${search}${hash}` } });
  };

  return (
    <>
      {puedeAnotar && !anotacion && (
        <button
          type="button"
          aria-label="Subrayar fragmento de Astete"
          title="Subrayar"
          disabled={guardando}
          onClick={async () => {
            setGuardando(true);
            const creado = await crearAnotacionAstete({ ...rango, cita: texto.texto, texto: '' });
            setGuardando(false);
            if (creado) cerrar();
            else setAviso('No se pudo guardar el subrayado. Inténtalo otra vez.');
          }}
        >
          <Icono nombre="subrayar" />
        </button>
      )}
      {puedeAnotar ? (
        <button
          type="button"
          aria-label={anotacion ? 'Cambiar comentario de Astete' : 'Comentar fragmento de Astete'}
          title="Comentar"
          onClick={() => {
            comentandoAstete.poner({ seleccion: texto, ...(anotacion && { anotacion }) });
            cerrar();
          }}
        >
          <Icono nombre="comentar" />
        </button>
      ) : requiereCuenta ? (
        <>
          <button
            type="button"
            aria-label="Iniciar sesión para subrayar"
            title="Inicia sesión para subrayar"
            onClick={iniciarSesion}
          >
            <Icono nombre="subrayar" />
          </button>
          <button
            type="button"
            aria-label="Iniciar sesión para comentar"
            title="Inicia sesión para comentar"
            onClick={iniciarSesion}
          >
            <Icono nombre="comentar" />
          </button>
        </>
      ) : null}
      {anotacion && puedeAnotar && (
        <Borrar
          texto="Quitar"
          confirmar="Sí, quitar"
          etiqueta="Quitar subrayado"
          alBorrar={() =>
            void borrarAnotacionAstete(anotacion.id).then((borrada) => {
              if (borrada) cerrar();
              else setAviso('No se pudo quitar el subrayado. Inténtalo otra vez.');
            })
          }
        />
      )}
      <button
        type="button"
        aria-label={`Preguntar a ${NOMBRE_AGENTE} sobre este fragmento`}
        title="Preguntar"
        onClick={() => {
          preguntando.poner({ origen: texto.origen, texto: texto.texto });
          cerrar();
        }}
      >
        <Icono nombre="preguntar" />
      </button>
      <button
        type="button"
        aria-label="Compartir fragmento de Astete"
        title="Compartir"
        onClick={() => {
          compartiendo.poner(compartirTextoAstete(texto));
          cerrar();
        }}
      >
        <Icono nombre="compartir" />
      </button>
      {aviso && <span role="status">{aviso}</span>}
    </>
  );
}

function Comentar({ comentario }: { comentario: Comentario }) {
  const { apuntes } = useCuaderno();
  const previo = apuntes.find((a) => a.id === comentario.apunte);
  const cerrar = () => comentando.poner(null);
  return (
    <Dialogo titulo={`Comentar el numeral ${comentario.numero}`} alCerrar={cerrar}>
      <blockquote className="cita-breve">{comentario.cita}</blockquote>
      <FormularioApunte
        apunte={previo}
        lugar={comentario}
        rotulo="Tu comentario"
        alTerminar={cerrar}
        alCancelar={cerrar}
      />
    </Dialogo>
  );
}
