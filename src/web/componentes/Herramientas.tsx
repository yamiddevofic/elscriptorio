import { type CSSProperties, useEffect, useRef } from 'react';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';
import { compartirFragmento } from '../compartir.ts';
import { useCuaderno } from '../cuaderno.ts';
import {
  activo,
  type Comentario,
  comentando,
  compartiendo,
  fragmento,
  leerFragmento,
  leerSeleccion,
  leerTexto,
  preguntando,
  textoActivo,
} from '../pasaje.ts';
import { Acciones } from './Acciones.tsx';
import { Compartir } from './Compartir.tsx';
import { Dialogo } from './Dialogo.tsx';
import { FormularioApunte } from './FormularioApunte.tsx';
import { Icono } from './Iconos.tsx';

/** Lo que tarda en asentarse una selección que se está ajustando con el dedo o el teclado. */
const REPOSO = 140;
/** Sitio que necesita la barra por encima del texto. */
const ALTO = 64;

/** Herramientas de lectura. Hay una sola copia y sirve a cualquier página con numerales. */
export function Herramientas() {
  const comentario = comentando.usar();
  return (
    <>
      <Flotante />
      {comentario && (
        <Comentar key={comentario.apunte ?? comentario.inicio} comentario={comentario} />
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
    document.addEventListener('keydown', alTeclear);
    return () => {
      clearTimeout(reloj);
      document.removeEventListener('selectionchange', revisar);
      document.removeEventListener('scroll', alDesplazar, { capture: true });
      document.removeEventListener('pointerdown', alPulsar);
      document.removeEventListener('pointerup', alSoltar);
      document.removeEventListener('pointercancel', alSoltar);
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
