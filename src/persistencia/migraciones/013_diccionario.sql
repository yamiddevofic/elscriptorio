-- Términos que la persona añadió, corrigió o aprobó. Los de partida vienen con la aplicación: una
-- fila con el mismo nombre se muestra en su lugar y, al borrarla, vuelve a verse el original.
CREATE TABLE termino (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  -- El nombre sin tildes ni mayúsculas.
  clave       TEXT NOT NULL CHECK (length(clave) > 0),
  termino     TEXT NOT NULL,
  formas      TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(formas)),
  tema        TEXT NOT NULL,
  numerales   TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(numerales)),
  -- Vacía si basta con lo que dice el numeral.
  definicion  TEXT NOT NULL DEFAULT '',
  creado      TEXT NOT NULL,
  actualizado TEXT NOT NULL,
  cuenta_id   INTEGER REFERENCES cuenta(id) ON DELETE CASCADE
) STRICT;
CREATE UNIQUE INDEX termino_cuenta_clave ON termino (ifnull(cuenta_id, 0), clave);
