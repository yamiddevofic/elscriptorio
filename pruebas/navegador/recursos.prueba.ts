import { expect } from '@playwright/test';
import { NOMBRE_AGENTE } from '../../src/dominio/agente.ts';
import { accesible, enviar, test } from './comun.ts';

test('un recurso propio se guarda, se edita, acompaña al estudio y se borra', async ({ page }) => {
  await page.goto('/biblioteca');
  await page.getByRole('link', { name: 'Añadir un recurso' }).click();
  await expect(page).toHaveURL('/biblioteca/recursos');
  await expect(page.getByText('Todavía no has guardado ninguno')).toBeVisible();

  await page.getByText('Añadir un recurso').click();
  await page.getByLabel('Título').fill('El molino viejo');
  await page.getByLabel('Autor').fill('Ana Ruiz');
  await page.getByLabel('Enlace').fill('javascript:alert(1)');
  await page.getByLabel('Fragmento o resumen').fill('La rueda del molino gira con el agua.');
  await page.getByRole('button', { name: 'Guardar recurso' }).click();
  await expect(page.getByRole('alert')).toHaveText('El enlace no es una dirección web.');
  await page.getByLabel('Enlace').fill('www.molino.test');
  await accesible(page);
  await page.getByRole('button', { name: 'Guardar recurso' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Recurso guardado.' })).toBeVisible();

  const ficha = page.locator('details.recurso').filter({ hasText: 'El molino viejo' });
  await ficha.locator('summary').click();
  await expect(ficha.getByRole('link', { name: /www\.molino\.test/ })).toHaveAttribute(
    'href',
    'https://www.molino.test/',
  );
  await ficha.getByRole('button', { name: /Editar recurso/ }).click();
  await ficha.getByLabel('Tipo').selectOption('articulo');
  await ficha.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(ficha.locator('summary')).toContainText('Artículo · Ana Ruiz');
  await accesible(page);

  // Desde la Biblioteca se llega a su ficha, ya abierta.
  await page.goto('/biblioteca');
  await page.locator('.tus-recursos').getByRole('link', { name: 'El molino viejo' }).click();
  await expect(ficha).toHaveAttribute('open', '');

  // Aparece junto a la pregunta con la que se relaciona.
  await page.goto('/');
  await enviar(page, '¿Cómo gira la rueda del molino viejo?');
  await page.getByText(/Tuvo en cuenta/).click();
  await expect(page.locator('.contexto').getByRole('link', { name: /El molino viejo/ })).toHaveText(
    /\[N\d\] Recurso/,
  );

  await page.goto('/biblioteca/recursos');
  await ficha.locator('summary').click();
  await ficha.getByRole('button', { name: /Borrar recurso/ }).click();
  await ficha.getByRole('button', { name: 'Sí, borrar' }).click();
  await expect(ficha).toHaveCount(0);
});

test('desde una investigación se añade un recurso sin perder lo escrito', async ({ page }) => {
  await page.goto('/cuaderno/preguntas');
  await page.getByLabel('Nueva pregunta').fill('¿Quién cuida la fuente?');
  await page.getByRole('button', { name: 'Guardar pregunta' }).click();
  const ficha = page
    .locator('details.investigacion')
    .filter({ hasText: '¿Quién cuida la fuente?' });
  await ficha.getByLabel('Mi respuesta').fill('Todavía sin guardar');
  await ficha.getByText('Añadir un recurso').click();
  await ficha.getByLabel('Título').fill('Las fuentes del pueblo');
  await ficha.getByRole('button', { name: 'Guardar recurso' }).click();
  await expect(ficha.getByRole('link', { name: 'Las fuentes del pueblo' })).toBeVisible();
  await expect(ficha.getByLabel('Mi respuesta')).toHaveValue('Todavía sin guardar');
  await accesible(page);

  await page.goto('/biblioteca');
  const enBiblioteca = page
    .locator('.tus-investigaciones details')
    .filter({ hasText: 'la fuente' });
  await enBiblioteca.locator('summary').click();
  await enBiblioteca.getByRole('link', { name: 'Las fuentes del pueblo' }).click();
  await expect(page.getByText('Para investigar: ¿Quién cuida la fuente?')).toBeVisible();
  await expect(page.getByText(`para que ${NOMBRE_AGENTE} lo tenga en cuenta`)).toBeVisible();

  // Al borrar la investigación, el recurso se queda.
  await page.goto('/cuaderno/preguntas');
  await ficha.locator('summary').first().click();
  await ficha.getByRole('button', { name: /Borrar pregunta/ }).click();
  await ficha.getByRole('button', { name: 'Sí, borrar' }).click();
  await expect(ficha).toHaveCount(0);
  await page.goto('/biblioteca/recursos');
  const recurso = page.locator('details.recurso').filter({ hasText: 'Las fuentes del pueblo' });
  await recurso.locator('summary').click();
  await expect(recurso.getByText('Para investigar')).toHaveCount(0);
  await recurso.getByRole('button', { name: /Borrar recurso/ }).click();
  await recurso.getByRole('button', { name: 'Sí, borrar' }).click();
  await expect(recurso).toHaveCount(0);
});
