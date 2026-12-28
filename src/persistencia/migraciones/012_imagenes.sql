-- Imágenes de los apuntes. Van en la base, así que se copian, se separan por cuenta y se borran con ellos.
CREATE TABLE imagen (
  -- AUTOINCREMENT no reutiliza números: el navegador puede guardar cada imagen por su dirección.
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  apunte_id   INTEGER NOT NULL REFERENCES apunte(id) ON DELETE CASCADE,
  tipo        TEXT NOT NULL CHECK (tipo IN ('image/webp', 'image/jpeg', 'image/png')),
  datos       BLOB NOT NULL CHECK (length(datos) BETWEEN 1 AND 1500000),
  ancho       INTEGER NOT NULL CHECK (ancho > 0),
  alto        INTEGER NOT NULL CHECK (alto > 0),
  descripcion TEXT NOT NULL DEFAULT '',
  creado      TEXT NOT NULL
) STRICT;

CREATE INDEX imagen_apunte ON imagen (apunte_id, id);
