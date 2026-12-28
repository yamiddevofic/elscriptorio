import type { AnotacionAstete } from '../dominio/anotacion-astete.ts';
import {
  type Apunte,
  claveDeEntrada,
  type Ensayo,
  type Entrada,
  type NuevaAnotacionAstete,
  type RepositorioCuaderno,
} from '../dominio/cuaderno.ts';
import type { Imagen, NuevaImagen } from '../dominio/imagen.ts';
import type { Base } from './base.ts';

type FilaImagen = Imagen & { apunte_id: number };
type FilaEntrada = Omit<Entrada, 'partes'> & { partes: string };

export function repositorioCuaderno(
  base: Base,
  ahora = () => new Date().toISOString(),
  cuentaId: number | null = null,
): RepositorioCuaderno {
  const apuntes = base.prepare('SELECT * FROM apunte WHERE cuenta_id IS ? ORDER BY id DESC');
  const crearApunte = base.prepare(`
    INSERT INTO apunte (numero, cita, inicio, texto, creado, actualizado, cuenta_id)
    VALUES (:numero, :cita, :inicio, :texto, :fecha, :fecha, :cuentaId) RETURNING *`);
  const cambiarApunte = base.prepare(
    'UPDATE apunte SET texto = ?, actualizado = ? WHERE id = ? AND cuenta_id IS ? RETURNING *',
  );
  const borrarApunte = base.prepare('DELETE FROM apunte WHERE id = ? AND cuenta_id IS ?');

  const anotacionesAstete = base.prepare(`
    SELECT id, seccion, desde_bloque AS desdeBloque, desde,
           hasta_bloque AS hastaBloque, hasta, cita, texto, creado, actualizado
      FROM anotacion_astete
     WHERE cuenta_id IS :cuentaId
     ORDER BY actualizado DESC, id DESC`);
  const crearAnotacionAstete = base.prepare(`
    INSERT INTO anotacion_astete
      (seccion, desde_bloque, desde, hasta_bloque, hasta, cita, texto, creado, actualizado, cuenta_id)
    VALUES
      (:seccion, :desdeBloque, :desde, :hastaBloque, :hasta, :cita, :texto, :fecha, :fecha, :cuentaId)
    RETURNING id, seccion, desde_bloque AS desdeBloque, desde,
              hasta_bloque AS hastaBloque, hasta, cita, texto, creado, actualizado`);
  const cambiarAnotacionAstete = base.prepare(`
    UPDATE anotacion_astete SET texto = ?, actualizado = ?
     WHERE id = ? AND cuenta_id IS ?
     RETURNING id, seccion, desde_bloque AS desdeBloque, desde,
               hasta_bloque AS hastaBloque, hasta, cita, texto, creado, actualizado`);
  const borrarAnotacionAstete = base.prepare(
    'DELETE FROM anotacion_astete WHERE id = ? AND cuenta_id IS ?',
  );

  // Una imagen es de quien sea dueño de su apunte: cada consulta pasa por él.
  const SUYA = 'apunte_id IN (SELECT id FROM apunte WHERE cuenta_id IS :cuentaId)';
  const CAMPOS = 'id, apunte_id, ancho, alto, descripcion';
  const imagenes = base.prepare(`SELECT ${CAMPOS} FROM imagen WHERE ${SUYA} ORDER BY id`);
  const ponerImagen = base.prepare(`
    INSERT INTO imagen (apunte_id, tipo, datos, ancho, alto, descripcion, creado)
    SELECT id, :tipo, :datos, :ancho, :alto, :descripcion, :fecha FROM apunte
     WHERE id = :apunteId AND cuenta_id IS :cuentaId
    RETURNING ${CAMPOS}`);
  const imagen = base.prepare(`SELECT tipo, datos FROM imagen WHERE id = :id AND ${SUYA}`);
  const borrarImagen = base.prepare(`DELETE FROM imagen WHERE id = :id AND ${SUYA}`);
  const bytes = base.prepare(
    `SELECT coalesce(sum(length(datos)), 0) AS total FROM imagen WHERE ${SUYA}`,
  );
  const comoImagen = ({ apunte_id: _, ...resto }: FilaImagen): Imagen => resto;
  const conImagenes = (filas: unknown[]): Apunte[] => {
    const porApunte = Map.groupBy(
      imagenes.all({ cuentaId }) as unknown as FilaImagen[],
      (i) => i.apunte_id,
    );
    return (filas as Apunte[]).map((a) => ({
      ...a,
      imagenes: (porApunte.get(a.id) ?? []).map(comoImagen),
    }));
  };

  const ensayos = base.prepare(
    'SELECT * FROM ensayo WHERE cuenta_id IS ? ORDER BY actualizado DESC, id DESC',
  );
  const ensayo = base.prepare('SELECT * FROM ensayo WHERE id = ? AND cuenta_id IS ?');
  const crearEnsayo = base.prepare(`
    INSERT INTO ensayo (titulo, cuerpo, creado, actualizado, cuenta_id)
    VALUES (:titulo, :cuerpo, :fecha, :fecha, :cuentaId) RETURNING *`);
  const cambiarEnsayo = base.prepare(
    `UPDATE ensayo SET titulo = ?, cuerpo = ?, actualizado = ?
      WHERE id = ? AND cuenta_id IS ? RETURNING *`,
  );
  const borrarEnsayo = base.prepare('DELETE FROM ensayo WHERE id = ? AND cuenta_id IS ?');

  const historial = (donde: string) =>
    base.prepare(`
      SELECT id, tipo, texto, partes, veces, fecha FROM historial
       WHERE cuenta_id IS :cuentaId AND ${donde}
         instr(clave, :contiene) > 0 AND (fecha, id) < (:fecha, :id)
       ORDER BY fecha DESC, id DESC LIMIT :limite`);
  const historialEntero = historial('');
  const historialDeTipo = historial('tipo = :tipo AND');
  const recordar = base.prepare(`
    INSERT INTO historial (tipo, clave, texto, partes, fecha, cuenta_id)
    VALUES (:tipo, :clave, :texto, coalesce(:partes, '[]'), :fecha, :cuentaId)
    ON CONFLICT DO UPDATE SET texto = excluded.texto, fecha = excluded.fecha,
      -- La respuesta llega en un segundo aviso de la misma consulta: no cuenta como otra vez.
      veces = veces + (:partes IS NULL), partes = coalesce(:partes, partes)
    RETURNING id, tipo, texto, partes, veces, fecha`);
  const borrarEntrada = base.prepare('DELETE FROM historial WHERE id = ? AND cuenta_id IS ?');
  const borrarHistorial = base.prepare('DELETE FROM historial WHERE cuenta_id IS ?');
  const comoEntrada = (fila: unknown): Entrada => {
    const f = fila as FilaEntrada;
    return { ...f, partes: JSON.parse(f.partes) };
  };

  return {
    apuntes: () => conImagenes(apuntes.all(cuentaId)),
    crearApunte(nuevo) {
      const fila = crearApunte.get({ ...nuevo, fecha: ahora(), cuentaId });
      return { ...(fila as unknown as Apunte), imagenes: [] };
    },
    cambiarApunte(id, texto) {
      const fila = cambiarApunte.get(texto, ahora(), id, cuentaId);
      return fila && conImagenes([fila])[0];
    },
    borrarApunte: (id) => void borrarApunte.run(id, cuentaId),
    anotacionesAstete: () => anotacionesAstete.all({ cuentaId }) as unknown as AnotacionAstete[],
    crearAnotacionAstete(nueva: NuevaAnotacionAstete) {
      return crearAnotacionAstete.get({
        ...nueva,
        fecha: ahora(),
        cuentaId,
      }) as unknown as AnotacionAstete;
    },
    cambiarAnotacionAstete(id, texto) {
      return cambiarAnotacionAstete.get(texto, ahora(), id, cuentaId) as
        | AnotacionAstete
        | undefined;
    },
    borrarAnotacionAstete: (id) => void borrarAnotacionAstete.run(id, cuentaId),
    ponerImagen(apunteId, nueva: NuevaImagen) {
      const fila = ponerImagen.get({ ...nueva, apunteId, fecha: ahora(), cuentaId });
      return fila && comoImagen(fila as unknown as FilaImagen);
    },
    imagen: (id) =>
      imagen.get({ id, cuentaId }) as unknown as Pick<NuevaImagen, 'tipo' | 'datos'> | undefined,
    borrarImagen: (id) => void borrarImagen.run({ id, cuentaId }),
    bytesEnImagenes: () => (bytes.get({ cuentaId }) as { total: number }).total,
    ensayos: () => ensayos.all(cuentaId) as unknown as Ensayo[],
    ensayo: (id) => ensayo.get(id, cuentaId) as unknown as Ensayo | undefined,
    crearEnsayo: (titulo, cuerpo) =>
      crearEnsayo.get({ titulo, cuerpo, fecha: ahora(), cuentaId }) as unknown as Ensayo,
    cambiarEnsayo: (id, titulo, cuerpo) =>
      cambiarEnsayo.get(titulo, cuerpo, ahora(), id, cuentaId) as unknown as Ensayo | undefined,
    borrarEnsayo: (id) => void borrarEnsayo.run(id, cuentaId),
    historial({ tipo, contiene, tras }, limite) {
      const comunes = {
        cuentaId,
        contiene: claveDeEntrada(contiene ?? ''),
        fecha: tras?.fecha ?? '9999',
        id: tras?.id ?? 0,
        limite,
      };
      const filas = tipo ? historialDeTipo.all({ ...comunes, tipo }) : historialEntero.all(comunes);
      return filas.map(comoEntrada);
    },
    recordar: (tipo, texto, partes) =>
      comoEntrada(
        recordar.get({
          tipo,
          // Una entrada hecha solo de signos se distingue por el texto tal cual.
          clave: claveDeEntrada(texto) || texto,
          texto,
          partes: partes ? JSON.stringify(partes) : null,
          fecha: ahora(),
          cuentaId,
        }),
      ),
    borrarEntrada: (id) => void borrarEntrada.run(id, cuentaId),
    borrarHistorial: () => void borrarHistorial.run(cuentaId),
  };
}
