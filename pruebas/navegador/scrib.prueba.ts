import { expect, type Page } from '@playwright/test';
import { NOMBRE_AGENTE } from '../../src/dominio/agente.ts';
import { accesible, barra, enviar, test } from './comun.ts';

test(`${NOMBRE_AGENTE} está disponible al navegar y conserva el chat`, async ({ page }) => {
  await page.goto('/catecismo');
  await page.getByRole('button', { name: `Chatea con ${NOMBRE_AGENTE}` }).click();
  const panel = page.getByRole('dialog', { name: NOMBRE_AGENTE });
  const pregunta = panel.getByRole('textbox', { name: `Pregunta a ${NOMBRE_AGENTE}` });
  await expect(pregunta).toBeFocused();
  const lanzador = page.getByRole('button', { name: `Chatea con ${NOMBRE_AGENTE}` });
  await expect(lanzador).toBeVisible();
  await expect(lanzador).toHaveAttribute('aria-expanded', 'true');
  await lanzador.click();
  await expect(panel).toHaveCount(0);
  await lanzador.click();
  await panel.getByRole('button', { name: 'Privacidad y contexto' }).click();
  await expect(panel.getByText('La pregunta se envía a Anthropic')).toBeVisible();
  await pregunta.fill('¿Qué hay en el jardín?');
  await panel.getByRole('button', { name: 'Enviar' }).click();
  await expect(panel.getByText('En el jardín se canta.')).toBeVisible();
  await accesible(page);
  await panel.getByRole('link', { name: 'Leer el numeral 3' }).click();
  await expect(page).toHaveURL('/catecismo/3');
  await expect(panel).toHaveCount(0);
  await page.getByRole('button', { name: `Chatea con ${NOMBRE_AGENTE}` }).click();
  await expect(panel.getByText('¿Qué hay en el jardín?')).toBeVisible();
  await panel.getByRole('button', { name: 'Nuevo chat' }).click();
  await expect(panel.getByText(`Hola, soy ${NOMBRE_AGENTE}.`, { exact: false })).toBeVisible();
  await pregunta.press('Escape');
  await expect(page.getByRole('button', { name: `Chatea con ${NOMBRE_AGENTE}` })).toBeFocused();
});

test(`la barra distingue preguntas de búsquedas y muestra el estado de ${NOMBRE_AGENTE}`, async ({
  page,
}) => {
  await page.goto('/');
  await barra(page).fill('¿Qué pregunta lenta?');
  await expect(page.getByRole('button', { name: `Preguntar a ${NOMBRE_AGENTE}` })).toBeVisible();
  await page.getByRole('button', { name: `Preguntar a ${NOMBRE_AGENTE}` }).click();
  // En cuanto llega el texto pasa de pensar a responder: vale cualquiera de los dos.
  await expect(
    page.getByText(new RegExp(`^${NOMBRE_AGENTE} está (pensando|respondiendo)…`)),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Detener', exact: true }).click();
  await barra(page).fill('jardín');
  await expect(page.getByRole('button', { name: 'Buscar' })).toBeVisible();
});

/** Selecciona un párrafo de la respuesta, como al tocarlo tres veces o mantener el dedo. */
const seleccionar = (page: Page, contenedor: string, parrafo: number) =>
  page
    .locator(`${contenedor} .redaccion p`)
    .nth(parrafo)
    .evaluate((p) => {
      window.getSelection()?.selectAllChildren(p);
    });

test(`una respuesta de ${NOMBRE_AGENTE} se comparte entera o por fragmentos`, async ({ page }) => {
  await page.goto('/catecismo');
  await page.getByRole('button', { name: `Chatea con ${NOMBRE_AGENTE}` }).click();
  const panel = page.getByRole('dialog', { name: NOMBRE_AGENTE });
  const compartir = page.getByRole('dialog', { name: 'Compartir' });
  await panel.getByRole('textbox').fill('¿Qué hay en el jardín?');
  await panel.getByRole('button', { name: 'Enviar' }).click();

  await panel.getByRole('button', { name: 'Compartir la respuesta' }).click();
  await expect(compartir.locator('blockquote')).toContainText('Y también hay una fuente. (CEC 1)');
  await expect(compartir.locator('figcaption')).toContainText('redactada por IA');
  await accesible(page);
  await page.keyboard.press('Escape');
  await expect(compartir).toHaveCount(0);
  await expect(panel).toBeVisible();

  await seleccionar(page, '.scrib', 0);
  await page.getByRole('button', { name: 'Compartir fragmento' }).click();
  await expect(compartir.locator('blockquote')).toHaveText('«En el jardín se canta. (CEC 3)»');
  await expect(compartir.locator('figcaption')).toContainText('Fragmento de una respuesta');
  await page.keyboard.press('Escape');
  await expect(panel).toBeVisible();
  await expect(page.getByRole('toolbar')).toHaveCount(0);
});

test('en el estudio también se comparte un fragmento', async ({ page }) => {
  await page.goto('/');
  await enviar(page, '¿Qué hay en el jardín?');
  await expect(page.getByRole('button', { name: 'Compartir la respuesta' })).toBeVisible();
  await seleccionar(page, '.respuesta', 1);
  await page.getByRole('button', { name: 'Compartir fragmento' }).click();
  await expect(page.getByRole('dialog').locator('blockquote')).toHaveText(
    '«Y también hay una fuente. (CEC 1)»',
  );
});

test('con el teléfono en horizontal, la respuesta se lee y el botón de enviar se ve', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Es propio del teléfono.');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/catecismo');
  await page.getByRole('button', { name: `Chatea con ${NOMBRE_AGENTE}` }).click();
  await page.getByRole('textbox').fill('¿Qué hay en el jardín?');
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.getByRole('button', { name: 'Compartir la respuesta' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enviar' })).toBeInViewport({ ratio: 1 });
  const alto = await page.locator('.scrib-mensajes').evaluate((e) => e.clientHeight);
  expect(alto).toBeGreaterThan(150);
});

const cara = (page: Page) => page.locator('.scrib-lanzador .monje');

test('al leer está despierto y a veces saca la lupa; solo se duerme en la portada y la biblioteca', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/catecismo');
  await expect(cara(page)).toHaveAttribute('data-gesto', 'normal');
  await page.clock.runFor(21_000);
  await expect(cara(page)).toHaveAttribute('data-gesto', 'leyendo');
  await page.clock.runFor(8000);
  await expect(cara(page)).toHaveAttribute('data-gesto', 'normal');
  await page.clock.runFor(600_000);
  await expect(cara(page)).toHaveAttribute('data-gesto', /normal|leyendo/);

  for (const ruta of ['/', '/biblioteca']) {
    await page.goto(ruta);
    await page.clock.runFor(120_000);
    await expect(cara(page)).toHaveAttribute('data-gesto', 'normal');
    await page.clock.runFor(70_000);
    await expect(cara(page)).toHaveAttribute('data-gesto', 'durmiendo');
    await page.keyboard.press('Shift');
    await expect(cara(page)).toHaveAttribute('data-gesto', 'normal');
  }
});

test('con el chat cerrado, avisa de que ya hay respuesta', async ({ page }) => {
  // La respuesta debe llegar con el chat ya cerrado.
  await page.route('**/graphql', async (ruta) => {
    if (ruta.request().postData()?.includes('subscription'))
      await new Promise((listo) => setTimeout(listo, 1500));
    await ruta.continue();
  });
  await page.goto('/catecismo');
  const lanzador = page.getByRole('button', { name: `Chatea con ${NOMBRE_AGENTE}` });
  await lanzador.click();
  await page.getByRole('dialog').getByRole('textbox').fill('¿Qué hay en el jardín?');
  await page.getByRole('button', { name: 'Enviar' }).click();
  await lanzador.click();
  await expect(page.locator('.scrib-globo-aviso')).toHaveText('Ya tienes tu respuesta');
  await lanzador.click();
  await lanzador.click();
  await expect(page.locator('.scrib-globo-aviso')).toHaveCount(0);
});
