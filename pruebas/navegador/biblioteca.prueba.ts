import { expect } from '@playwright/test';
import { accesible, test } from './comun.ts';

const conCalma = expect.configure({ timeout: 20_000 });

test('sin WebGL, la biblioteca son sus muebles y no deja un hueco', async ({ page }) => {
  await page.goto('/biblioteca');
  await expect(page.locator('.tomos').getByRole('link')).toHaveCount(2);
  await expect(page.locator('.documentos').getByRole('link')).toHaveCount(10);
  await expect(page.locator('.estante')).toHaveCount(0);
  await accesible(page);
});

test('cada colección es una sección con sus documentos', async ({ page }) => {
  await page.goto('/biblioteca');
  const liturgia = page.getByRole('region', { name: 'Liturgia y sacramentos' });
  await expect(liturgia.locator('.documento')).toHaveCount(2);
  await expect(liturgia).toContainText('Concilio Vaticano II, 1963');
  await liturgia.getByRole('link', { name: /Sacrosanctum Concilium/ }).click();
  await expect(page).toHaveURL('/biblioteca/fuentes/sacrosanctum-concilium');
});

test.describe('el estante', () => {
  test.use({ conEscena: true });
  // Sin tarjeta gráfica lo dibuja el procesador, y tarda: aquí importa lo que hace, no su recorrido.
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/biblioteca');
    await conCalma(page.locator('.estante canvas')).toHaveAttribute('data-listo', '');
  });

  test('recorrer la lista saca cada libro y dice cuál es', async ({ page }) => {
    const rotulo = page.locator('.estante-rotulo');
    await expect(rotulo).toContainText('Elige un libro');
    await page.getByRole('link', { name: 'Dei Verbum' }).focus();
    await expect(rotulo).toContainText('Dei Verbum');
    await expect(rotulo).toContainText('Concilio Vaticano II');
    await expect(page.locator('.estante canvas')).not.toHaveAttribute('data-animado', '');
    await accesible(page);
  });

  test('un libro del estante se mira antes de abrirlo', async ({ page, isMobile }) => {
    const lienzo = page.locator('.estante canvas');
    const caja = await lienzo.boundingBox();
    if (!caja) throw new Error('No se ve el estante.');
    const position = { x: caja.width * 0.45, y: caja.height * 0.6 };
    if (isMobile) await lienzo.tap({ position });
    else await lienzo.hover({ position });
    const ruta = await page.locator('.estante-rotulo a').getAttribute('href');
    expect(ruta).toMatch(/^\/biblioteca\/fuentes\//);
    await expect(page).toHaveURL('/biblioteca');
    if (isMobile) await lienzo.tap({ position });
    else await lienzo.click({ position });
    await expect(page).toHaveURL(ruta ?? '');
  });
});
