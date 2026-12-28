import { readdirSync, readFileSync } from 'node:fs';
import { availableParallelism, freemem, loadavg, totalmem } from 'node:os';
import { join } from 'node:path';
import type { EstadoEquipo } from '../dominio/equipo.ts';

const ENERGIA = 'sys/class/power_supply';
const PERFILES = [
  'sys/firmware/acpi/platform_profile',
  'sys/devices/system/cpu/cpu0/cpufreq/energy_performance_preference',
];

/**
 * Mira cómo está el equipo. La energía solo se conoce en Linux, por los archivos del sistema; donde
 * no existan no se avisa de nada, porque un aviso equivocado es peor que ninguno.
 */
export function leerEquipo(raiz = '/'): EstadoEquipo {
  const leer = (...ruta: string[]) => {
    try {
      return readFileSync(join(raiz, ...ruta), 'utf8').trim();
    } catch {
      return '';
    }
  };
  let fuentes: string[] = [];
  try {
    fuentes = readdirSync(join(raiz, ENERGIA));
  } catch {
    // Un equipo de mesa o un sistema que no lo cuenta así.
  }
  // Un ratón inalámbrico también tiene batería: solo cuenta la que alimenta el equipo.
  const bateria = fuentes.find(
    (f) => leer(ENERGIA, f, 'type') === 'Battery' && leer(ENERGIA, f, 'scope') !== 'Device',
  );
  const nivel = bateria ? Number.parseInt(leer(ENERGIA, bateria, 'capacity'), 10) : Number.NaN;
  return {
    memoriaLibre: freemem(),
    memoriaTotal: totalmem(),
    ahorroDeEnergia: PERFILES.some((p) => ['low-power', 'power'].includes(leer(p))),
    bateria: Number.isNaN(nivel) ? null : nivel,
    enchufado: !bateria || leer(ENERGIA, bateria, 'status') !== 'Discharging',
    carga: (loadavg()[0] ?? 0) / availableParallelism(),
  };
}
