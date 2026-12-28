import { type DocumentNode, validate } from 'graphql';
import { expect, it } from 'vitest';
import { esquemaPublico } from '../../src/servidor/esquema.ts';
import { esquemaAjustes } from '../../src/servidor/esquema-ajustes.ts';
import { esquemaCuaderno } from '../../src/servidor/esquema-cuaderno.ts';
import * as publicas from '../../src/web/consultas.ts';
import * as deAjustes from '../../src/web/consultas-ajustes.ts';
import * as deCuaderno from '../../src/web/consultas-cuaderno.ts';

/** Un nombre mal escrito en la interfaz solo se vería al abrir esa página. */
const documentos = (modulo: object) =>
  Object.entries(modulo).filter(
    (par): par is [string, DocumentNode] =>
      par[1]?.kind === 'Document' &&
      par[1].definitions.some((d: { kind: string }) => d.kind === 'OperationDefinition'),
  );

it.each([
  ['pública', publicas, esquemaPublico, 6],
  ['de ajustes', deAjustes, esquemaAjustes, 10],
  ['del cuaderno', deCuaderno, esquemaCuaderno, 12],
])('toda consulta %s existe en su esquema', (_, modulo, esquema, minimo) => {
  const lista = documentos(modulo);
  expect(lista.length).toBeGreaterThanOrEqual(minimo);
  const fallos = lista.flatMap(([nombre, d]) =>
    validate(esquema, d).map((e) => `${nombre}: ${e.message}`),
  );
  expect(fallos).toEqual([]);
});
