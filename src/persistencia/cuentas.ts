import type { CredencialDeCuenta, Cuenta, RepositorioCuentas } from '../dominio/cuenta.ts';
import type { Base } from './base.ts';

type FilaCuenta = {
  id: number;
  correo: string;
  password_hash: string | null;
  tiene_clave: boolean;
  correo_verificado: string | null;
  creado: string;
  actualizado: string;
};

type FilaPublica = Omit<FilaCuenta, 'password_hash'>;

const cuenta = ({
  id,
  correo,
  correo_verificado,
  tiene_clave,
  creado,
  actualizado,
}: FilaPublica): Cuenta => ({
  id,
  correo,
  correoVerificado: correo_verificado,
  tieneClave: tiene_clave,
  creado,
  actualizado,
});

const credencial = (fila: FilaCuenta): CredencialDeCuenta => ({
  ...cuenta(fila),
  passwordHash: fila.password_hash,
});

const COLUMNAS =
  'id, correo, password_hash, correo_verificado, creado, actualizado, password_hash IS NOT NULL AS tiene_clave';
const COLUMNAS_PUBLICAS =
  'id, correo, correo_verificado, creado, actualizado, password_hash IS NOT NULL AS tiene_clave';

export function repositorioCuentas(base: Base): RepositorioCuentas {
  const porId = base.prepare(`SELECT ${COLUMNAS} FROM cuenta WHERE id = ?`);
  const porCorreo = base.prepare(`SELECT ${COLUMNAS} FROM cuenta WHERE correo = ? COLLATE NOCASE`);
  const crear = base.prepare(`
    INSERT INTO cuenta (correo, password_hash, creado, actualizado)
    VALUES (?, ?, ?, ?) RETURNING ${COLUMNAS_PUBLICAS}`);
  const verificar = base.prepare(`
    UPDATE cuenta SET correo_verificado = ?, actualizado = ? WHERE id = ?
    RETURNING ${COLUMNAS_PUBLICAS}`);
  const asignar = base.prepare(`
    UPDATE cuenta SET password_hash = ?, actualizado = ?
      WHERE id = ? AND correo_verificado IS NOT NULL`);
  const sesion = base.prepare(`
    INSERT INTO sesion (huella, cuenta_id, creada, vence, ultimo_uso)
    VALUES (?, ?, ?, ?, ?)`);
  const deSesion = base.prepare(`
    SELECT c.${COLUMNAS_PUBLICAS.split(', ').join(', c.')}
      FROM sesion s JOIN cuenta c ON c.id = s.cuenta_id
     WHERE s.huella = ? AND s.vence > ? AND c.correo_verificado IS NOT NULL`);
  const usar = base.prepare('UPDATE sesion SET ultimo_uso = ? WHERE huella = ?');
  const cerrar = base.prepare('DELETE FROM sesion WHERE huella = ?');
  const cerrarTodas = base.prepare('DELETE FROM sesion WHERE cuenta_id = ?');
  const limpiar = base.prepare('DELETE FROM sesion WHERE vence <= ?');

  return {
    porId(id) {
      const fila = porId.get(id) as FilaCuenta | undefined;
      return fila && cuenta(fila);
    },
    porCorreo(correo) {
      const fila = porCorreo.get(correo) as FilaCuenta | undefined;
      return fila && credencial(fila);
    },
    crear(correo, passwordHash, fecha) {
      const fila = crear.get(correo, passwordHash, fecha, fecha) as unknown as FilaPublica;
      return cuenta(fila);
    },
    verificarCorreo(id, fecha) {
      const fila = verificar.get(fecha, fecha, id) as FilaPublica | undefined;
      return fila && cuenta(fila);
    },
    asignarClave(id, passwordHash, fecha) {
      return asignar.run(passwordHash, fecha, id).changes > 0;
    },
    abrirSesion(huella, cuentaId, creada, vence) {
      sesion.run(huella, cuentaId, creada, vence, creada);
    },
    cuentaDeSesion(huella, ahora) {
      const fila = deSesion.get(huella, ahora) as FilaPublica | undefined;
      return fila && cuenta(fila);
    },
    usarSesion(huella, ahora) {
      usar.run(ahora, huella);
    },
    cerrarSesion(huella) {
      cerrar.run(huella);
    },
    cerrarSesiones(cuentaId) {
      cerrarTodas.run(cuentaId);
    },
    limpiarSesiones(ahora) {
      limpiar.run(ahora);
    },
  };
}
