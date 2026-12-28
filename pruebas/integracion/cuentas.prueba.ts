import { describe, expect, it } from 'vitest';
import { abrirBase } from '../../src/persistencia/base.ts';
import { repositorioCuaderno } from '../../src/persistencia/cuaderno.ts';
import { repositorioCuentas } from '../../src/persistencia/cuentas.ts';
import { repositorioInvestigaciones } from '../../src/persistencia/investigaciones.ts';
import { almacenDeMateriales } from '../../src/persistencia/vectores.ts';

describe('cuentas y aislamiento', () => {
  it('no abre sesiones para correos sin verificar y las cierra al revocarlas', () => {
    const base = abrirBase(':memory:');
    const cuentas = repositorioCuentas(base);
    const creada = cuentas.crear('persona@example.test', null, '2026-12-25T00:00:00.000Z');
    const huella = 'a'.repeat(64);
    cuentas.abrirSesion(huella, creada.id, '2026-12-25T00:00:00.000Z', '2027-01-25T00:00:00.000Z');
    expect(cuentas.cuentaDeSesion(huella, '2026-12-25T00:00:01.000Z')).toBeUndefined();

    cuentas.verificarCorreo(creada.id, '2026-12-25T00:01:00.000Z');
    expect(cuentas.cuentaDeSesion(huella, '2026-12-25T00:02:00.000Z')?.id).toBe(creada.id);
    expect(cuentas.cuentaDeSesion(huella, '2027-01-25T00:00:00.000Z')).toBeUndefined();
    cuentas.cerrarSesiones(creada.id);
    expect(cuentas.cuentaDeSesion(huella, '2026-12-25T00:02:00.000Z')).toBeUndefined();
    base.close();
  });

  it('mantiene apuntes, investigaciones y vectores separados por cuenta', () => {
    const base = abrirBase(':memory:');
    const cuentas = repositorioCuentas(base);
    const ana = cuentas.crear('ana@example.test', null, '2026-12-25T00:00:00.000Z');
    const bea = cuentas.crear('bea@example.test', null, '2026-12-25T00:00:00.000Z');
    const notasAna = repositorioCuaderno(base, undefined, ana.id);
    const notasBea = repositorioCuaderno(base, undefined, bea.id);
    const nota = notasAna.crearApunte({
      numero: null,
      cita: null,
      inicio: null,
      texto: 'Una nota privada de Ana.',
    });
    const investigacion = repositorioInvestigaciones(base, ana.id);
    investigacion.crear('Pregunta privada de Ana.');

    expect(notasBea.apuntes()).toEqual([]);
    expect(notasBea.cambiarApunte(nota.id, 'Texto alterado por Bea.')).toBeUndefined();
    expect(repositorioInvestigaciones(base, bea.id).listar()).toEqual([]);

    const vectorAna = almacenDeMateriales(base, 'cuaderno', ana.id);
    const vectorBea = almacenDeMateriales(base, 'cuaderno', bea.id);
    vectorAna.guardar('modelo', 'apunte:1:0', 'huella', Float32Array.from([1, 0]));
    expect(vectorBea.todos('modelo')).toEqual(new Map());
    base.close();
  });

  it('deja los datos anteriores sin propietario y no los mezcla con cuentas nuevas', () => {
    const base = abrirBase(':memory:');
    const local = repositorioCuaderno(base);
    const anterior = local.crearApunte({
      numero: null,
      cita: null,
      inicio: null,
      texto: 'Nota anterior que requiere reclamación.',
    });
    const nueva = repositorioCuentas(base).crear(
      'nueva@example.test',
      null,
      '2026-12-25T00:00:00.000Z',
    );
    expect(repositorioCuaderno(base, undefined, nueva.id).apuntes()).toEqual([]);
    expect(local.apuntes().map((a) => a.id)).toEqual([anterior.id]);
    base.close();
  });
});
