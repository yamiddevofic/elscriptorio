import { expect } from '@playwright/test';
import { NOMBRE_AGENTE } from '../../src/dominio/agente.ts';
import { accesible, test } from './comun.ts';

test('las preguntas frecuentes se abren de una en una y con el teclado', async ({ page }) => {
  await page.goto('/preguntas-frecuentes');
  const seccion = page.getByRole('main');
  const primera = seccion.getByText(`¿Quién es ${NOMBRE_AGENTE}?`);
  await primera.focus();
  await page.keyboard.press('Enter');
  await expect(seccion.getByText('en honor a san Antonio de Padua')).toBeVisible();
  await seccion.getByText('¿Puedo confiar en sus respuestas?').click();
  await expect(seccion.getByText('No es una autoridad de la Iglesia')).toBeVisible();
  await expect(seccion.getByText('en honor a san Antonio de Padua')).toBeHidden();
  await accesible(page);
});

test('el formulario de PQRS deja el mensaje escrito en WhatsApp', async ({ page, context }) => {
  // No se sale a internet: basta con ver a dónde iría.
  await context.route('https://wa.me/**', (ruta) => ruta.fulfill({ body: 'WhatsApp' }));
  await page.goto('/contacto');
  const seccion = page.getByRole('main');
  await expect(seccion.getByRole('link', { name: 'yamiddev@gmail.com' })).toHaveAttribute(
    'href',
    'mailto:yamiddev@gmail.com',
  );
  await expect(seccion.getByRole('link', { name: '+57 312 467 3850' })).toHaveAttribute(
    'href',
    'https://wa.me/573124673850',
  );
  await seccion.getByRole('radio', { name: 'Reclamo' }).check();
  const enviar = seccion.getByRole('button', { name: 'Enviar por WhatsApp' });

  // Sin mensaje no se envía nada: el foco va al campo que falta.
  await enviar.click();
  await expect(seccion.getByRole('textbox', { name: 'Tu mensaje' })).toBeFocused();
  await seccion.getByRole('textbox', { name: 'Tu mensaje' }).fill('No abre el numeral 5.');
  await accesible(page);
  const [ventana] = await Promise.all([context.waitForEvent('page'), enviar.click()]);
  await ventana.waitForURL(/wa\.me/);
  expect(new URL(ventana.url()).searchParams.get('text')).toBe(
    'Reclamo sobre El Scriptorio\n\nNo abre el numeral 5.',
  );
  await expect(seccion.getByRole('status')).toContainText('Se abrió WhatsApp');
});
