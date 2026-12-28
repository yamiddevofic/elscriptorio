export interface CuentaVista {
  id: number;
  correo: string;
  correoVerificado: boolean;
  tieneClave: boolean;
  creado: string;
}

export interface EstadoCuentaVista {
  cuenta: CuentaVista | null;
  /** Nulo donde no hay cuentas: el cuaderno, si existe, es el de este equipo. */
  metodos: { scriptorio: boolean; cloudflare: boolean } | null;
}

export class ErrorDeCuentaWeb extends Error {
  readonly codigo: string;

  constructor(codigo: string) {
    super(codigo);
    this.codigo = codigo;
    this.name = 'ErrorDeCuentaWeb';
  }
}

async function pedir<T>(ruta: string, cuerpo?: unknown): Promise<T> {
  const respuesta = await fetch(ruta, {
    method: cuerpo === undefined ? 'GET' : 'POST',
    credentials: 'same-origin',
    headers: cuerpo === undefined ? undefined : { 'Content-Type': 'application/json' },
    ...(cuerpo !== undefined && { body: JSON.stringify(cuerpo) }),
  });
  const datos: unknown = await respuesta.json().catch(() => null);
  if (!respuesta.ok || !datos || typeof datos !== 'object') {
    const codigo =
      datos && typeof datos === 'object' && 'error' in datos && typeof datos.error === 'string'
        ? datos.error
        : `http-${respuesta.status}`;
    throw new ErrorDeCuentaWeb(codigo);
  }
  return datos as T;
}

export const estadoCuenta = () => pedir<EstadoCuentaVista>('/auth/estado');

export const registrarCuenta = (correo: string, clave: string) =>
  pedir<{ estado: string }>('/auth/registro', { correo, clave });

export const iniciarSesion = (correo: string, clave: string) =>
  pedir<{ cuenta: CuentaVista }>('/auth/sesion', { correo, clave });

export const guardarClaveCuenta = (clave: string) =>
  pedir<{ estado: string }>('/auth/clave', { clave });

export const cerrarSesion = () => pedir<{ estado: string }>('/auth/salir', {});
