import { createHash, randomBytes } from 'node:crypto';

export const COOKIE_SESION = 'scriptorio_session';
export const DURACION_SESION_MS = 14 * 24 * 60 * 60 * 1000;

export function crearTokenSesion(): { token: string; huella: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, huella: huellaSesion(token) };
}

export function huellaSesion(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function leerCookieSesion(cabecera: string | undefined): string | undefined {
  if (!cabecera) return undefined;
  const cookies = cabecera.split(';').flatMap((parte) => {
    const separador = parte.indexOf('=');
    if (separador < 0 || parte.slice(0, separador).trim() !== COOKIE_SESION) return [];
    return [parte.slice(separador + 1).trim()];
  });
  if (cookies.length !== 1 || !/^[\w-]{40,50}$/.test(cookies[0] ?? '')) return undefined;
  return cookies[0];
}

export function cookieSesion(token: string, seguro: boolean): string {
  return `${COOKIE_SESION}=${token}; Path=/; Max-Age=${DURACION_SESION_MS / 1000}; HttpOnly; SameSite=Lax${seguro ? '; Secure' : ''}`;
}

export function borrarCookieSesion(seguro: boolean): string {
  return `${COOKIE_SESION}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${seguro ? '; Secure' : ''}`;
}
