-- Fuentes que la persona reúne para estudiar. Son suyas: no se mezclan con los documentos oficiales.
CREATE TABLE recurso (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo             TEXT NOT NULL
                   CHECK (tipo IN ('libro', 'articulo', 'pagina', 'video', 'audio', 'otro')),
  titulo           TEXT NOT NULL CHECK (length(trim(titulo)) > 0),
  autor            TEXT NOT NULL DEFAULT '',
  enlace           TEXT CHECK (enlace IS NULL OR enlace LIKE 'http%'),
  texto            TEXT NOT NULL DEFAULT '',
  -- Borrar una investigación no borra las fuentes que se reunieron para ella.
  investigacion_id INTEGER REFERENCES investigacion(id) ON DELETE SET NULL,
  creado           TEXT NOT NULL,
  actualizado      TEXT NOT NULL,
  cuenta_id        INTEGER REFERENCES cuenta(id) ON DELETE CASCADE
) STRICT;
CREATE INDEX recurso_cuenta_actualizado ON recurso (cuenta_id, actualizado DESC, id DESC);
CREATE INDEX recurso_investigacion ON recurso (investigacion_id);
