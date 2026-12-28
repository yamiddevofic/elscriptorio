-- Lo que una instalación pública sabe del Catecismo sin tener su texto (ADR-012): dónde está cada
-- numeral y qué palabras contiene, en orden alfabético. Con esto se encuentra, pero no se lee.
CREATE TABLE numeral_referencia (
  numero   INTEGER PRIMARY KEY CHECK (numero BETWEEN 1 AND 2865),
  parte    INTEGER NOT NULL CHECK (parte BETWEEN 0 AND 4),
  titulo   TEXT NOT NULL,
  epigrafe TEXT,
  pagina   TEXT
) STRICT;

-- Sin contenido: el índice no puede devolver lo que indexa. Las columnas y sus pesos son los mismos
-- que en numeral_indice, para que las dos instalaciones encuentren lo mismo.
CREATE VIRTUAL TABLE referencia_indice USING fts5 (
  texto, epigrafe, titulo, previo,
  content = '',
  tokenize = 'unicode61 remove_diacritics 2'
);
