import { expect } from '@playwright/test';
import { NOMBRE_AGENTE } from '../../src/dominio/agente.ts';
import { accesible, barra, test } from './comun.ts';

test('una pregunta guardada desde la barra se investiga y responde por cuenta propia', async ({
  page,
}) => {
  const pregunta = '¿Cómo se relacionan los signos y el jardín?';
  await page.goto('/biblioteca');
  await barra(page).fill(pregunta);
  await page.getByRole('button', { name: 'Guardar como pregunta' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Pregunta guardada' })).toBeVisible();
  await page.getByRole('link', { name: 'Abrir mis preguntas' }).click();
  await expect(page).toHaveURL('/cuaderno/preguntas');
  const ficha = page.locator('details.investigacion').filter({ hasText: pregunta });
  await ficha.locator('> summary').click();
  await ficha.getByLabel('Mi respuesta').fill('He leído el texto y esta es mi conclusión.');
  await ficha.getByLabel('Fuentes y referencias').fill('Catecismo, numeral 3');
  await ficha.getByLabel('Estado').selectOption('respondida');
  await ficha.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(ficha.getByText('Cambios guardados.')).toBeVisible();
  await page.reload();
  await ficha.locator('> summary').click();
  await expect(ficha.getByLabel('Mi respuesta')).toHaveValue(
    'He leído el texto y esta es mi conclusión.',
  );
  await expect(ficha.getByLabel('Estado')).toHaveValue('respondida');
  await accesible(page);

  // La Biblioteca reúne la pregunta, sus fuentes y la conclusión.
  await page.goto('/biblioteca');
  const enBiblioteca = page.locator('.tus-investigaciones details').filter({ hasText: pregunta });
  await expect(enBiblioteca.locator('summary')).toContainText('Respondida');
  await enBiblioteca.locator('summary').click();
  await expect(enBiblioteca).toContainText('Catecismo, numeral 3');
  await expect(enBiblioteca).toContainText('esta es mi conclusión');
  await accesible(page);
  await page.getByRole('link', { name: 'Seguir investigando' }).click();
  await ficha.locator('> summary').click();
  await ficha.getByRole('button', { name: /Borrar pregunta/ }).click();
  await ficha.getByRole('button', { name: 'Sí, borrar' }).click();
  await expect(ficha).toHaveCount(0);
});

test(`se puede crear una pregunta y solicitar un borrador a ${NOMBRE_AGENTE}`, async ({ page }) => {
  await page.goto('/cuaderno/preguntas');
  await page.getByLabel('Nueva pregunta').fill('¿Qué canta el jardín?');
  await page.getByRole('button', { name: 'Guardar pregunta' }).click();
  const ficha = page.locator('details.investigacion').filter({ hasText: '¿Qué canta el jardín?' });
  await expect(ficha).toHaveAttribute('open', '');
  await ficha.getByRole('button', { name: `Investigar con ${NOMBRE_AGENTE}` }).click();
  await ficha.getByRole('button', { name: 'Añadir a mi borrador' }).click();
  await expect(ficha.getByLabel('Mi respuesta')).toHaveValue(/Redacta el equipo/);
  await ficha.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(ficha.getByText('Cambios guardados.')).toBeVisible();
  await ficha.getByRole('button', { name: /Borrar pregunta/ }).click();
  await ficha.getByRole('button', { name: 'Sí, borrar' }).click();
});
