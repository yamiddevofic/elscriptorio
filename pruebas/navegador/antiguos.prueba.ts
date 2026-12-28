import { expect } from '@playwright/test';
import { accesible, test } from './comun.ts';

test('un catecismo antiguo se lee entero, sección por sección', async ({ page }) => {
  await page.goto('/biblioteca');
  await page.getByRole('link', { name: 'Catecismo de la doctrina cristiana' }).click();
  await expect(page).toHaveURL('/biblioteca/antiguos/astete');
  await expect(page.getByText('Varias normas y expresiones ya no están')).toBeVisible();
  await expect(page.getByRole('link', { name: 'transcripción de Wikisource' })).toBeVisible();
  await accesible(page);

  // Se recorre igual que el actual: por tema o en el orden del libro.
  await expect(page.locator('.temas').getByRole('link')).toHaveCount(6);
  await expect(page.locator('.temas')).toContainText('Primera parte');
  await page.getByRole('button', { name: 'Por capítulo' }).click();
  await expect(page.locator('.partes section')).toHaveCount(6);
  await accesible(page);
  await page.getByRole('link', { name: 'El nombre y la señal del cristiano' }).click();
  await expect(page.getByText('Hombre de Christo.', { exact: true })).toBeVisible();
  await accesible(page);
  const pasar = page.getByRole('navigation', { name: 'Pasar de sección' });
  await pasar.getByRole('link', { name: 'Primera parte: el Credo' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Primera parte: el Credo' }),
  ).toBeVisible();
});

test('un capítulo de dentro de una sección abre el libro por ahí', async ({ page }) => {
  await page.goto('/biblioteca/antiguos/astete');
  await page.locator('.temas').getByRole('link', { name: 'Virtudes' }).click();
  await expect(page).toHaveURL('/biblioteca/antiguos/astete/virtudes#p-76');
  await expect(page.getByText('Las Virtudes Teologales son tres.')).toBeInViewport();
});

test('una sección que no existe lo dice', async ({ page }) => {
  await page.goto('/biblioteca/antiguos/astete');
  await page.evaluate(() => history.pushState(null, '', '/biblioteca/antiguos/astete/otra'));
  await page.goForward().catch(() => null);
  await page.evaluate(() => dispatchEvent(new PopStateEvent('popstate')));
  await expect(page.getByRole('heading', { level: 1 })).toContainText('no existe');
});
