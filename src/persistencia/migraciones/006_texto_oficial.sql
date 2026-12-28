-- El texto pasa a leerse de la edición oficial en vatican.va, con sus referencias (ADR-003).
-- Texto sin número que el libro pone antes de este numeral: el Credo, los Diez Mandamientos…
ALTER TABLE numeral ADD COLUMN previo TEXT CHECK (length(previo) > 0);
-- Página de vatican.va donde está el numeral, para enlazar al original.
ALTER TABLE numeral ADD COLUMN pagina TEXT;

DROP TABLE numeral_indice;
CREATE VIRTUAL TABLE numeral_indice USING fts5 (
  texto, epigrafe, titulo, previo,
  content = 'numeral', content_rowid = 'numero',
  tokenize = 'unicode61 remove_diacritics 2'
);
INSERT INTO numeral_indice (numeral_indice) VALUES ('rebuild');
