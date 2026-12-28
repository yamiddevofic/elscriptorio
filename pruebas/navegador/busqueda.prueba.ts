import { expect } from '@playwright/test';
import { NOMBRE_AGENTE } from '../../src/dominio/agente.ts';
import { accesible, barra, test } from './comun.ts';

test('la lupa busca y la cabecera sugiere resultados desde cualquier página', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Buscar', exact: true })).toBeVisible();
  await page.goto('/catecismo/3');
  const campo = barra(page);
  await expect(campo).toBeVisible();
  await campo.fill('jardín');
  const opciones = page.getByRole('listbox', { name: 'Resultados sugeridos' });
  await expect(opciones.getByRole('option').first()).toBeVisible();
  await campo.press('ArrowDown');
  await expect(opciones.getByRole('option').first()).toHaveAttribute('aria-selected', 'true');
  await campo.press('Enter');
  await expect(page).toHaveURL('/catecismo/5');
  // Al llegar a otra página la barra se vacía: se escribe cuando ya se ve.
  await expect(page.locator('.numeral-cifra')).toHaveText('5');
  await expect(campo).toHaveValue('');
  await campo.fill('molino');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page).toHaveURL('/estudio');
  await expect(page.locator('.numeral').first()).toBeVisible();
  await accesible(page);
});

test('preguntar es una acción explícita junto a las sugerencias', async ({ page }) => {
  await page.goto('/');
  await barra(page).fill('¿Qué hay en el jardín?');
  await page.getByRole('button', { name: `Preguntar a ${NOMBRE_AGENTE}` }).click();
  await expect(page).toHaveURL('/estudio');
  await expect(page.getByText('En el jardín se canta.')).toBeVisible();
});

test('la búsqueda encuentra documentos oficiales y permite abrir su referencia', async ({
  page,
}) => {
  await page.goto('/biblioteca');
  await barra(page).fill('Duodecimum Saeculum');
  const opcion = page.getByRole('option', { name: /Duodecimum Saeculum/ });
  await expect(opcion).toBeVisible();
  await opcion.click();
  await expect(page).toHaveURL('/biblioteca/fuentes/duodecimum-saeculum');
  await expect(page.getByRole('heading', { name: 'Duodecimum Saeculum' })).toBeVisible();
  await expect(
    page.getByRole('link', { name: /Leer el documento en la Santa Sede/ }),
  ).toHaveAttribute('href', /vatican\.va/);
  const respuesta = await page.goto('/biblioteca/fuentes/duodecimum-saeculum');
  expect(respuesta?.status()).toBe(200);
});
