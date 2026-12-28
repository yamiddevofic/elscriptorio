-- El cuaderno de quien estudia. Vive solo en este equipo: no se sirve en modo público (ADR-008).
CREATE TABLE apunte (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  -- Sin clave foránea: volver a cargar el Catecismo borra e inserta los numerales.
  numero      INTEGER CHECK (numero BETWEEN 1 AND 2865),
  cita        TEXT CHECK (length(cita) > 0),
  inicio      INTEGER CHECK (inicio >= 0),
  texto       TEXT NOT NULL DEFAULT '',
  creado      TEXT NOT NULL,
  actualizado TEXT NOT NULL,
  CHECK ((cita IS NULL) = (inicio IS NULL)),
  CHECK (cita IS NULL OR numero IS NOT NULL),
  CHECK (cita IS NOT NULL OR length(texto) > 0)
) STRICT;

CREATE INDEX apunte_numero ON apunte (numero);

CREATE TABLE ensayo (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  titulo      TEXT NOT NULL,
  cuerpo      TEXT NOT NULL,
  creado      TEXT NOT NULL,
  actualizado TEXT NOT NULL
) STRICT;

CREATE TABLE pregunta (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  texto  TEXT NOT NULL UNIQUE,
  partes TEXT NOT NULL CHECK (json_valid(partes)),
  creado TEXT NOT NULL
) STRICT;

-- Vectores del cuaderno y de las secciones. Se regeneran, igual que los del Catecismo.
CREATE TABLE vector_material (
  modelo  TEXT NOT NULL,
  clave   TEXT NOT NULL,
  huella  TEXT NOT NULL,
  valores BLOB NOT NULL,
  PRIMARY KEY (modelo, clave)
) STRICT, WITHOUT ROWID;
