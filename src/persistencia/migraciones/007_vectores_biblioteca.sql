-- Índice de documentos oficiales complementarios. Independiente del cuaderno personal.
CREATE TABLE vector_biblioteca (
  modelo  TEXT NOT NULL,
  clave   TEXT NOT NULL,
  huella  TEXT NOT NULL,
  valores BLOB NOT NULL,
  PRIMARY KEY (modelo, clave)
) STRICT, WITHOUT ROWID;
