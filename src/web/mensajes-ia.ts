import { NOMBRE_AGENTE } from '../dominio/agente.ts';
import type { DestinoVista } from './consultas.ts';
import type { Turno } from './estudio.ts';

/** Mensajes compartidos por las vistas que consultan al asistente. */
export const SIN_IA: Record<string, string> = {
  'sin-credencial': 'Falta la clave del proveedor de IA, o no es válida.',
  'sin-modelo': 'Falta elegir un modelo de IA que esté disponible.',
  'sin-saldo': 'La cuenta de IA se quedó sin saldo.',
  saturado: 'La IA está recibiendo demasiadas peticiones. Prueba otra vez en un momento.',
  'sin-conexion':
    'No hay conexión con la IA. Si usas la de este equipo, comprueba que Ollama esté abierto.',
  'sin-memoria':
    'El modelo de IA no cabe en la memoria libre de este equipo. Cierra programas o elige uno más ligero.',
  averiado:
    'Ollama está abierto, pero no pudo usar ese modelo. Prueba con otro o vuelve a descargarlo.',
  lenta:
    'La IA está conectada, pero tardó demasiado en responder. Prueba otra vez o elige un modelo más ligero.',
  'tope-mensual': 'Se alcanzó el tope de gasto de este mes.',
  'limite-por-hora': 'Se alcanzó el límite de preguntas por hora.',
  'modo-publico': 'Por ahora aquí no responde la IA.',
};

export const CONFIGURABLE = [
  'sin-credencial',
  'sin-modelo',
  'sin-conexion',
  'sin-memoria',
  'averiado',
  'lenta',
  'sin-saldo',
];

export const yaResponde = (turno: Turno) =>
  turno.partes.some((parte) => parte.tipo === 'texto' && parte.texto.trim());

/** Qué está haciendo Antonio mientras se espera. */
export function esperaDe(turno: Turno): string {
  if (turno.consultando)
    return `${NOMBRE_AGENTE} está buscando «${turno.consultando}» en el Catecismo…`;
  if (turno.ocupado && !yaResponde(turno))
    return `${NOMBRE_AGENTE} está esperando a que se desocupe el equipo. Seguirá solo en cuanto pueda…`;
  if (turno.leyendo !== null)
    return `${NOMBRE_AGENTE} está leyendo ${turno.leyendo} ${turno.leyendo === 1 ? 'numeral' : 'numerales'}. Puede tardar un minuto en empezar…`;
  return `${NOMBRE_AGENTE} está ${yaResponde(turno) ? 'respondiendo…' : 'pensando…'}`;
}

/** Se muestra antes de enviar una pregunta. `propia` es el proveedor que conectó quien visita. */
export function destinoDe(destino: DestinoVista | null, propia: string | null = null): string {
  if (!destino) return '';
  if (destino.publico) {
    if (propia)
      return `Tu pregunta se envía a ${propia} con tu clave, según sus condiciones. No escribas datos personales.`;
    if (!destino.proveedor)
      return 'Por ahora verás los numerales relacionados, sin respuesta de IA.';
    const donde = destino.modelo
      ? `Tu pregunta se envía a ${destino.proveedor}, que no la usa para entrenar su IA.`
      : `Tu pregunta se responde en ${destino.proveedor}.`;
    return `${donde} No escribas datos personales.`;
  }
  if (destino.local) return 'La pregunta no sale de este equipo; puede tardar más de un minuto.';
  const que = destino.conCuaderno
    ? 'La pregunta y lo relacionado de tu cuaderno se envían'
    : 'La pregunta se envía';
  if (destino.proveedor.startsWith('Anthropic'))
    return `${que} a Anthropic, que lo conserva 30 días.`;
  return `${que} a ${destino.proveedor}.`;
}
