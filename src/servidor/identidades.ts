import type { Cuenta, RepositorioCuentas } from '../dominio/cuenta.ts';
import { verificarIdentidadAcceso } from '../seguridad/cloudflare.ts';
import { guardarClave, verificarClave } from '../seguridad/credenciales.ts';
import { crearTokenSesion, DURACION_SESION_MS, huellaSesion } from '../seguridad/sesiones.ts';

const CLAVE_FICTICIA = 'verificacion-de-inicio-de-sesion';

export type FalloCuenta =
  | 'correo-invalido'
  | 'clave-invalida'
  | 'cuenta-existente'
  | 'credenciales-invalidas'
  | 'correo-no-verificado'
  | 'access-no-configurado'
  | 'access-invalido';

export class ErrorCuenta extends Error {
  readonly codigo: FalloCuenta;

  constructor(codigo: FalloCuenta) {
    super(codigo);
    this.codigo = codigo;
    this.name = 'ErrorCuenta';
  }
}

export interface SesionCreada {
  cuenta: Cuenta;
  token: string;
}

interface Dependencias {
  cuentas: RepositorioCuentas;
  dominioAcceso?: string | null;
  audienciaAcceso?: string | null;
  ahora?: () => number;
}

function correoValido(correo: string): string {
  const normalizado = correo.trim().normalize('NFC').toLowerCase();
  if (normalizado.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizado))
    throw new ErrorCuenta('correo-invalido');
  return normalizado;
}

export function crearIdentidades(dependencias: Dependencias) {
  const ahora = dependencias.ahora ?? Date.now;
  const generarSesion = (cuenta: Cuenta): SesionCreada => {
    const token = crearTokenSesion();
    const creada = new Date(ahora()).toISOString();
    const vence = new Date(ahora() + DURACION_SESION_MS).toISOString();
    dependencias.cuentas.abrirSesion(token.huella, cuenta.id, creada, vence);
    return { cuenta, token: token.token };
  };

  return {
    accessDisponible: Boolean(dependencias.dominioAcceso && dependencias.audienciaAcceso),

    async registrar(correo: string, clave: string): Promise<Cuenta> {
      const email = correoValido(correo);
      let passwordHash: string;
      try {
        passwordHash = await guardarClave(clave);
      } catch {
        throw new ErrorCuenta('clave-invalida');
      }
      if (dependencias.cuentas.porCorreo(email)) throw new ErrorCuenta('cuenta-existente');
      return dependencias.cuentas.crear(email, passwordHash, new Date(ahora()).toISOString());
    },

    async ingresar(correo: string, clave: string): Promise<SesionCreada> {
      let email: string;
      try {
        email = correoValido(correo);
      } catch {
        await guardarClave(CLAVE_FICTICIA);
        throw new ErrorCuenta('credenciales-invalidas');
      }
      const encontrada = dependencias.cuentas.porCorreo(email);
      let valida = false;
      if (encontrada?.passwordHash) valida = await verificarClave(clave, encontrada.passwordHash);
      else await guardarClave(CLAVE_FICTICIA);
      if (!encontrada || !valida) throw new ErrorCuenta('credenciales-invalidas');
      if (!encontrada.correoVerificado) throw new ErrorCuenta('correo-no-verificado');
      return generarSesion(encontrada);
    },

    async ingresarConAccess(assertion: string): Promise<SesionCreada> {
      const dominio = dependencias.dominioAcceso;
      const audiencia = dependencias.audienciaAcceso;
      if (!dominio || !audiencia) throw new ErrorCuenta('access-no-configurado');
      let email: string;
      try {
        email = (await verificarIdentidadAcceso(assertion, { dominio, audiencia })).correo;
      } catch {
        throw new ErrorCuenta('access-invalido');
      }
      const fecha = new Date(ahora()).toISOString();
      let encontrada = dependencias.cuentas.porCorreo(email);
      if (!encontrada) {
        let creada: Cuenta | undefined;
        try {
          creada = dependencias.cuentas.crear(email, null, fecha);
        } catch (error) {
          // Dos primeros accesos simultáneos al mismo correo pueden competir por el índice único.
          encontrada = dependencias.cuentas.porCorreo(email);
          if (!encontrada) throw error;
        }
        encontrada = dependencias.cuentas.porCorreo(email);
        if (!encontrada || (creada && creada.id !== encontrada.id))
          throw new ErrorCuenta('access-invalido');
      }
      const verificada = encontrada.correoVerificado
        ? encontrada
        : dependencias.cuentas.verificarCorreo(encontrada.id, fecha);
      if (!verificada) throw new ErrorCuenta('access-invalido');
      return generarSesion(verificada);
    },

    resolver(token: string | undefined): Cuenta | undefined {
      if (!token) return undefined;
      const huella = huellaSesion(token);
      const cuenta = dependencias.cuentas.cuentaDeSesion(huella, new Date(ahora()).toISOString());
      if (cuenta) dependencias.cuentas.usarSesion(huella, new Date(ahora()).toISOString());
      return cuenta;
    },

    cerrar(token: string | undefined): void {
      if (token) dependencias.cuentas.cerrarSesion(huellaSesion(token));
    },

    async asignarClave(cuentaId: number, clave: string): Promise<void> {
      let passwordHash: string;
      try {
        passwordHash = await guardarClave(clave);
      } catch {
        throw new ErrorCuenta('clave-invalida');
      }
      if (
        !dependencias.cuentas.asignarClave(cuentaId, passwordHash, new Date(ahora()).toISOString())
      )
        throw new ErrorCuenta('correo-no-verificado');
    },
  };
}

export type Identidades = ReturnType<typeof crearIdentidades>;
