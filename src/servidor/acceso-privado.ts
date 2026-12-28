import type { MiddlewareHandler } from 'hono';
import { verificarIdentidadAcceso } from '../seguridad/cloudflare.ts';

export interface AccesoPrivado {
  /** La única persona que puede entrar. */
  correo: string;
  dominio: string;
  audiencia: string;
}

/**
 * Cierra la instancia entera a una sola persona (ADR-011). Cloudflare Access pide el código, pero
 * aquí se comprueba otra vez su firma y el correo: si el túnel queda abierto por error, nadie entra.
 */
export const soloPara =
  (
    { correo, dominio, audiencia }: AccesoPrivado,
    verificar: typeof verificarIdentidadAcceso = verificarIdentidadAcceso,
  ): MiddlewareHandler =>
  async (c, siguiente) => {
    const prueba = c.req.header('Cf-Access-Jwt-Assertion');
    const identidad = prueba
      ? await verificar(prueba, { dominio, audiencia }).catch(() => null)
      : null;
    if (identidad?.correo !== correo) return c.text('Esta entrada es privada.', 403);
    await siguiente();
    // Los archivos de la interfaz ya traen la suya; lo demás es solo de esta persona.
    if (!c.res.headers.has('Cache-Control')) c.header('Cache-Control', 'private, no-store');
  };
