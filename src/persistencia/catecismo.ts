import type { Fuente, Numeral, RepositorioCatecismo } from '../dominio/catecismo.ts';
import { raiz, terminos } from '../dominio/palabras.ts';
import type { Base } from './base.ts';

const COLUMNAS = 'numero, parte, titulo, epigrafe, previo, texto, pagina';

/** FTS5 no conoce el español: además de la palabra exacta se busca por su raíz. */
const expresion = (palabras: string[], union: 'AND' | 'OR') =>
  palabras.map((p) => `("${p}" OR ${raiz(p)}*)`).join(` ${union} `);

/** La búsqueda por palabras, sobre cualquiera de los dos índices del Catecismo. */
export const buscarPorPalabras =
  (consultar: (expresion: string, limite: number) => Numeral[]) =>
  (consulta: string, limite: number): Numeral[] => {
    const palabras = terminos(consulta);
    if (palabras.length === 0) return [];
    const todas = consultar(expresion(palabras, 'AND'), limite);
    if (todas.length >= limite || palabras.length === 1) return todas;
    // Primero los que reúnen todas las palabras; se completa con los que tienen alguna.
    const vistos = new Set(todas.map((n) => n.numero));
    const algunas = consultar(expresion(palabras, 'OR'), limite);
    return [...todas, ...algunas.filter((n) => !vistos.has(n.numero))].slice(0, limite);
  };

export function repositorioCatecismo(base: Base): RepositorioCatecismo {
  const fuente = base.prepare(`SELECT * FROM fuente WHERE slug = 'catecismo'`);
  const total = base.prepare('SELECT count(*) AS n FROM numeral');
  const uno = base.prepare(`SELECT ${COLUMNAS} FROM numeral WHERE numero = ?`);
  const varios = base.prepare(
    `SELECT ${COLUMNAS} FROM numeral WHERE numero BETWEEN ? AND ? ORDER BY numero`,
  );
  const busqueda = base.prepare(`
    SELECT n.numero, n.parte, n.titulo, n.epigrafe, n.previo, n.texto, n.pagina
      FROM numeral_indice i JOIN numeral n ON n.numero = i.rowid
     WHERE numeral_indice MATCH ?
     ORDER BY bm25(numeral_indice, 1.0, 5.0, 3.0, 1.0), n.numero
     LIMIT ?`);

  return {
    fuente: () => fuente.get() as unknown as Fuente | undefined,
    total: () => (total.get() as { n: number }).n,
    numeral: (numero) => uno.get(numero) as unknown as Numeral | undefined,
    rango: (desde, hasta) => varios.all(desde, hasta) as unknown as Numeral[],
    buscar: buscarPorPalabras(
      (expresion, limite) => busqueda.all(expresion, limite) as unknown as Numeral[],
    ),
  };
}

/** Sustituye el Catecismo completo en una transacción: o queda entero o queda como estaba. */
export function guardarCatecismo(base: Base, fuente: Fuente, numerales: Numeral[]): void {
  base.exec('BEGIN IMMEDIATE');
  try {
    base.exec('DELETE FROM numeral');
    // Se conserva el nivel de derechos: cambiarlo es una decisión, no parte de la ingesta.
    base
      .prepare(`
        INSERT INTO fuente (slug, titulo, edicion, institucion, autoridad, derechos, url, huella)
        VALUES (:slug, :titulo, :edicion, :institucion, :autoridad, :derechos, :url, :huella)
        ON CONFLICT (slug) DO UPDATE SET titulo = excluded.titulo, edicion = excluded.edicion,
          institucion = excluded.institucion, autoridad = excluded.autoridad,
          url = excluded.url, huella = excluded.huella`)
      .run({ ...fuente });
    const insertar = base.prepare(`
      INSERT INTO numeral (numero, fuente, parte, titulo, epigrafe, previo, texto, pagina)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const n of numerales) {
      insertar.run(
        n.numero,
        fuente.slug,
        n.parte,
        n.titulo,
        n.epigrafe,
        n.previo,
        n.texto,
        n.pagina,
      );
    }
    base.exec(`INSERT INTO numeral_indice (numeral_indice) VALUES ('rebuild')`);
    base.exec('COMMIT');
  } catch (error) {
    base.exec('ROLLBACK');
    throw error;
  }
}
