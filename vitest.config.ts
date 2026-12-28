import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['pruebas/{unidad,integracion}/**/*.prueba.ts'] },
  // `graphql` exige una sola copia: sin la condición «development» se usa la misma que en Node.
  ssr: { resolve: { conditions: ['node', 'import', 'module-sync', 'default'] } },
});
