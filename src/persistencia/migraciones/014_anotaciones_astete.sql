-- Los fragmentos de Astete no son numerales del CEC. Se guardan en una tabla propia,
-- con las mismas fronteras de cuenta del cuaderno y una coordenada de lectura estable.
CREATE TABLE anotacion_astete (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  seccion      TEXT NOT NULL CHECK (seccion IN (
                 'oraciones', 'cristiano', 'credo', 'oracion', 'mandamientos',
                 'iglesia', 'sacramentos', 'virtudes', 'dones', 'novisimos'
               )),
  desde_bloque INTEGER NOT NULL CHECK (desde_bloque BETWEEN 0 AND 20000),
  desde        INTEGER NOT NULL CHECK (desde BETWEEN 0 AND 20000),
  hasta_bloque INTEGER NOT NULL CHECK (hasta_bloque BETWEEN desde_bloque AND desde_bloque + 100),
  hasta        INTEGER NOT NULL CHECK (hasta BETWEEN 0 AND 20000),
  cita         TEXT NOT NULL CHECK (length(cita) BETWEEN 2 AND 6000),
  texto        TEXT NOT NULL DEFAULT '' CHECK (length(texto) <= 10000),
  creado       TEXT NOT NULL,
  actualizado  TEXT NOT NULL,
  cuenta_id    INTEGER REFERENCES cuenta(id) ON DELETE CASCADE,
  CHECK (hasta_bloque > desde_bloque OR hasta > desde)
) STRICT;

CREATE INDEX anotacion_astete_cuenta_seccion
  ON anotacion_astete (cuenta_id, seccion, desde_bloque, id);
