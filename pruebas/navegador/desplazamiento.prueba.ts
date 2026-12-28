import { expect, type Page } from '@playwright/test';
import { irPorElMenu, test } from './comun.ts';

const alto = (page: Page) => page.evaluate(() => Math.round(window.scrollY));
const enReposo = (page: Page) => expect(page.locator('html')).not.toHaveClass(/lenis-scrolling/);

/** Mueve la rueda sobre el contenido. */
async function rueda(page: Page, delta: number) {
  await page.mouse.move(300, 400);
  await page.mouse.wheel(0, delta);
}

test('la rueda desplaza la página con suavidad y luego descansa', async ({ page }) => {
  await page.goto('/preguntas-frecuentes');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(() => {
    const paradas: number[] = [];
    Object.assign(window, { paradas });
    window.addEventListener('scroll', () => paradas.push(window.scrollY));
  });
  await rueda(page, 200);
  await expect.poll(() => alto(page)).toBe(200);
  await enReposo(page);
  const paradas = await page.evaluate(() => (window as unknown as { paradas: number[] }).paradas);
  expect(new Set(paradas).size).toBeGreaterThan(3);
  expect(paradas).toEqual(paradas.toSorted((a, b) => a - b));
});

test('cambiar de página a media inercia empieza la nueva desde arriba', async ({ page }) => {
  await page.goto('/preguntas-frecuentes');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await rueda(page, 200);
  await expect.poll(() => alto(page)).toBeGreaterThan(0);
  await page.evaluate(() =>
    document.querySelector<HTMLAnchorElement>('.cabecera a[href="/biblioteca"]')?.click(),
  );
  await expect(page.getByRole('heading', { level: 1, name: 'Biblioteca' })).toBeVisible();
  await enReposo(page);
  expect(await alto(page)).toBe(0);
});

test('con las animaciones detenidas, el desplazamiento es el del navegador', async ({ page }) => {
  await page.goto('/preguntas-frecuentes');
  await expect(page.locator('html')).toHaveClass(/lenis/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('html')).not.toHaveClass(/lenis/);
  await rueda(page, 200);
  await expect.poll(() => alto(page)).toBe(200);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('html')).toHaveClass(/lenis/);
  // Volver a encenderlo no mueve la página.
  expect(await alto(page)).toBe(200);
});

test('la rueda sobre el chat no arrastra la página', async ({ page }) => {
  await page.goto('/preguntas-frecuentes');
  await irPorElMenu(page, 'Biblioteca');
  await page.locator('.scrib-lanzador').click();
  const caja = await page.locator('.scrib-mensajes').boundingBox();
  if (!caja) throw new Error('No se ve el chat.');
  await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2);
  await page.mouse.wheel(0, 120);
  await expect(page.locator('html')).not.toHaveClass(/lenis-smooth/);
});
