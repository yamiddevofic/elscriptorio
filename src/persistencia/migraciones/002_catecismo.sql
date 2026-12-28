CREATE TABLE fuente (
  slug        TEXT PRIMARY KEY,
  titulo      TEXT NOT NULL,
  edicion     TEXT NOT NULL,
  institucion TEXT NOT NULL,
  autoridad   TEXT NOT NULL CHECK (autoridad IN ('escritura', 'magisterio', 'norma-canonica',
                'norma-liturgica', 'orientacion-local', 'teologia', 'devocion', 'catequesis')),
  derechos    TEXT NOT NULL DEFAULT 'privado'
                CHECK (derechos IN ('completo', 'extracto', 'referencia', 'privado')),
  url         TEXT NOT NULL,
  huella      TEXT NOT NULL CHECK (length(huella) = 64)
) STRICT;

CREATE TABLE numeral (
  numero   INTEGER PRIMARY KEY CHECK (numero BETWEEN 1 AND 2865),
  fuente   TEXT NOT NULL REFERENCES fuente (slug),
  parte    INTEGER NOT NULL CHECK (parte BETWEEN 0 AND 4),
  titulo   TEXT NOT NULL,
  epigrafe TEXT,
  texto    TEXT NOT NULL CHECK (length(texto) > 0)
) STRICT;

-- Índice de palabras sobre la tabla, sin copiar el texto. No distingue tildes.
CREATE VIRTUAL TABLE numeral_indice USING fts5 (
  texto, epigrafe, titulo,
  content = 'numeral', content_rowid = 'numero',
  tokenize = 'unicode61 remove_diacritics 2'
);

-- Consumo de la IA. A propósito no guarda la pregunta ni la respuesta.
CREATE TABLE consumo_ia (
  id       INTEGER PRIMARY KEY,
  fecha    TEXT NOT NULL,
  modelo   TEXT NOT NULL,
  entrada  INTEGER NOT NULL,
  salida   INTEGER NOT NULL,
  cache    INTEGER NOT NULL,
  usd      REAL NOT NULL,
  ms       INTEGER NOT NULL
) STRICT;

CREATE INDEX consumo_ia_fecha ON consumo_ia (fecha);
