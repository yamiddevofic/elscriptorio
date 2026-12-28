import { expect } from '@playwright/test';
import { NOMBRE_AGENTE } from '../../src/dominio/agente.ts';
import { accesible, barra, enviar, irPorElMenu, test } from './comun.ts';

test('la barra está lista al llegar y anuncia lo que hará', async ({ page, isMobile }) => {
  await page.goto('/');
  if (!isMobile) await expect(barra(page)).toBeFocused();
  await expect(barra(page)).toBeInViewport();

  await barra(page).fill('¿Qué es un jardín?');
  await expect(page.getByRole('button', { name: `Preguntar a ${NOMBRE_AGENTE}` })).toBeVisible();
  await expect(page.getByText('La pregunta se envía a Anthropic')).toBeVisible();
  await barra(page).fill('jardín');
  await expect(page.getByRole('button', { name: 'Buscar' })).toBeVisible();
  await barra(page).fill('3');
  await expect(page.getByRole('button', { name: 'Abrir numeral 3' })).toBeVisible();
});

test('una pregunta la responde la IA con citas que abren su numeral', async ({ page }) => {
  await page.goto('/');
  await enviar(page, '¿Qué hay en el jardín?');
  await expect(page).toHaveURL('/estudio');
  await expect(page.getByText('Redactado por IA')).toBeVisible();
  await expect(page.locator('.respuesta')).toContainText('En el jardín se canta.');
  // La cita 999 no se consultó: no llega a la página.
  await expect(page.locator('.llamada')).toHaveText(['3', '1']);

  await page.getByRole('button', { name: 'Ver el numeral 3' }).click();
  const glosa = page.locator('.glosas details').first();
  await expect(glosa).toHaveAttribute('open', '');
  await expect(glosa.locator('summary')).toBeFocused();
  await expect(glosa).toContainText('En el jardín se escucha una canción.');
  await accesible(page);

  await glosa.getByRole('link', { name: 'Leer en su contexto' }).click();
  await expect(page).toHaveURL('/catecismo/1-5');
  await expect(page.locator('.numeral')).toHaveCount(5);
});

test('unas palabras se buscan sin IA y se resaltan', async ({ page }) => {
  await page.goto('/');
  await enviar(page, 'molinos');
  await expect(page.locator('.numeral')).toHaveCount(6);
  await expect(page.locator('mark').first()).toHaveText('molino');
  // Está en la última página: al enfocarlo, el libro se abre por ella.
  await page.getByRole('button', { name: 'Ver 6 más' }).press('Enter');
  await expect(page.locator('.numeral')).toHaveCount(12);
  await page.getByRole('button', { name: 'Leer completo' }).first().press('Enter');
  await expect(page.getByRole('button', { name: 'Leer completo' })).toHaveCount(11);
  await accesible(page);
});

test('un turno nuevo queda a la vista', async ({ page }) => {
  await page.goto('/');
  await enviar(page, 'molinos');
  await expect(page.locator('.numeral').first()).toBeVisible();
  await enviar(page, 'canción');
  const titulo = page.getByRole('heading', { name: 'canción', exact: true });
  await expect(titulo).toBeInViewport();
  await expect
    .poll(async () => (await titulo.boundingBox())?.y ?? 999, { message: 'sube hasta arriba' })
    .toBeLessThan(170);
});

test('desde la portada o un tema se empieza un estudio limpio', async ({ page }) => {
  const titulos = page.locator('.estudio').getByRole('heading', { level: 2 });
  await page.goto('/');
  await enviar(page, 'molinos');
  await expect(titulos).toHaveText(['molinos']);
  await enviar(page, 'jardín');
  await expect(titulos).toHaveText(['molinos', 'jardín']);

  await page.getByRole('link', { name: 'El Scriptorio' }).click();
  // La dirección cambia antes que la página, que espera a la transición.
  await expect(page.getByRole('heading', { name: '¿Qué quieres' })).toBeVisible();
  await enviar(page, 'canción');
  await expect(titulos).toHaveText(['canción']);

  await page.getByRole('link', { name: 'El Scriptorio' }).click();
  await expect(page.getByRole('heading', { name: '¿Qué quieres' })).toBeVisible();
  await irPorElMenu(page, 'Catecismo');
  await expect(page).toHaveURL('/catecismo');
});

test('la barra permanece en la cabecera al recorrer resultados en escritorio', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'La barra móvil se valida en su propio diseño.');
  await page.goto('/');
  await enviar(page, 'molinos');
  await expect(page.locator('.numeral')).toHaveCount(6);

  const barraEstudio = page.locator('.cabecera .barra');
  // Los resultados se hojean; con dos búsquedas, la página ya es más larga que la pantalla.
  await enviar(page, 'canción');
  await expect(page.locator('.turno')).toHaveCount(2);
  await page.evaluate(() => window.scrollTo(0, 200));
  await expect
    .poll(async () => {
      const caja = await barraEstudio.boundingBox();
      return caja ? caja.y : Infinity;
    })
    .toBeLessThan(100);
});

test('una pregunta también se puede buscar sin IA', async ({ page }) => {
  await page.goto('/');
  await barra(page).fill('¿jardín?');
  await page.getByRole('button', { name: 'Ver resultados de búsqueda' }).click();
  await expect(page.locator('.numeral').first()).toBeVisible();
  await expect(page.locator('.respuesta')).toHaveCount(0);
});

test('si la IA no está disponible, muestra las fuentes', async ({ page }) => {
  await page.goto('/');
  await enviar(page, '¿Está saturada la canción?');
  await expect(page.getByText('La IA está recibiendo demasiadas peticiones')).toBeVisible({
    timeout: 12_000,
  });
  await expect(page.locator('.numeral').first()).toBeVisible();
});

test('una respuesta se puede detener', async ({ page }) => {
  await page.goto('/');
  await enviar(page, '¿Una respuesta lenta?');
  await expect(page.locator('.respuesta')).toContainText('Empiezo a escribir');
  await page.getByRole('button', { name: 'Detener' }).click();
  await expect(page.getByText('Respuesta detenida.')).toBeVisible();
  await page.getByRole('button', { name: 'Empezar un estudio nuevo' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { name: '¿Qué quieres comprender hoy?' })).toBeVisible();
});

test('se maneja con el teclado', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Sin teclado físico.');
  await page.goto('/');
  await barra(page).fill('jardín');
  await expect(page.getByRole('option').first()).toBeVisible();
  await barra(page).press('ArrowDown');
  await expect(page.getByRole('option').first()).toHaveAttribute('aria-selected', 'true');
  await barra(page).press('Escape');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect(page).toHaveURL('/');

  await page.goto('/acerca');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Ir al contenido' })).toBeFocused();
});

test('el Catecismo se abre por capítulos y se sigue leyendo', async ({ page }) => {
  await page.goto('/biblioteca/catecismo');
  await expect(page).toHaveURL('/catecismo');
  await page.getByRole('button', { name: 'Por capítulo' }).click();
  await expect(page.locator('.partes section')).toHaveCount(4);
  await page.getByRole('link', { name: 'El hombre es capaz de Dios' }).click();
  await expect(page).toHaveURL('/catecismo/27-46');
});

test('un número abre su página, y desde ella se pasa a la siguiente', async ({ page }) => {
  await page.goto('/');
  await enviar(page, '1-3');
  await expect(page).toHaveURL('/catecismo/1-3');
  await expect(page.locator('.numeral-cifra')).toHaveText(['1', '2', '3']);
  await page.getByRole('navigation', { name: 'Pasar página' }).getByText('4-6').click();
  await expect(page).toHaveURL('/catecismo/4-6');
  await expect(page).toHaveTitle(/^Catecismo 4-6/);
});

test('la biblioteca agrupa las demás secciones', async ({ page }) => {
  await page.goto('/biblioteca');
  await expect(page.locator('.colecciones h3').getByRole('link')).toHaveCount(6);
  await page.getByRole('link', { name: 'Santos y espiritualidad' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Santos' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Secciones' }).getByRole('link')).toHaveCount(
    6,
  );
});

test('sin elegir nada, se ve oscuro', async ({ browser, baseURL }) => {
  const contexto = await browser.newContext({ colorScheme: 'light', ...(baseURL && { baseURL }) });
  const page = await contexto.newPage();
  await page.goto('/catecismo');
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'oscuro');
  await contexto.close();
});

test('se regresa a lo consultado y se vuelve a adelantar', async ({ page }) => {
  await page.goto('/catecismo');
  const regresar = page.getByRole('button', { name: 'Regresar' });
  const adelantar = page.getByRole('button', { name: 'Adelantar' });
  await expect(regresar).toBeDisabled();
  const buscar = (texto: string) =>
    barra(page)
      .fill(texto)
      .then(() => barra(page).press('Enter'));
  const titulo = (nombre: string) => page.getByRole('heading', { level: 2, name: nombre });
  await buscar('molinos');
  await expect(titulo('molinos')).toBeVisible();
  await buscar('1-3');
  await expect(page).toHaveURL('/catecismo/1-3');
  await expect(page.getByText('Segundo párrafo del jardín.')).toBeVisible();
  await expect(barra(page)).toHaveValue('');
  await buscar('jardín');
  await expect(titulo('jardín')).toBeVisible();
  await expect(titulo('molinos')).toHaveCount(0);

  await regresar.click();
  await expect(page).toHaveURL('/catecismo/1-3');
  await regresar.click();
  await expect(titulo('molinos')).toBeVisible();
  await expect(titulo('jardín')).toHaveCount(0);
  await adelantar.click();
  await adelantar.click();
  await expect(titulo('jardín')).toBeVisible();
  await expect(adelantar).toBeDisabled();
});

test('la letra se agranda en Apariencia y se recuerda', async ({ page }) => {
  await page.goto('/configuracion/apariencia');
  const medida = () =>
    page.evaluate(() => Number.parseFloat(getComputedStyle(document.documentElement).fontSize));
  const antes = await medida();
  await page.getByText('Muy grande', { exact: true }).click();
  await expect.poll(medida).toBeGreaterThan(antes);
  await page.getByText('Sin serifa', { exact: true }).click();
  await expect(page.locator('.muestra-letra')).toHaveCSS('font-family', /Schibsted/);
  await accesible(page);
  await page.reload();
  expect(await medida()).toBeGreaterThan(antes);
  await page.getByRole('radio', { name: 'Con serifa' }).focus();
  await expect(page.getByRole('radio', { name: 'Muy grande' })).toBeChecked();
});

test('el tema sigue al sistema cuando se elige, y la elección se recuerda', async ({ page }) => {
  const fondo = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const oscuro = await fondo();
  await page.emulateMedia({ colorScheme: 'light' });
  const claro = await fondo();
  expect(claro).not.toBe(oscuro);

  await irPorElMenu(page, 'Abrir configuración');
  await page.getByRole('link', { name: 'Apariencia' }).click();
  await expect(page.getByRole('radio', { name: 'Como el sistema' })).toBeChecked();
  await page.getByRole('radio', { name: 'Oscuro' }).check();
  await expect.poll(fondo).toBe(oscuro);
  await page.reload();
  expect(await fondo()).toBe(oscuro);

  // «Como el sistema» se guarda como las demás: el que viene puesto es el oscuro.
  await page.getByRole('radio', { name: 'Como el sistema' }).check();
  await expect.poll(fondo).toBe(claro);
  expect(await page.evaluate(() => localStorage.getItem('tema'))).toBe('sistema');
});

test('cada tema abre su pasaje del Catecismo', async ({ page, isMobile }) => {
  await page.goto('/');
  // En el teléfono la portada solo lleva la pregunta y la barra.
  if (isMobile) await irPorElMenu(page, 'Catecismo');
  else await page.getByRole('link', { name: 'o explorar por temas' }).click();
  await expect(page).toHaveURL('/catecismo');
  const temas = page.locator('.temas-catecismo .temas').getByRole('link');
  await expect(temas).toHaveCount(6);
  await temas.filter({ hasText: 'Mandamientos' }).click();
  await expect(page).toHaveURL('/catecismo/2052-2071');
});

test('el dibujo de Mandamientos conserva su tamaño y cabe en su tarjeta móvil', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'El dibujo se comprueba en el ancho móvil.');
  await page.goto('/catecismo');

  const tarjeta = page.locator('.temas-catecismo .temas a').filter({ hasText: 'Mandamientos' });
  const dibujo = tarjeta.locator('svg.dibujo');
  await expect(dibujo).toBeVisible();

  const cajaDibujo = await dibujo.boundingBox();
  const cajaTarjeta = await tarjeta.boundingBox();
  expect(cajaDibujo?.width ?? 0).toBeGreaterThanOrEqual(80);
  expect(cajaDibujo).not.toBeNull();
  expect(cajaTarjeta).not.toBeNull();
  expect(cajaDibujo?.x ?? -1).toBeGreaterThanOrEqual(cajaTarjeta?.x ?? 0);
  expect((cajaDibujo?.x ?? Infinity) + (cajaDibujo?.width ?? 0)).toBeLessThanOrEqual(
    (cajaTarjeta?.x ?? 0) + (cajaTarjeta?.width ?? 0) + 1,
  );

  const contenido = await dibujo.evaluate((svg) => {
    const cajas = Array.from(svg.querySelectorAll('path'), (path) => path.getBBox());
    return {
      izquierda: Math.min(...cajas.map(({ x }) => x)),
      arriba: Math.min(...cajas.map(({ y }) => y)),
      derecha: Math.max(...cajas.map(({ x, width }) => x + width)),
      abajo: Math.max(...cajas.map(({ y, height }) => y + height)),
    };
  });
  expect(contenido.izquierda).toBeGreaterThanOrEqual(0);
  expect(contenido.arriba).toBeGreaterThanOrEqual(0);
  expect(contenido.derecha).toBeLessThanOrEqual(96);
  expect(contenido.abajo).toBeLessThanOrEqual(96);
});

test('los dibujos se mueven por turnos', async ({ page }) => {
  await page.goto('/catecismo');
  await expect(page.locator('.temas-catecismo .dibujo')).toHaveCount(6);
  const esperas = await page.locator('.temas-catecismo .dibujo').evaluateAll((dibujos) =>
    dibujos.map((dibujo) => {
      const porTurno = dibujo
        .getAnimations({ subtree: true })
        .filter((a) => (a as CSSAnimation).animationName !== 'arder');
      return Math.min(...porTurno.map((a) => Number(a.effect?.getTiming().delay)));
    }),
  );
  expect(esperas).toEqual([1000, 2500, 4000, 5500, 7000, 8500]);
});

for (const esquema of ['light', 'dark'] as const)
  for (const ruta of [
    '/',
    '/catecismo',
    '/catecismo/3',
    '/catecismo/1-5',
    '/cuaderno',
    '/cuaderno/ensayos',
    '/cuaderno/historial',
    '/biblioteca',
    '/biblioteca/santos',
    '/acerca',
    '/configuracion',
    '/configuracion/busqueda',
    '/configuracion/cuaderno',
    '/configuracion/apariencia',
    '/no-existe',
  ]) {
    test(`${ruta} (${esquema}) es accesible y no se desborda`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: esquema });
      await page.goto(ruta);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await accesible(page);
      const sobra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(sobra).toBe(0);
    });
  }

test('sin conversación, el estudio vuelve a la portada', async ({ page }) => {
  await page.goto('/estudio');
  await expect(page).toHaveURL('/');
});

test('con movimiento reducido nada se mueve', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await barra(page).fill('jardín');
  await page.waitForTimeout(500);
  const enMarcha = await page.evaluate(
    () => document.getAnimations().filter((a) => a.playState === 'running').length,
  );
  expect(enMarcha).toBe(0);
});

test('el icono y el manifiesto están publicados', async ({ request, isMobile }) => {
  test.skip(isMobile, 'Igual en todos los tamaños.');
  const manifiesto = await (await request.get('/manifest.webmanifest')).json();
  for (const { src, type } of manifiesto.icons) {
    const r = await request.get(src);
    expect(r.headers()['content-type']).toContain(type);
  }
});
