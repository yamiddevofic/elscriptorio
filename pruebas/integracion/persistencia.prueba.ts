import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import type { RepositorioCatecismo } from '../../src/dominio/catecismo.ts';
import { abrirBase, type Base, migrar } from '../../src/persistencia/base.ts';
import { guardarCatecismo, repositorioCatecismo } from '../../src/persistencia/catecismo.ts';
import { libroDeConsumo } from '../../src/persistencia/consumo.ts';
import { repositorioSecciones } from '../../src/persistencia/secciones.ts';
import { FUENTE, NUMERALES, numeral } from '../ayudas.ts';

let base: Base;
let catecismo: RepositorioCatecismo;
beforeEach(() => {
  base = abrirBase(':memory:');
  guardarCatecismo(base, FUENTE, NUMERALES);
  catecismo = repositorioCatecismo(base);
});

describe('migraciones', () => {
  it('no se repiten y dejan las siete secciones', () => {
    expect(migrar(base)).toEqual([]);
    expect(repositorioSecciones(base).todas()).toHaveLength(7);
  });

  it('una migración que falla no deja nada a medias', () => {
    const carpeta = mkdtempSync(join(tmpdir(), 'migraciones-'));
    try {
      writeFileSync(join(carpeta, '001_buena.sql'), 'CREATE TABLE a (x);');
      writeFileSync(join(carpeta, '002_mala.sql'), 'CREATE TABLE b (x); ESTO NO ES SQL;');
      const nueva = new DatabaseSync(':memory:');
      expect(() => migrar(nueva, carpeta)).toThrow('002_mala.sql');
      expect(nueva.prepare('PRAGMA user_version').get()).toEqual({ user_version: 1 });
      expect(
        nueva.prepare("SELECT name FROM sqlite_master WHERE name = 'b'").get(),
      ).toBeUndefined();
    } finally {
      rmSync(carpeta, { recursive: true });
    }
  });

  it('rechaza una base más nueva que la aplicación', () => {
    base.exec('PRAGMA user_version = 99');
    expect(() => migrar(base)).toThrow('Actualiza la aplicación');
  });
});

describe('catecismo', () => {
  const buscar = (consulta: string, limite = 8) =>
    catecismo.buscar(consulta, limite).map((n) => n.numero);

  it('busca sin tildes y por la raíz de la palabra', () => {
    expect(buscar('CANCION').sort()).toEqual([2, 3]);
    expect(buscar('jardines').sort()).toEqual([1, 3, 4, 5]);
  });
  it('pone primero los numerales con todas las palabras', () => {
    expect(buscar('canción en el jardín')[0]).toBe(3);
    expect(buscar('canción en el jardín').length).toBeGreaterThan(1);
  });
  it('respeta el límite y no se rompe con signos del índice', () => {
    expect(buscar('jardín canción', 2)).toHaveLength(2);
    expect(buscar('"jardín" AND (NOT')).toContain(1);
    expect(buscar('* ^ " ( )')).toEqual([]);
  });
  it('lee rangos en orden', () => {
    expect(catecismo.rango(2, 4).map((n) => n.numero)).toEqual([2, 3, 4]);
  });
  it('si la ingesta falla, conserva lo que había', () => {
    expect(() => guardarCatecismo(base, FUENTE, [numeral(1, 'Nuevo'), numeral(2, '')])).toThrow();
    expect(catecismo.total()).toBe(NUMERALES.length);
    expect(catecismo.numeral(1)?.texto).toBe(NUMERALES[0]?.texto);
  });
  it('volver a ingerir no cambia los derechos ya decididos', () => {
    base.exec("UPDATE fuente SET derechos = 'referencia'");
    guardarCatecismo(base, FUENTE, NUMERALES);
    expect(catecismo.fuente()?.derechos).toBe('referencia');
  });
});

describe('consumo', () => {
  it('suma solo lo de este mes', () => {
    const libro = libroDeConsumo(base);
    libro.anotar({ modelo: 'm', entrada: 1, salida: 1, cache: 0, usd: 0.25, ms: 1 });
    base.exec(
      `INSERT INTO consumo_ia (fecha, modelo, entrada, salida, cache, usd, ms)
       VALUES ('2020-01-01T00:00:00.000Z', 'm', 1, 1, 0, 9, 1)`,
    );
    expect(libro.gastadoEsteMes()).toBeCloseTo(0.25);
  });
  it('no tiene dónde guardar la pregunta', () => {
    const columnas = base.prepare("SELECT name FROM pragma_table_info('consumo_ia')").all();
    expect(columnas.map((c) => c.name)).toEqual([
      'id',
      'fecha',
      'modelo',
      'entrada',
      'salida',
      'cache',
      'usd',
      'ms',
      'cuenta_id',
    ]);
  });
});
