/** Identidad del cuaderno. El secreto de contraseña solo existe en la capa de persistencia. */
export interface Cuenta {
  id: number;
  correo: string;
  correoVerificado: string | null;
  tieneClave: boolean;
  creado: string;
  actualizado: string;
}

export interface CredencialDeCuenta extends Cuenta {
  passwordHash: string | null;
}

export interface RepositorioCuentas {
  porId(id: number): Cuenta | undefined;
  porCorreo(correo: string): CredencialDeCuenta | undefined;
  crear(correo: string, passwordHash: string | null, fecha: string): Cuenta;
  verificarCorreo(id: number, fecha: string): Cuenta | undefined;
  asignarClave(id: number, passwordHash: string, fecha: string): boolean;
  abrirSesion(huella: string, cuentaId: number, creada: string, vence: string): void;
  cuentaDeSesion(huella: string, ahora: string): Cuenta | undefined;
  usarSesion(huella: string, ahora: string): void;
  cerrarSesion(huella: string): void;
  cerrarSesiones(cuentaId: number): void;
  limpiarSesiones(ahora: string): void;
}
