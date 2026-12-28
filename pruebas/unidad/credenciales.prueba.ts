import { describe, expect, it } from 'vitest';
import { ErrorDeClave, guardarClave, verificarClave } from '../../src/seguridad/credenciales.ts';

describe('contraseñas de cuenta', () => {
  it('guarda una derivación aleatoria y verifica la clave correcta', async () => {
    const primera = await guardarClave('Una clave larga 2026.');
    const segunda = await guardarClave('Una clave larga 2026.');
    expect(primera).not.toContain('Una clave larga 2026.');
    expect(primera).not.toBe(segunda);
    expect(await verificarClave('Una clave larga 2026.', primera)).toBe(true);
    expect(await verificarClave('Otra clave larga 2026.', primera)).toBe(false);
  });

  it('rechaza claves cortas y hashes manipulados', async () => {
    await expect(guardarClave('demasiado')).rejects.toBeInstanceOf(ErrorDeClave);
    expect(await verificarClave('Una clave larga 2026.', 'scrypt$1$1$1$mal$mal')).toBe(false);
  });
});
