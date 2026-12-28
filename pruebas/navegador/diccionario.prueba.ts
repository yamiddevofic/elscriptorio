import { expect } from '@playwright/test';
import { NOMBRE_AGENTE } from '../../src/dominio/agente.ts';
import { accesible, test } from './comun.ts';

// Comparten el diccionario de un mismo servidor: van en orden.
test.describe.configure({ mode: 'serial' });

test('se busca una palabra y se aprueba su borrador', async ({ page }) => {
  await page.goto('/biblioteca');
  await page.getByRole('link', { name: 'Abrir el diccionario' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Diccionario' })).toBeVisible();
  await page.getByRole('button', { name: 'P', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Purgatorio' })).toBeVisible();
  await accesible(page);

  await page.getByLabel('Buscar en el diccionario').fill('casulla');
  const ficha = page
    .locator('.termino')
    .filter({ has: page.getByText('Casulla', { exact: true }) });
  await expect(ficha).toContainText('Borrador escrito por una IA, sin revisar.');
  await page.getByRole('button', { name: 'Aprobar: Casulla' }).click();
  await expect(ficha).toContainText('Revisado por ti.');
  await page.getByRole('button', { name: 'Volver al original: Casulla' }).click();
  await page.getByRole('button', { name: 'Sí, volver' }).click();
  await expect(ficha).toContainText('Borrador escrito por una IA, sin revisar.');
});

test('se añade una palabra que falta, se corrige y se borra', async ({ page }) => {
  await page.goto('/biblioteca/diccionario?busca=zampo%C3%B1a');
  await expect(page.getByText('«zampoña» todavía no está. Puedes añadirla arriba.')).toBeVisible();
  await page.getByText('Añadir una palabra').click();
  await page.getByLabel('Término', { exact: true }).fill('Zampoña');
  await page.getByLabel(/^Definición/).fill('Instrumento de los pastores del pesebre.');
  await accesible(page);
  await page.getByRole('button', { name: 'Añadir al diccionario' }).click();
  await expect(page.getByText('«Zampoña» ya está en el diccionario.')).toBeVisible();
  const ficha = page.locator('.termino');
  await expect(ficha).toHaveCount(1);
  await expect(ficha).toContainText('Instrumento de los pastores del pesebre.');

  await page.getByRole('button', { name: 'Editar término: Zampoña' }).click();
  await ficha.getByLabel(/^Definición/).fill('Flauta de los pastores.');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(ficha).toContainText('Flauta de los pastores.');
  await page.reload();
  await expect(ficha).toContainText('Flauta de los pastores.');

  await page.getByRole('button', { name: `Preguntar a ${NOMBRE_AGENTE} sobre Zampoña` }).click();
  await expect(page.getByRole('dialog')).toContainText('Flauta de los pastores.');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Borrar término: Zampoña' }).click();
  await page.getByRole('button', { name: 'Sí, borrar' }).click();
  await expect(ficha).toHaveCount(0);
});

test('no deja repetir una palabra y explica por qué', async ({ page }) => {
  await page.goto('/biblioteca/diccionario');
  await page.getByText('Añadir una palabra').click();
  await page.getByLabel('Término', { exact: true }).fill('purgatorio');
  await page.getByLabel(/^Definición/).fill('Otra.');
  await page.getByRole('button', { name: 'Añadir al diccionario' }).click();
  await expect(page.getByRole('alert')).toContainText('ya está en el diccionario');
});
