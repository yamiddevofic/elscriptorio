import { createHmac, randomBytes } from 'node:crypto';

/** Cambia con cada arranque: ni esta instalación puede volver de la huella a la dirección. */
const SAL = randomBytes(32);

/** En IPv6 una misma casa cambia de dirección dentro de su bloque: se cuenta el bloque. */
function bloqueDe(ip: string): string {
  if (!ip.includes(':')) return ip;
  const [antes = '', despues = ''] = ip.toLowerCase().split('::');
  const inicio = antes.split(':').filter(Boolean);
  const final = despues.split(':').filter(Boolean);
  const ceros = Array(Math.max(0, 8 - inicio.length - final.length)).fill('0');
  return [...inicio, ...ceros, ...final].slice(0, 4).join(':');
}

/** Distingue a quien pregunta sin guardar su dirección. Cloudflare la pone en este encabezado. */
export const huellaDeVisitante = (peticion: Request): string =>
  createHmac('sha256', SAL)
    .update(bloqueDe(peticion.headers.get('CF-Connecting-IP') ?? 'directa'))
    .digest('hex')
    .slice(0, 16);

const HORA = 3_600_000;

/** Cuántas preguntas por hora puede hacer cada visitante. Solo en memoria. */
export function crearTurnos(porHora: number, reloj: () => number = Date.now) {
  const recientes = new Map<string, number[]>();
  return {
    tomar(visitante: string): boolean {
      const ahora = reloj();
      for (const [quien, veces] of recientes)
        if (veces.every((t) => ahora - t >= HORA)) recientes.delete(quien);
      const suyas = (recientes.get(visitante) ?? []).filter((t) => ahora - t < HORA);
      if (suyas.length >= porHora) return false;
      recientes.set(visitante, [...suyas, ahora]);
      return true;
    },
  };
}
