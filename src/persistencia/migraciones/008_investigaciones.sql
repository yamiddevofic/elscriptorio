-- Preguntas elegidas por la persona para investigar, independientes del historial.
CREATE TABLE investigacion (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  pregunta     TEXT NOT NULL CHECK (length(trim(pregunta)) > 0),
  respuesta    TEXT NOT NULL DEFAULT '',
  fuentes      TEXT NOT NULL DEFAULT '',
  estado       TEXT NOT NULL DEFAULT 'pendiente'
               CHECK (estado IN ('pendiente', 'investigando', 'respondida')),
  creado       TEXT NOT NULL,
  actualizado  TEXT NOT NULL,
  CHECK (estado <> 'respondida' OR length(trim(respuesta)) > 0)
) STRICT;
CREATE INDEX investigacion_actualizada ON investigacion (actualizado DESC, id DESC);
