import { type Context, Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import type { Cuenta } from '../dominio/cuenta.ts';
import { borrarCookieSesion, cookieSesion, leerCookieSesion } from '../seguridad/sesiones.ts';
import { ErrorCuenta, type Identidades } from './identidades.ts';

const entradaCuenta = z.object({ correo: z.email().max(254), clave: z.string().min(12).max(256) });
const entradaClave = z.object({ clave: z.string().min(12).max(256) });

const vista = (cuenta: Cuenta) => ({
  id: cuenta.id,
  correo: cuenta.correo,
  correoVerificado: cuenta.correoVerificado !== null,
  tieneClave: cuenta.tieneClave,
  creado: cuenta.creado,
});

export function crearRutasIdentidad(identidades: Identidades, produccion: boolean) {
  const rutas = new Hono();
  const cookie = (c: Context, token: string) =>
    c.header('Set-Cookie', cookieSesion(token, produccion));
  const cuentaActual = (c: Context) =>
    identidades.resolver(leerCookieSesion(c.req.header('Cookie')));

  rutas.use('/auth/*', bodyLimit({ maxSize: 16 * 1024 }));

  rutas.post('/auth/registro', async (c) => {
    const entrada = entradaCuenta.safeParse(await c.req.json().catch(() => null));
    if (!entrada.success) return c.json({ error: 'Revisa el correo y la contraseña.' }, 400);
    try {
      await identidades.registrar(entrada.data.correo, entrada.data.clave);
    } catch (error) {
      if (!(error instanceof ErrorCuenta)) throw error;
      // No revela si una dirección ya tiene cuenta; Access verifica el correo antes de entrar.
      if (error.codigo !== 'cuenta-existente')
        return c.json({ error: 'La cuenta no se pudo crear.' }, 400);
    }
    return c.json({ estado: 'verificacion-requerida' }, 202);
  });

  rutas.post('/auth/sesion', async (c) => {
    const entrada = entradaCuenta.safeParse(await c.req.json().catch(() => null));
    if (!entrada.success) return c.json({ error: 'Correo o contraseña incorrectos.' }, 400);
    try {
      const sesion = await identidades.ingresar(entrada.data.correo, entrada.data.clave);
      cookie(c, sesion.token);
      return c.json({ cuenta: vista(sesion.cuenta) });
    } catch (error) {
      if (!(error instanceof ErrorCuenta)) throw error;
      const estado = error.codigo === 'correo-no-verificado' ? 403 : 401;
      return c.json({ error: error.codigo }, estado);
    }
  });

  rutas.get('/auth/cloudflare/sesion', async (c) => {
    const assertion = c.req.header('Cf-Access-Jwt-Assertion');
    if (!assertion)
      return c.json({ error: 'Falta la identidad validada por Cloudflare Access.' }, 401);
    try {
      const sesion = await identidades.ingresarConAccess(assertion);
      cookie(c, sesion.token);
      return c.redirect('/cuaderno', 303);
    } catch (error) {
      if (!(error instanceof ErrorCuenta)) throw error;
      const estado = error.codigo === 'access-no-configurado' ? 503 : 401;
      return c.json({ error: 'No se pudo verificar la cuenta.' }, estado);
    }
  });

  rutas.get('/auth/estado', (c) => {
    const cuenta = cuentaActual(c);
    return c.json({
      cuenta: cuenta ? vista(cuenta) : null,
      metodos: { scriptorio: true, cloudflare: identidades.accessDisponible },
    });
  });

  rutas.post('/auth/clave', async (c) => {
    const cuenta = cuentaActual(c);
    if (!cuenta) return c.json({ error: 'Inicia sesión para cambiar la contraseña.' }, 401);
    const entrada = entradaClave.safeParse(await c.req.json().catch(() => null));
    if (!entrada.success)
      return c.json({ error: 'La contraseña debe tener entre 12 y 256 caracteres.' }, 400);
    try {
      await identidades.asignarClave(cuenta.id, entrada.data.clave);
      return c.json({ estado: 'actualizada' });
    } catch (error) {
      if (!(error instanceof ErrorCuenta)) throw error;
      return c.json({ error: 'No se pudo guardar la contraseña.' }, 400);
    }
  });

  rutas.post('/auth/salir', (c) => {
    identidades.cerrar(leerCookieSesion(c.req.header('Cookie')));
    c.header('Set-Cookie', borrarCookieSesion(produccion));
    return c.json({ estado: 'cerrada' });
  });

  return rutas;
}
