import { CORREO, WHATSAPP } from './contacto.ts';

/** Las cuatro clases de PQRS, con lo que significa cada una aquí. */
export const CLASES_PQRS = [
  { nombre: 'Petición', ayuda: 'Pedir ayuda o información' },
  { nombre: 'Queja', ayuda: 'Algo que no te gustó' },
  { nombre: 'Reclamo', ayuda: 'Algo que no te funcionó' },
  { nombre: 'Sugerencia', ayuda: 'Una idea o un comentario' },
] as const;

export type ClasePqrs = (typeof CLASES_PQRS)[number]['nombre'];

export interface Pqrs {
  clase: ClasePqrs;
  nombre: string;
  mensaje: string;
}

export const MAX_MENSAJE = 1500;

/** Deja el mensaje escrito en el correo o en WhatsApp de quien lo envía. Aquí no se guarda nada. */
export function enlacesDePqrs({ clase, nombre, mensaje }: Pqrs) {
  const asunto = `${clase} sobre El Scriptorio`;
  const texto = [mensaje.trim(), nombre.trim()].filter(Boolean).join('\n\n');
  // Los programas de correo muestran el «+» tal cual: los espacios van como %20.
  const poner = encodeURIComponent;
  return {
    correo: `mailto:${CORREO}?subject=${poner(asunto)}&body=${poner(texto)}`,
    whatsapp: `https://wa.me/${WHATSAPP.numero}?text=${poner(`${asunto}\n\n${texto}`)}`,
  };
}
