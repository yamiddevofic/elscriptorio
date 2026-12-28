import { expect } from '@playwright/test';
import { CLAVE_BUENA } from '../servicio.ts';
import { accesible, barra, enviar, test } from './comun.ts';

// Comparten los ajustes de un mismo servidor: van en orden.
test.describe.configure({ mode: 'serial' });

test('de entrada responde el modelo de este equipo, detectado solo', async ({ page }) => {
  await page.goto('/configuracion');
  await expect(page.getByRole('radio', { name: 'Local' })).toBeChecked();
  await expect(page.getByText('ligero:3b')).toBeVisible();

  await page.goto('/');
  await barra(page).fill('¿Qué hay?');
  await expect(page.getByText('La pregunta no sale de este equipo')).toBeVisible();
  await enviar(page, '¿Qué hay en el jardín?');
  await expect(page.locator('.respuesta')).toContainText('Redacta el equipo');
  await expect(page.locator('.llamada')).toHaveText(['3']);
});

test('se elige otro modelo local y se prueba', async ({ page }) => {
  await page.goto('/configuracion');
  await expect(page.getByText('Detectado: versión 9.9.9')).toBeVisible();
  await page.getByRole('radio', { name: 'grande:9b' }).check();
  await page.getByRole('button', { name: 'Probar conexión' }).click();
  await expect(page.getByText('El modelo respondió.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('radio', { name: 'grande:9b' })).toBeChecked();
});

test('se conecta un proveedor de nube y pasa a responder', async ({ page }) => {
  await page.goto('/configuracion');
  await page.getByRole('radio', { name: 'Nube' }).check();
  // Solo se ven las opciones de lo elegido.
  await expect(page.getByRole('heading', { name: 'Ollama' })).toHaveCount(0);
  await expect(page.getByLabel('Proveedor', { exact: true }).getByRole('option')).toHaveCount(15);
  await page.getByLabel('Proveedor', { exact: true }).selectOption('otro');
  const guardar = (campo: string) =>
    page
      .locator('form')
      .filter({ has: page.getByLabel(campo, { exact: true }) })
      .getByRole('button', { name: 'Guardar' });
  await page.getByLabel('Dirección de la API').fill('http://127.0.0.1:4397/v1');
  await guardar('Dirección de la API').click();

  const clave = page.getByLabel('Clave', { exact: true });
  await clave.fill('una-clave-mala');
  await guardar('Clave').click();
  await expect(page.getByText('Hay una clave guardada')).toBeVisible();
  await expect(clave).toHaveValue('');
  await page.getByRole('button', { name: 'Probar conexión' }).click();
  await expect(page.getByText('el proveedor no la acepta')).toBeVisible();

  await clave.fill(CLAVE_BUENA);
  await guardar('Clave').click();
  await expect(clave).toHaveValue('');
  await page.getByRole('button', { name: 'Probar conexión' }).click();
  await expect(page.getByText('Conectado: 2 modelos disponibles.')).toBeVisible();
  await page.getByLabel('Modelo', { exact: true }).fill('redactor-1');
  await guardar('Modelo').click();
  await expect(page.getByText('En uso: redactor-1.')).toBeVisible();
  expect(await page.content()).not.toContain(CLAVE_BUENA);

  await accesible(page);
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Nube' })).toBeChecked();
  await page.goto('/');
  await barra(page).fill('¿Qué hay?');
  await expect(page.getByText('La pregunta se envía a Otro compatible')).toBeVisible();
  await enviar(page, '¿Qué hay en el jardín?');
  await expect(page.locator('.respuesta')).toContainText('Redacta la nube');
});

test('la búsqueda por significado se prepara y encuentra más', async ({ page }) => {
  await page.goto('/');
  await enviar(page, 'melodía');
  await expect(page.getByText(/Nada|No encontr|ningún|Sin resultados/i).first()).toBeVisible();

  await page.goto('/configuracion/busqueda');
  await page.getByRole('button', { name: 'Preparar' }).click();
  await expect(page.getByText('Listo:')).toBeVisible({ timeout: 15_000 });

  await page.goto('/');
  await enviar(page, 'melodía');
  await expect(page.locator('.numeral').first()).toContainText('canción');
});
