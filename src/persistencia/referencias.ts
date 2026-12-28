import type { Fuente, Numeral, RepositorioCatecismo } from '../dominio/catecismo.ts';
import { sinTildes } from '../dominio/palabras.ts';
import type { Base } from './base.ts';
import { buscarPorPalabras } from './catecismo.ts';

const COLUMNAS = `n.numero, n.parte, n.titulo, n.epigrafe, NULL AS previo, '' AS texto, n.pagina`;

/**
 * El Catecismo de una instalación pública sin permiso de reproducción (ADR-012): encuentra y enlaza
 * cada numeral, pero su texto siempre viene vacío porque no está en la base.
 */
export function repositorioReferencias(base: Base): RepositorioCatecismo {
  const fuente = base.prepare(`SELECT * FROM fuente WHERE slug = 'catecismo'`);
  const total = base.prepare('SELECT count(*) AS n FROM numeral_referencia');
  const varios = base.prepare(
    `SELECT ${COLUMNAS} FROM numeral_referencia n WHERE numero BETWEEN ? AND ? ORDER BY numero`,
  );
  const busqueda = base.prepare(`
    SELECT ${COLUMNAS}
      FROM referencia_indice i JOIN numeral_referencia n ON n.numero = i.rowid
     WHERE referencia_indice MATCH ?
     ORDER BY bm25(referencia_indice, 1.0, 5.0, 3.0, 1.0), n.numero
     LIMIT ?`);
  const rango = (desde: number, hasta: number) => varios.all(desde, hasta) as unknown as Numeral[];

  return {
    fuente: () => fuente.get() as unknown as Fuente | undefined,
    total: () => (total.get() as { n: number }).n,
    numeral: (numero) => rango(numero, numero)[0],
    rango,
    buscar: buscarPorPalabras(
      (expresion, limite) => busqueda.all(expresion, limite) as unknown as Numeral[],
    ),
  };
}

/** Las palabras en orden alfabético: el índice cuenta cuáles hay, no cómo se leían. */
const barajar = (texto: string | null): string =>
  (sinTildes(texto ?? '').match(/[\p{L}\p{N}]+/gu) ?? []).sort().join(' ');

/** Guarda dónde está y qué palabras tiene cada numeral. Nunca su texto. */
export function guardarReferencias(base: Base, fuente: Fuente, numerales: Numeral[]): void {
  const { n } = base.prepare('SELECT count(*) AS n FROM numeral').get() as { n: number };
  if (n > 0)
    throw new Error('Esa base tiene el texto completo: elige la de la instalación pública.');
  base.exec('BEGIN IMMEDIATE');
  try {
    base.exec('DELETE FROM numeral_referencia');
    base.exec(`INSERT INTO referencia_indice (referencia_indice) VALUES ('delete-all')`);
    base
      .prepare(`
        INSERT OR REPLACE INTO fuente
          (slug, titulo, edicion, institucion, autoridad, derechos, url, huella)
        VALUES (:slug, :titulo, :edicion, :institucion, :autoridad, 'extracto', :url, :huella)`)
      .run({
        slug: fuente.slug,
        titulo: fuente.titulo,
        edicion: fuente.edicion,
        institucion: fuente.institucion,
        autoridad: fuente.autoridad,
        url: fuente.url,
        huella: fuente.huella,
      });
    const referencia = base.prepare(
      'INSERT INTO numeral_referencia (numero, parte, titulo, epigrafe, pagina) VALUES (?, ?, ?, ?, ?)',
    );
    const indice = base.prepare(
      'INSERT INTO referencia_indice (rowid, texto, epigrafe, titulo, previo) VALUES (?, ?, ?, ?, ?)',
    );
    for (const n of numerales) {
      referencia.run(n.numero, n.parte, n.titulo, n.epigrafe, n.pagina);
      indice.run(
        n.numero,
        barajar(n.texto),
        barajar(n.epigrafe),
        barajar(n.titulo),
        barajar(n.previo),
      );
    }
    base.exec('COMMIT');
  } catch (error) {
    base.exec('ROLLBACK');
    throw error;
  }
}
