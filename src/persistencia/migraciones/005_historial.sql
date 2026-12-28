-- Un solo historial para preguntas, búsquedas y numerales abiertos. La tabla anterior no llegó a usarse.
DROP TABLE pregunta;

CREATE TABLE historial (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo   TEXT NOT NULL CHECK (tipo IN ('pregunta', 'consulta', 'numeral')),
  -- Texto sin tildes, mayúsculas ni signos: repetir algo actualiza su entrada en vez de duplicarla.
  clave  TEXT NOT NULL,
  texto  TEXT NOT NULL,
  partes TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(partes)),
  veces  INTEGER NOT NULL DEFAULT 1,
  fecha  TEXT NOT NULL,
  UNIQUE (tipo, clave)
) STRICT;

-- Las páginas se piden desde la última entrada vista: cuestan lo mismo con cien que con cien mil.
CREATE INDEX historial_fecha ON historial (fecha DESC, id DESC);
CREATE INDEX historial_tipo_fecha ON historial (tipo, fecha DESC, id DESC);
