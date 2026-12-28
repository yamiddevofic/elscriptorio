-- Preferencias de Configuración, en una sola fila. Las claves de los proveedores no se guardan aquí.
CREATE TABLE ajustes (
  id    INTEGER PRIMARY KEY CHECK (id = 1),
  datos TEXT NOT NULL CHECK (json_valid(datos))
) STRICT;

-- Se regenera a partir del texto. La huella permite saber si el numeral cambió desde entonces.
CREATE TABLE vector (
  modelo  TEXT NOT NULL,
  numero  INTEGER NOT NULL,
  huella  TEXT NOT NULL,
  valores BLOB NOT NULL,
  PRIMARY KEY (modelo, numero)
) STRICT, WITHOUT ROWID;
