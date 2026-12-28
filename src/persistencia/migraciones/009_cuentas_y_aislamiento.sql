-- Identidades verificadas y sesiones de Scriptorio. El token de sesión nunca se guarda en claro.
CREATE TABLE cuenta (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  correo            TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK (length(trim(correo)) > 0),
  password_hash     TEXT,
  correo_verificado TEXT,
  creado            TEXT NOT NULL,
  actualizado       TEXT NOT NULL,
  CHECK (password_hash IS NULL OR length(password_hash) > 0)
) STRICT;

CREATE TABLE sesion (
  huella     TEXT PRIMARY KEY CHECK (length(huella) = 64),
  cuenta_id  INTEGER NOT NULL REFERENCES cuenta(id) ON DELETE CASCADE,
  creada     TEXT NOT NULL,
  vence      TEXT NOT NULL,
  ultimo_uso TEXT NOT NULL
) STRICT, WITHOUT ROWID;

CREATE INDEX sesion_cuenta ON sesion (cuenta_id, vence);

-- Las filas anteriores quedan sin propietario. Ninguna cuenta nueva puede leerlas por defecto.
ALTER TABLE apunte ADD COLUMN cuenta_id INTEGER REFERENCES cuenta(id) ON DELETE CASCADE;
ALTER TABLE ensayo ADD COLUMN cuenta_id INTEGER REFERENCES cuenta(id) ON DELETE CASCADE;
ALTER TABLE investigacion ADD COLUMN cuenta_id INTEGER REFERENCES cuenta(id) ON DELETE CASCADE;

CREATE INDEX apunte_cuenta_id ON apunte (cuenta_id, id DESC);
CREATE INDEX ensayo_cuenta_actualizado ON ensayo (cuenta_id, actualizado DESC, id DESC);
CREATE INDEX investigacion_cuenta_actualizado
  ON investigacion (cuenta_id, actualizado DESC, id DESC);

-- La unicidad del historial ahora es por cuenta, no entre todas las personas.
ALTER TABLE historial RENAME TO historial_anterior;
CREATE TABLE historial (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo      TEXT NOT NULL CHECK (tipo IN ('pregunta', 'consulta', 'numeral')),
  clave     TEXT NOT NULL,
  texto     TEXT NOT NULL,
  partes    TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(partes)),
  veces     INTEGER NOT NULL DEFAULT 1,
  fecha     TEXT NOT NULL,
  cuenta_id INTEGER REFERENCES cuenta(id) ON DELETE CASCADE
) STRICT;
INSERT INTO historial (id, tipo, clave, texto, partes, veces, fecha)
  SELECT id, tipo, clave, texto, partes, veces, fecha FROM historial_anterior;
DROP TABLE historial_anterior;
CREATE INDEX historial_fecha ON historial (fecha DESC, id DESC);
CREATE INDEX historial_tipo_fecha ON historial (tipo, fecha DESC, id DESC);
CREATE INDEX historial_cuenta_fecha ON historial (cuenta_id, fecha DESC, id DESC);
CREATE UNIQUE INDEX historial_cuenta_unico
  ON historial (coalesce(cuenta_id, 0), tipo, clave);

-- Los vectores de las notas se separan por cuenta. 0 conserva el espacio local anterior,
-- que no se asigna automáticamente a ninguna cuenta pública.
ALTER TABLE vector_material RENAME TO vector_material_anterior;
CREATE TABLE vector_material (
  cuenta_id INTEGER NOT NULL DEFAULT 0,
  modelo    TEXT NOT NULL,
  clave     TEXT NOT NULL,
  huella    TEXT NOT NULL,
  valores   BLOB NOT NULL,
  PRIMARY KEY (cuenta_id, modelo, clave)
) STRICT, WITHOUT ROWID;
INSERT INTO vector_material (cuenta_id, modelo, clave, huella, valores)
  SELECT 0, modelo, clave, huella, valores FROM vector_material_anterior;
DROP TABLE vector_material_anterior;

-- Costos de IA por cuenta. Las peticiones anónimas no tienen cuenta_id.
ALTER TABLE consumo_ia ADD COLUMN cuenta_id INTEGER REFERENCES cuenta(id) ON DELETE SET NULL;
CREATE INDEX consumo_ia_cuenta_fecha ON consumo_ia (cuenta_id, fecha);

CREATE TABLE preferencia_cuenta (
  cuenta_id INTEGER PRIMARY KEY REFERENCES cuenta(id) ON DELETE CASCADE,
  datos     TEXT NOT NULL CHECK (json_valid(datos)),
  actualizado TEXT NOT NULL
) STRICT;
