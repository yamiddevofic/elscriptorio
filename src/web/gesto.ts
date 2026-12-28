import { useEffect, useState } from 'react';
import { actitudEnRuta } from '../dominio/contexto-pagina.ts';
import type { Turno } from './estudio.ts';
import { yaResponde } from './mensajes-ia.ts';
import { useMovimiento } from './movimiento.ts';

export type Gesto = 'normal' | 'leyendo' | 'pensando' | 'explicando' | 'durmiendo';

/** Sin tocar nada durante este rato, Antonio se duerme. */
const INACTIVIDAD = 180_000;
/** Cada cuánto saca la lupa y cuánto la usa: lo bastante espaciado para no distraer. */
const SIN_LUPA = 20_000;
const CON_LUPA = 7_000;
const ACTIVIDAD = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'scroll'] as const;

/** El gesto de Antonio según lo que hace y la página en la que está la persona. */
export function useGesto(ruta: string, turno: Turno | undefined, acompanado: boolean): Gesto {
  const actitud = actitudEnRuta(ruta);
  const durmiendo = useDescanso(actitud === 'descansar' && !acompanado && !turno);
  const leyendo = useLupa(actitud === 'leer' && !turno);
  if (turno) return yaResponde(turno) ? 'explicando' : 'pensando';
  if (durmiendo) return 'durmiendo';
  return leyendo ? 'leyendo' : 'normal';
}

function useDescanso(puede: boolean): boolean {
  const [durmiendo, setDurmiendo] = useState(false);
  useEffect(() => {
    if (!puede) return;
    let ultima = Date.now();
    let reloj: ReturnType<typeof setTimeout>;
    // Mover el ratón avisa muchas veces por segundo: el reloj se rehace solo al cumplirse.
    const vigilar = () => {
      const falta = ultima + INACTIVIDAD - Date.now();
      if (falta <= 0) setDurmiendo(true);
      else reloj = setTimeout(vigilar, falta);
    };
    const despertar = () => {
      const dormido = Date.now() - ultima >= INACTIVIDAD;
      ultima = Date.now();
      if (!dormido) return;
      setDurmiendo(false);
      clearTimeout(reloj);
      vigilar();
    };
    vigilar();
    for (const tipo of ACTIVIDAD)
      document.addEventListener(tipo, despertar, { capture: true, passive: true });
    return () => {
      clearTimeout(reloj);
      setDurmiendo(false);
      for (const tipo of ACTIVIDAD)
        document.removeEventListener(tipo, despertar, { capture: true });
    };
  }, [puede]);
  return durmiendo;
}

function useLupa(lee: boolean): boolean {
  const { quieto } = useMovimiento();
  const [conLupa, setConLupa] = useState(false);
  useEffect(() => {
    if (!lee || quieto) return;
    const reloj = setTimeout(() => setConLupa(!conLupa), conLupa ? CON_LUPA : SIN_LUPA);
    return () => clearTimeout(reloj);
  }, [lee, quieto, conLupa]);
  // Si nada debe moverse, la tiene siempre en la mano en vez de sacarla y guardarla.
  return lee && (quieto || conLupa);
}
