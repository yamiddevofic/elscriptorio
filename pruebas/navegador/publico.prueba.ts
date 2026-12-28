import { expect } from '@playwright/test';
import { NOMBRE_AGENTE } from '../../src/dominio/agente.ts';
import { accesible, enviar, irPorElMenu, test } from './comun.ts';

const PREGUNTA = '¿Qué es el bautismo?';
/** Tal como está en el libro de 1787. */
const ORIGINAL = 'Es un labatorio exterior del cuerpo humano hecho con agua natural';

test(`${NOMBRE_AGENTE} conversa en público con el catecismo antiguo y enseña su texto`, async ({
  page,
}) => {
  await page.goto('/biblioteca');
  await page.getByRole('button', { name: `Chatea con ${NOMBRE_AGENTE}` }).click();
  const panel = page.getByRole('dialog', { name: NOMBRE_AGENTE });
  await expect(
    panel.getByText('respondo con el catecismo de Gaspar Astete, de 1787'),
  ).toBeVisible();
  // Aquí la pregunta puede salir del equipo: se dice antes de escribirla.
  await expect(panel.getByText('No escribas datos personales')).toBeVisible();
  await panel.getByRole('textbox').fill(PREGUNTA);
  await panel.getByRole('button', { name: 'Enviar' }).click();
  await expect(panel.getByText('Redacta el equipo: según Astete')).toBeVisible();
  await expect(panel.getByText('ya no están vigentes')).toBeVisible();
  await panel.getByText('1. Cuarta parte: los sacramentos').click();
  await expect(panel.getByText(ORIGINAL)).toBeVisible();
  await accesible(page);
});

test('el estudio público cita el pasaje entero y lleva a su lugar en el libro', async ({
  page,
}) => {
  await page.goto('/');
  await enviar(page, PREGUNTA);
  await page.getByRole('button', { name: 'Ver el pasaje 1' }).click();
  const glosa = page.getByRole('complementary', { name: 'Pasajes citados' });
  await expect(glosa.getByText(ORIGINAL)).toBeVisible();
  await expect(glosa.getByText('Texto original de Gaspar Astete, 1787')).toBeVisible();
  await expect(glosa.getByRole('link', { name: /vatican/ })).toHaveCount(0);
  await expect(page.getByText('Se apoya en un catecismo antiguo')).toBeVisible();
  await accesible(page);
  await glosa.getByRole('link', { name: 'Leer en su contexto' }).click();
  await expect(page).toHaveURL(/\/biblioteca\/antiguos\/astete\/sacramentos#p-\d+$/);
  await expect(page.getByText(ORIGINAL)).toBeInViewport();
});

test('buscar en público encuentra el texto antiguo', async ({ page }) => {
  await page.goto('/');
  await enviar(page, 'bautismo');
  await expect(page.locator('.resultado-antiguo').first()).toContainText(ORIGINAL);
  await expect(page.getByRole('link', { name: /en vatican\.va/ })).toHaveCount(0);
  await accesible(page);
});

test('el Catecismo del menú es el que se puede leer entero aquí', async ({ page }) => {
  await page.goto('/');
  await irPorElMenu(page, 'Catecismo');
  await expect(page).toHaveURL('/biblioteca/antiguos/astete');
});

test('el Catecismo actual sigue a mano: cada numeral ofrece dónde leerlo', async ({ page }) => {
  await page.goto('/catecismo/3');
  await expect(page.getByRole('link', { name: /vatican\.va/ }).first()).toBeVisible();
  await expect(page.getByText('En el jardín se escucha una canción')).toHaveCount(0);
  await accesible(page);
});

test('un tramo sin texto se lee como un índice: un renglón por tema, no por numeral', async ({
  page,
}) => {
  await page.goto('/catecismo/1-5');
  const renglones = page.locator('.indice-oficial').getByRole('link');
  expect(await renglones.count()).toBeLessThan(5);
  await expect(renglones.first()).toHaveAttribute('href', /^https:\/\/www\.vatican\.va\//);
  await expect(page.locator('.numeral')).toHaveCount(0);
  await accesible(page);
});

test('el cuaderno no existe en público', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Tu cuaderno' })).toHaveCount(0);
});

test('cada visitante conecta su propia IA, solo en su navegador', async ({ page, browser }) => {
  await page.goto('/configuracion');
  const apartados = page.getByRole('navigation', { name: 'Apartados de configuración' });
  await expect(apartados.getByRole('link')).toHaveText([
    'Conexión con IA',
    'Apariencia',
    'Acerca de',
  ]);
  await expect(page.getByRole('radio', { name: 'La del sitio' })).toBeChecked();
  await page.getByRole('radio', { name: 'Tu propia IA' }).check();
  // La dirección libre es solo para la instancia de cada quien.
  await expect(page.getByLabel('Proveedor').getByRole('option')).toHaveCount(14);
  await page.getByLabel('Clave', { exact: true }).fill('clave-de-visita-123');
  await page.getByRole('button', { name: 'Guardar' }).first().click();
  await expect(page.getByText('Hay una clave guardada en este navegador')).toBeVisible();
  await page.getByRole('button', { name: 'Probar conexión' }).click();
  await expect(page.getByText('Conectado: 2 modelos disponibles.')).toBeVisible();
  await page.getByLabel('Modelo', { exact: true }).fill('claude-sonnet-5-6');
  await page.getByRole('button', { name: 'Guardar' }).last().click();
  await expect(page.getByText('En uso: claude-sonnet-5-6.')).toBeVisible();
  await accesible(page);

  await page.goto('/');
  await enviar(page, PREGUNTA);
  await expect(page.locator('.respuesta')).toContainText('Redacta mi propia IA.');
  await expect(page.getByRole('button', { name: 'Ver el pasaje 1' })).toBeVisible();

  // Otra persona no ve nada de esto.
  const otra = await (await browser.newContext()).newPage();
  await otra.goto(new URL('/configuracion', page.url()).href);
  await expect(otra.getByRole('radio', { name: 'La del sitio' })).toBeChecked();
  await otra.close();
});

test('la clave se olvida al cerrar la pestaña, salvo que se pida recordarla', async ({ page }) => {
  await page.goto('/configuracion');
  await page.getByRole('radio', { name: 'Tu propia IA' }).check();
  await page.getByLabel('Clave', { exact: true }).fill('clave-de-visita-123');
  await page.getByRole('button', { name: 'Guardar' }).first().click();
  const permanente = () => page.evaluate(() => localStorage.getItem('ia-propia'));
  expect(await permanente()).toBeNull();
  await page.getByRole('checkbox', { name: 'Recordarla en este navegador' }).check();
  expect(await permanente()).toContain('clave-de-visita-123');
  await page.getByRole('button', { name: 'Borrarla' }).click();
  expect(await permanente()).not.toContain('clave-de-visita-123');
});
