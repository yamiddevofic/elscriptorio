import { expect, type Page } from '@playwright/test';
import { NOMBRE_AGENTE } from '../../src/dominio/agente.ts';
import { accesible, enviar, test } from './comun.ts';

// Comparten el cuaderno de un mismo servidor: van en orden.
test.describe.configure({ mode: 'serial' });

/** Selecciona con el ratón desde el comienzo de un numeral. */
async function seleccionar(page: Page, numero: number, ancho: number) {
  const parrafo = page.locator(`p[data-numero="${numero}"]`).first();
  await parrafo.scrollIntoViewIfNeeded();
  const caja = await parrafo.boundingBox();
  if (!caja) throw new Error('El numeral no está a la vista.');
  await page.mouse.move(caja.x + 1, caja.y + 14);
  await page.mouse.down();
  await page.mouse.move(caja.x + ancho, caja.y + 14, { steps: 5 });
  await page.mouse.up();
}
const herramientas = (page: Page) => page.getByRole('toolbar', { name: 'Acciones' });

test('se subraya, se comenta y sigue ahí al volver', async ({ page }) => {
  await page.goto('/catecismo/3');
  await seleccionar(page, 3, 120);
  await herramientas(page).getByRole('button', { name: 'Subrayar' }).click();
  const subrayado = page.locator('.subrayado');
  await expect(subrayado).toHaveCount(1);
  await expect(herramientas(page)).toHaveCount(0);

  await subrayado.click();
  await expect(herramientas(page).getByRole('button', { name: 'Comentar' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.getByLabel('Tu comentario').fill('Una canción para el coro');
  await accesible(page);
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('.comentarios')).toContainText('Una canción para el coro');

  await page.reload();
  await expect(subrayado).toHaveAttribute('data-comentado', 'true');
  await accesible(page);
});

test('una cita se comparte con su referencia y su enlace oficial', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/catecismo/3');
  await page.getByRole('button', { name: 'Compartir el numeral 3' }).click();
  await page.getByRole('button', { name: 'Copiar texto' }).click();
  await expect(page.getByText('Texto copiado.')).toBeVisible();
  const copiado = await page.evaluate(() => navigator.clipboard.readText());
  expect(copiado).toContain('En el jardín se escucha una canción.');
  expect(copiado).toContain('— Catecismo de la Iglesia Católica, 3');
  const whatsapp = await page.getByRole('link', { name: 'WhatsApp' }).getAttribute('href');
  expect(decodeURIComponent(whatsapp ?? '')).toContain('https://www.vatican.va/');

  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar imagen' }).click();
  expect((await descarga).suggestedFilename()).toBe('catecismo-3.png');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

const chat = (page: Page) => page.getByRole('dialog', { name: NOMBRE_AGENTE });

test('preguntar sobre un pasaje abre el chat allí mismo, con el fragmento', async ({ page }) => {
  await page.goto('/catecismo/3');
  await page.getByRole('button', { name: 'Preguntar sobre el numeral 3' }).click();
  await expect(page).toHaveURL('/catecismo/3');
  await expect(chat(page).locator('.adjunto')).toContainText('Catecismo, numeral 3');
  await expect(chat(page).getByRole('textbox')).toBeFocused();
  await accesible(page);
  await chat(page).getByRole('button', { name: 'Quitar el fragmento' }).click();
  await expect(chat(page).locator('.adjunto')).toHaveCount(0);
  await expect(chat(page).getByRole('button', { name: 'Enviar' })).toBeDisabled();

  await chat(page).getByRole('button', { name: 'Cerrar chat' }).click();
  await seleccionar(page, 3, 120);
  await herramientas(page).getByRole('button', { name: 'Preguntar sobre el pasaje' }).click();
  await expect(chat(page).locator('.adjunto blockquote')).toHaveText(/^En el jardín/);
  // Enviar sin escribir nada pide que lo explique.
  await chat(page).getByRole('button', { name: 'Enviar' }).click();
  await expect(chat(page).locator('.scrib-usuario')).toContainText('Explícame este fragmento');
  await expect(chat(page).locator('.redaccion')).toContainText('Redacta el equipo');
  await expect(chat(page).locator('.scrib-adjunto')).toHaveCount(0);
});

test('también se pregunta sobre una nota, entera o solo una parte', async ({ page }) => {
  await page.goto('/cuaderno');
  const ficha = page.locator('.fichas li').filter({ hasText: 'Una canción para el coro' });
  await ficha.getByRole('button', { name: `Preguntar a ${NOMBRE_AGENTE}` }).click();
  await expect(chat(page).locator('.adjunto')).toContainText('Una canción para el coro');
  await expect(chat(page).locator('.adjunto figcaption')).toContainText('numeral 3');
  await chat(page).getByRole('button', { name: 'Cerrar chat' }).click();

  await ficha.locator('.ficha-texto').evaluate((p) => {
    const texto = p.firstChild as Text;
    window.getSelection()?.setBaseAndExtent(texto, 4, texto, 11);
  });
  await page.getByRole('toolbar').getByRole('button').click();
  await expect(chat(page).locator('.adjunto blockquote')).toHaveText('canción');
});

test('la IA tiene en cuenta el cuaderno y la respuesta queda en el historial', async ({ page }) => {
  await page.goto('/');
  await enviar(page, '¿Qué canción hay para el coro?');
  await expect(page.getByText('Redactado por IA')).toBeVisible();
  await page.getByText('Tuvo en cuenta algo que guardaste').click();
  await expect(page.locator('.contexto')).toContainText('Una canción para el coro');

  await page.goto('/cuaderno/historial');
  await page.getByText('¿Qué canción hay para el coro?').click();
  await expect(
    page
      .locator('.entrada-historial details')
      .filter({ hasText: '¿Qué canción hay para el coro?' }),
  ).toContainText('Redacta el equipo');
  await accesible(page);
});

test('el historial no repite, se filtra y se borra', async ({ page }) => {
  await page.goto('/');
  await enviar(page, 'molinos');
  await expect(page.locator('.numeral').first()).toBeVisible();
  await enviar(page, 'Molinos');
  // Que termine y quede guardada antes de irse.
  await expect(page.locator('.turno').nth(1).locator('.numeral').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.goto('/cuaderno/historial');
  const entradas = page.locator('.dia li');
  await expect(entradas.filter({ hasText: /molinos/i })).toHaveCount(1);
  await expect(entradas.filter({ hasText: /molinos/i })).toContainText('2 veces');

  await page.locator('.filtros fieldset').getByText('Preguntas', { exact: true }).click();
  // Las dos de las pruebas anteriores; la del fragmento dice de dónde salió.
  await expect(entradas).toHaveCount(2);
  await expect(entradas.filter({ hasText: '(Catecismo, numeral 3)' })).toHaveCount(1);
  await page.getByText('Todo', { exact: true }).click();
  await page.getByRole('searchbox', { name: 'Buscar en el historial' }).fill('MOLINO');
  await expect(entradas).toHaveCount(1);
  await page.getByRole('button', { name: 'Borrar «Molinos» del historial' }).click();
  await page.getByRole('button', { name: 'Sí, borrar' }).click();
  await expect(page.getByText('Nada coincide con ese filtro.')).toBeVisible();

  await page.goto('/configuracion/cuaderno');
  const guardado = page.waitForResponse(
    (r) => !!r.request().postData()?.includes('mutation AjustarCuaderno'),
  );
  await page.getByRole('checkbox', { name: 'Guardar el historial' }).uncheck();
  await guardado;
  await page.goto('/');
  await enviar(page, 'jardín');
  await expect(page.locator('.numeral').first()).toBeVisible();
  await page.goto('/cuaderno/historial');
  // Sigue lo anterior, sin la búsqueda nueva.
  await expect(entradas.first()).toBeVisible();
  await expect(entradas.filter({ hasText: /^jardín/ })).toHaveCount(0);
});

test('un ensayo se escribe con citas, se guarda solo y se ve terminado', async ({ page }) => {
  await page.goto('/cuaderno/ensayos');
  await page.getByRole('button', { name: 'Resumen' }).click();
  await expect(page).toHaveURL(/ensayos\/\d+$/);
  await page.getByLabel('Título del ensayo').fill('La música del jardín');
  const texto = page.getByLabel('Texto del ensayo');
  await texto.fill('# Idea\n\nLa canción del jardín alegra.');
  await page.getByRole('button', { name: 'Buscar lo relacionado' }).click();
  await page.getByRole('button', { name: 'Insertar cita del 3' }).click();
  await expect(texto).toHaveValue(/alegra\.\n\n> En el jardín .*\n> \(CEC 3\)/s);
  await page.getByLabel('Pregunta para la IA').fill('¿Qué alegra en el jardín?');
  await page.getByRole('button', { name: 'Preguntar', exact: true }).click();
  await page.getByRole('button', { name: 'Insertar en el ensayo' }).click();
  await expect(texto).toHaveValue(/Redacta el equipo/);
  await expect(page.getByText('Guardado', { exact: true })).toBeVisible();
  await accesible(page);

  await page.reload();
  await expect(texto).toHaveValue(/CEC 3/);
  await page.getByRole('button', { name: 'Ver cómo queda' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('La música del jardín');
  await expect(page.locator('.escrito-final blockquote')).toContainText('canción');
  await expect(page.locator('.escrito-final footer')).toContainText('Católica, 3.');
  await accesible(page);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.cabecera')).toBeHidden();
  await expect(page.locator('.apoyos')).toBeHidden();
  await expect(page.locator('.escrito-final')).toBeVisible();
  await page.emulateMedia({ media: 'screen' });

  await page.getByRole('link', { name: 'Ensayos' }).click();
  await expect(page.locator('.fichas')).toContainText('La música del jardín');
});

test('un apunte se quita', async ({ page }) => {
  await page.goto('/cuaderno');
  await page.getByLabel('Nota nueva').fill('Comprar partituras');
  await page.getByRole('button', { name: 'Guardar nota' }).click();
  const fichas = page.locator('.fichas > li');
  await expect(fichas).toHaveCount(2);
  await page.getByRole('searchbox').fill('coro');
  await expect(fichas).toHaveCount(1);
  await fichas.getByRole('button', { name: 'Borrar' }).click();
  await fichas.getByRole('button', { name: 'Sí, borrar' }).click();
  await expect(fichas).toHaveCount(0);
  await page.goto('/catecismo/3');
  await expect(page.locator('.numeral')).toBeVisible();
  await expect(page.locator('.subrayado')).toHaveCount(0);
});
