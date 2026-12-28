import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { diagnosticar, type EstadoEquipo, esperaMaxima } from '../../src/dominio/equipo.ts';
import { leerEquipo } from '../../src/servidor/equipo.ts';

const BIEN: EstadoEquipo = {
  memoriaLibre: 8e9,
  memoriaTotal: 16e9,
  ahorroDeEnergia: false,
  bateria: 80,
  enchufado: false,
  carga: 0.3,
};
const LIGERO = { nombre: 'ligero:3b', bytes: 2e9, cargado: false };
const GRANDE = { nombre: 'grande:9b', bytes: 9.6e9, cargado: false };
const con = (
  cambios: Partial<EstadoEquipo> = {},
  elegido: string | null = 'ligero:3b',
  modelos = [LIGERO, GRANDE],
) => diagnosticar({ ...BIEN, ...cambios }, { ollama: 'abierto', elegido, modelos });

describe('diagnosticar', () => {
  it('calla y deja responder si el equipo está en condiciones', () => {
    expect(con()).toEqual({ avisos: [], impide: null, ocupado: false, justo: false });
  });

  it('corta enseguida lo que esperar no arregla, y dice qué hacer', () => {
    const cerrado = diagnosticar(BIEN, { ollama: 'cerrado', elegido: 'ligero:3b', modelos: [] });
    expect(cerrado.impide).toBe('sin-conexion');
    expect(cerrado.avisos).toEqual([expect.stringContaining('Ábrelo')]);
    expect(con({}, 'borrado:1b')).toMatchObject({
      impide: 'sin-modelo',
      avisos: [expect.stringContaining('ollama pull borrado:1b')],
    });
    expect(con({}, null).impide).toBe('sin-modelo');
    expect(con({ memoriaTotal: 8e9 }, 'grande:9b')).toMatchObject({
      impide: 'sin-memoria',
      avisos: [expect.stringContaining('no va a caber')],
    });
  });

  it('si el equipo está ocupado, espera en vez de cortar', () => {
    const ocupado = con({ carga: 2.2 });
    expect(ocupado).toMatchObject({ impide: null, ocupado: true });
    expect(ocupado.avisos).toEqual([expect.stringContaining('espera a que terminen')]);
    // Que Ollama no conteste a tiempo no es que esté cerrado.
    const tarda = diagnosticar(BIEN, { ollama: 'tarda', elegido: 'ligero:3b', modelos: [] });
    expect(tarda).toMatchObject({ impide: null, ocupado: true });
  });

  it('avisa si el modelo no cabe en lo que queda libre, salvo que ya esté cargado', () => {
    const { avisos, impide, justo } = con({}, 'grande:9b');
    expect(avisos[0]).toContain('grande:9b necesita unos 10,6 GB de memoria y hay 8 GB libres');
    expect([impide, justo]).toEqual([null, true]);
    expect(con({}, 'grande:9b', [{ ...GRANDE, cargado: true }]).avisos).toEqual([]);
  });

  it('nombra el modelo que otro programa tiene cargado: esa memoria se recupera', () => {
    const { avisos, justo } = con({ memoriaLibre: 1e9 }, 'ligero:3b', [
      LIGERO,
      { ...GRANDE, cargado: true },
    ]);
    expect(avisos[0]).toContain('también tiene cargado grande:9b');
    expect(justo).toBe(false);
  });

  it('avisa de la batería solo si se está gastando', () => {
    expect(con({ bateria: 12 }).avisos).toEqual([expect.stringContaining('12 % de batería')]);
    expect(con({ bateria: 12, enchufado: true }).avisos).toEqual([]);
    expect(con({ bateria: null }).avisos).toEqual([]);
    expect(con({ ahorroDeEnergia: true }).avisos).toEqual([
      expect.stringContaining('modo equilibrado'),
    ]);
  });

  it('la espera siempre tiene un límite: mayor si se va a liberar, menor si no va a caber', () => {
    const minutos = (ocupado: boolean, justo: boolean) => esperaMaxima({ ocupado, justo }) / 60_000;
    expect([minutos(false, true), minutos(false, false), minutos(true, false)]).toEqual([
      4, 10, 15,
    ]);
  });
});

describe('leerEquipo', () => {
  let raiz: string;
  beforeEach(() => {
    raiz = mkdtempSync(join(tmpdir(), 'scriptorio-equipo-'));
  });
  afterEach(() => rmSync(raiz, { recursive: true }));
  const escribir = (archivos: Record<string, string>) => {
    for (const [ruta, texto] of Object.entries(archivos)) {
      mkdirSync(dirname(join(raiz, ruta)), { recursive: true });
      writeFileSync(join(raiz, ruta), `${texto}\n`);
    }
  };
  const E = 'sys/class/power_supply';

  it('lee la batería del equipo, no la del ratón, y el modo de ahorro', () => {
    escribir({
      [`${E}/A_raton/type`]: 'Battery',
      [`${E}/A_raton/scope`]: 'Device',
      [`${E}/A_raton/capacity`]: '5',
      [`${E}/BAT0/type`]: 'Battery',
      [`${E}/BAT0/capacity`]: '64',
      [`${E}/BAT0/status`]: 'Discharging',
      'sys/firmware/acpi/platform_profile': 'low-power',
    });
    expect(leerEquipo(raiz)).toMatchObject({
      bateria: 64,
      enchufado: false,
      ahorroDeEnergia: true,
    });
  });

  it('donde el sistema no lo cuenta, no supone nada malo', () => {
    const estado = leerEquipo(raiz);
    expect(estado).toMatchObject({ bateria: null, enchufado: true, ahorroDeEnergia: false });
    expect(estado.memoriaLibre).toBeGreaterThan(0);
  });
});
