import { expect, type Page } from '@playwright/test';
import { accesible, test } from './comun.ts';

const pagina = (page: Page, cual: 'anterior' | 'siguiente') =>
  page.getByRole('button', { name: `Página ${cual}` });
const cifra = (page: Page, numero: number) =>
  page.locator('.libro-texto .numeral-cifra').getByText(`${numero}`, { exact: true }).first();
const enVuelo = (page: Page) => page.locator('.libro-vuelo');

test('lo que no cabe se lee pasando páginas, y la hoja se ve pasar', async ({ page }) => {
  await page.goto('/catecismo/6-10');
  await expect(cifra(page, 6)).toBeInViewport();
  await expect(cifra(page, 10)).not.toBeInViewport();
  await expect(pagina(page, 'anterior')).toBeEnabled();
  const folio = page.locator('.folio-del-libro [role="status"]');
  // Con la letra definitiva cambian las páginas que ocupa el texto.
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const antes = await folio.textContent();

  await pagina(page, 'siguiente').click();
  await expect(folio).not.toHaveText(antes ?? '');
  // La copia que gira se retira: solo queda el texto de verdad, una vez.
  await expect(enVuelo(page)).toHaveCount(0);
  await expect(cifra(page, 6)).not.toBeInViewport();
  await expect(page.locator('.numeral')).toHaveCount(5);
  await accesible(page);

  await pagina(page, 'anterior').click();
  await expect(folio).toHaveText(antes ?? '');
  await expect(enVuelo(page)).toHaveCount(0);
  await expect(cifra(page, 6)).toBeInViewport();
});

test('después de la última página sigue el pasaje de al lado, y se puede volver', async ({
  page,
}) => {
  await page.goto('/catecismo/6-10');
  await expect(cifra(page, 6)).toBeInViewport();
  for (let i = 0; i < 30 && page.url().endsWith('6-10'); i++) {
    await pagina(page, 'siguiente').click();
    await expect(enVuelo(page)).toHaveCount(0);
  }
  await expect(page).toHaveURL('/catecismo/11-15');
  await expect(cifra(page, 11)).toBeInViewport();
  // Hacia atrás se entra por el final, como en un libro.
  await pagina(page, 'anterior').click();
  await expect(page).toHaveURL('/catecismo/6-10');
  await expect(enVuelo(page)).toHaveCount(0);
  await expect(cifra(page, 6)).not.toBeInViewport();
});

test('se hojea con las flechas, pero no mientras se escribe', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Sin teclado físico.');
  await page.goto('/catecismo/6-10');
  const folio = page.locator('.folio-del-libro [role="status"]');
  await expect(folio).toContainText('Páginas 1-2');
  await page.keyboard.press('ArrowRight');
  await expect(folio).toContainText('Páginas 3-4');
  await page.getByRole('combobox').fill('jardín');
  await page.keyboard.press('ArrowLeft');
  await expect(folio).toContainText('Páginas 3-4');
});

test('el tabulador abre el libro por donde está lo que enfoca', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Sin teclado físico.');
  await page.goto('/catecismo/6-10');
  const boton = page.getByRole('button', { name: 'Compartir el numeral 10' });
  await expect(boton).not.toBeInViewport();
  await boton.focus();
  await expect(boton).toBeInViewport();
  await expect(cifra(page, 6)).not.toBeInViewport();
});

test('en el teléfono se pasa la hoja con el dedo', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Es propio de la pantalla táctil.');
  await page.goto('/catecismo/6-10');
  const folio = page.locator('.folio-del-libro [role="status"]');
  await expect(folio).toHaveText(/^1 de/);
  await page.locator('.libro-paginas').evaluate((libro) => {
    const { left, top, width } = libro.getBoundingClientRect();
    const dedo = (tipo: string, x: number) =>
      libro.dispatchEvent(
        new PointerEvent(tipo, {
          bubbles: true,
          pointerType: 'touch',
          clientX: x,
          clientY: top + 80,
        }),
      );
    dedo('pointerdown', left + width * 0.8);
    dedo('pointerup', left + width * 0.3);
  });
  await expect(folio).toHaveText(/^2 de/);
});

test('con movimiento reducido la página cambia sin girar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/catecismo/6-10');
  await expect(cifra(page, 6)).toBeInViewport();
  const giros = await page.evaluate(async () => {
    let vistos = 0;
    new MutationObserver((cambios) => {
      for (const c of cambios) vistos += c.addedNodes.length;
    }).observe(document.querySelector('.libro-paginas') as Element, { childList: true });
    document.querySelector<HTMLButtonElement>('[aria-label="Página siguiente"]')?.click();
    await new Promise((seguir) => setTimeout(seguir, 300));
    return vistos;
  });
  expect(giros).toBe(0);
  await expect(cifra(page, 6)).not.toBeInViewport();
});

test('con poco alto el texto corre seguido', async ({ page, isMobile }) => {
  test.skip(isMobile, 'El tamaño lo pone la prueba.');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/catecismo/6-10');
  await expect(cifra(page, 6)).toBeVisible();
  await expect(pagina(page, 'siguiente')).toBeHidden();
  await cifra(page, 10).scrollIntoViewIfNeeded();
  await expect(cifra(page, 10)).toBeInViewport();
});

test('lo que se busca también se hojea', async ({ page }) => {
  await page.goto('/catecismo/3');
  await page.getByRole('combobox').fill('molinos');
  await page.getByRole('combobox').press('Enter');
  await expect(page).toHaveURL('/estudio');
  await expect(page.locator('.numeral')).toHaveCount(6);
  await expect(page.getByRole('heading', { level: 2, name: 'molinos' })).toBeInViewport();
  await pagina(page, 'siguiente').click();
  await expect(enVuelo(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 2, name: 'molinos' })).not.toBeInViewport();
  await accesible(page);
});
