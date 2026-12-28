import { describe, expect, it } from 'vitest';
import { abrirBase } from '../../src/persistencia/base.ts';
import { repositorioCuentas } from '../../src/persistencia/cuentas.ts';
import { crearIdentidades, ErrorCuenta } from '../../src/servidor/identidades.ts';

describe('identidades de Scriptorio', () => {
  it('registra una cuenta pendiente y crea sesión después de verificar el correo', async () => {
    const base = abrirBase(':memory:');
    const cuentas = repositorioCuentas(base);
    const identidad = crearIdentidades({
      cuentas,
      ahora: () => Date.parse('2026-12-25T12:00:00.000Z'),
    });
    const cuenta = await identidad.registrar('Ana@Example.test', 'Una clave larga 2026.');
    expect(cuenta.correo).toBe('ana@example.test');
    expect(cuenta.correoVerificado).toBeNull();
    await expect(identidad.ingresar(cuenta.correo, 'Una clave larga 2026.')).rejects.toMatchObject({
      codigo: 'correo-no-verificado',
    });

    cuentas.verificarCorreo(cuenta.id, '2026-12-25T12:01:00.000Z');
    const sesion = await identidad.ingresar(cuenta.correo, 'Una clave larga 2026.');
    expect(identidad.resolver(sesion.token)?.id).toBe(cuenta.id);
    identidad.cerrar(sesion.token);
    expect(identidad.resolver(sesion.token)).toBeUndefined();
    base.close();
  });

  it('no confirma si una cuenta existente ya tiene otro acceso', async () => {
    const base = abrirBase(':memory:');
    const cuentas = repositorioCuentas(base);
    const identidad = crearIdentidades({ cuentas });
    await identidad.registrar('ana@example.test', 'Una clave larga 2026.');
    await expect(
      identidad.registrar('ANA@example.test', 'Otra clave larga 2026.'),
    ).rejects.toBeInstanceOf(ErrorCuenta);
    base.close();
  });
});
