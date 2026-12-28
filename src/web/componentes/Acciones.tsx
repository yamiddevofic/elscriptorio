import { useLocation, useNavigate } from 'react-router';
import { compartirPasaje } from '../compartir.ts';
import { apuntar, borrarApunte, useCuaderno } from '../cuaderno.ts';
import {
  activo,
  adjuntoDe,
  comentando,
  compartiendo,
  type Pasaje,
  preguntando,
} from '../pasaje.ts';
import { Borrar } from './Borrar.tsx';
import { Icono } from './Iconos.tsx';

interface Props {
  pasaje: Pasaje;
  /** El subrayado que ya cubre el pasaje, si lo hay. */
  apunte?: number;
  /** Si el pasaje es el numeral entero, para nombrar las acciones. */
  entero?: boolean;
}

/** Lo que se puede hacer con un pasaje: igual sobre una selección que sobre un numeral entero. */
export function Acciones({ pasaje, apunte, entero = false }: Props) {
  const { disponible, apuntes } = useCuaderno();
  const cual = entero ? `el numeral ${pasaje.numero}` : 'el pasaje';
  const previo = apuntes.find((a) => a.id === apunte);
  const cerrar = () => {
    window.getSelection()?.removeAllRanges();
    activo.poner(null);
  };

  return (
    <>
      {disponible && !previo && (
        <button
          type="button"
          aria-label={`Subrayar ${cual}`}
          title="Subrayar"
          onClick={async () => {
            // Si no se pudo guardar, las herramientas siguen a mano.
            if (await apuntar({ ...soloPasaje(pasaje), texto: '' })) cerrar();
          }}
        >
          <Icono nombre="subrayar" />
        </button>
      )}
      {disponible && (
        <button
          type="button"
          aria-label={previo?.texto ? 'Cambiar el comentario' : `Comentar ${cual}`}
          title="Comentar"
          onClick={() => {
            comentando.poner({ ...pasaje, ...(previo && { apunte: previo.id }) });
            cerrar();
          }}
        >
          <Icono nombre="comentar" />
        </button>
      )}
      <button
        type="button"
        aria-label={`Preguntar sobre ${cual}`}
        title="Preguntar"
        onClick={() => {
          cerrar();
          preguntando.poner(adjuntoDe(pasaje, entero));
        }}
      >
        <Icono nombre="preguntar" />
      </button>
      <button
        type="button"
        aria-label={`Compartir ${cual}`}
        title="Compartir"
        onClick={() => {
          compartiendo.poner(compartirPasaje(pasaje));
          cerrar();
        }}
      >
        <Icono nombre="compartir" />
      </button>
      {previo && (
        <Borrar
          texto="Quitar"
          confirmar={previo.texto ? 'Sí, con su comentario' : 'Sí, quitar'}
          alBorrar={async () => {
            if (await borrarApunte(previo.id)) cerrar();
          }}
        />
      )}
    </>
  );
}

const soloPasaje = ({ numero, cita, inicio }: Pasaje) => ({ numero, cita, inicio });

/** Deja la pregunta escrita en la barra: la persona la revisa y la envía. */
export function usePregunta() {
  const navegar = useNavigate();
  const { pathname } = useLocation();
  return (borrador: string) =>
    navegar(pathname === '/estudio' ? pathname : '/', {
      state: { borrador },
      viewTransition: true,
    });
}
