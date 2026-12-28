import { expect, type Page } from '@playwright/test';
import { NOMBRE_AGENTE } from '../../src/dominio/agente.ts';
import { accesible, barra, test } from './comun.ts';

const lienzo = (page: Page) => page.locator('.fondo canvas');
const grabado = (page: Page) => page.getByRole('img', { name: /San Jerónimo/ });
/** Baja tantas pantallas, de golpe. */
const bajar = (page: Page, pantallas: number) =>
  page.evaluate(
    (n) => window.scrollTo({ top: n * window.innerHeight, behavior: 'instant' }),
    pantallas,
  );

/** Cuenta los píxeles pintados del lienzo dentro y fuera de la zona del título y la barra. */
async function pintado(page: Page) {
  const captura = await lienzo(page).evaluate(async (nodo: HTMLCanvasElement) => {
    // El lienzo solo se puede leer en el mismo cuadro en que se dibuja.
    await new Promise((listo) => requestAnimationFrame(listo));
    const copia = document.createElement('canvas');
    const caja = nodo.getBoundingClientRect();
    copia.width = Math.round(caja.width);
    copia.height = Math.round(caja.height);
    const plano = copia.getContext('2d', { willReadFrequently: true });
    if (!plano) throw new Error('Sin contexto 2D.');
    plano.drawImage(nodo, 0, 0, copia.width, copia.height);
    const { data } = plano.getImageData(0, 0, copia.width, copia.height);
    const cajas = [
      ...document.querySelectorAll('.portada :is(h1, .lema, .campo, .portada-temas a)'),
    ].map((e) => e.getBoundingClientRect());
    const izquierda = Math.min(...cajas.map((c) => c.left)) - caja.left;
    const derecha = Math.max(...cajas.map((c) => c.right)) - caja.left;
    const abajo = Math.max(...cajas.map((c) => c.bottom)) - caja.top;
    let dentro = 0;
    let fuera = 0;
    for (let y = 0; y < copia.height; y++)
      for (let x = 0; x < copia.width; x++) {
        if ((data[(y * copia.width + x) * 4 + 3] ?? 0) < 8) continue;
        if (x >= izquierda && x <= derecha && y <= abajo) dentro++;
        else fuera++;
      }
    return { dentro, fuera };
  });
  return captura;
}

test('la primera pantalla presenta el título, qué es y la barra', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('¿Qué quieres comprender hoy?');
  await expect(page.locator('.lema')).toContainText('una biblioteca católica para estudiar');
  await expect(page.locator('.lema')).toBeInViewport();
  await expect(barra(page)).toBeInViewport();
  await expect(page.locator('.portada .dibujo')).toHaveCount(0);
});

test('sin WebGL la portada funciona igual', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');
  await expect(page.locator('.lema')).toBeVisible();
  await barra(page).fill('jardín');
  await expect(page.getByRole('option').first()).toBeVisible();
  await expect(lienzo(page)).not.toHaveAttribute('data-listo', '');
});

test(`el globo invita a chatear con ${NOMBRE_AGENTE} y abre el chat`, async ({ page }) => {
  await page.goto('/');
  const globo = page.locator('.scrib-globo');
  await expect(globo).toHaveText(`Chatea con ${NOMBRE_AGENTE}`);
  await expect(globo).toBeVisible();
  const caja = await globo.boundingBox();
  const campo = await page.locator('.portada .campo').boundingBox();
  expect(caja?.x ?? -1).toBeGreaterThanOrEqual(0);
  expect(caja?.y ?? 0).toBeGreaterThan((campo?.y ?? 0) + (campo?.height ?? 0));
  await globo.click();
  await expect(page.getByRole('dialog', { name: NOMBRE_AGENTE })).toBeVisible();
  await expect(globo).toHaveCount(0);
});

test('fuera de la portada no hay globo', async ({ page }) => {
  await page.goto('/catecismo');
  await expect(page.getByRole('button', { name: `Chatea con ${NOMBRE_AGENTE}` })).toBeVisible();
  await expect(page.locator('.scrib-globo')).toHaveCount(0);
});

test('más abajo se explica qué es y qué se encuentra', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Qué es El Scriptorio' }).click();
  await expect(page.getByRole('heading', { name: 'Qué es El Scriptorio' })).toBeInViewport();
  await expect(page.locator('.encontraras').getByRole('link')).toHaveText([
    'El Catecismo',
    'Respuestas con sus citas',
    'La Biblioteca',
    'Tu cuaderno',
  ]);
  await expect(page.locator('#que-es')).toContainText('el Catecismo como brújula doctrinal');
  // Las dudas y el contacto tienen su propia página.
  await expect(page.getByRole('heading', { name: /Preguntas frecuentes|Contacto/ })).toHaveCount(0);
  await accesible(page);
  await page.locator('.encontraras').getByRole('link', { name: 'El Catecismo' }).click();
  await expect(page).toHaveURL('/catecismo');
});

test('sin cuaderno siguen las cuatro tarjetas, y la suya no lleva a ninguna parte', async ({
  page,
}) => {
  await page.route('**/graphql', async (ruta) => {
    const respuesta = await ruta.fetch();
    const body = (await respuesta.text()).replace('"cuaderno":true', '"cuaderno":false');
    await ruta.fulfill({ response: respuesta, body });
  });
  await page.goto('/');
  const tarjetas = page.locator('.encontraras li');
  await expect(tarjetas).toHaveCount(4);
  await expect(tarjetas.last()).toContainText('solo al instalar El Scriptorio en tu equipo');
  await expect(tarjetas.last().getByRole('link')).toHaveCount(0);
  const cajas = await tarjetas.evaluateAll((todas) =>
    todas.map((t) => [(t as HTMLElement).offsetWidth, t.querySelector('.vitrina')?.clientHeight]),
  );
  expect(new Set(cajas.map(String)).size).toBe(1);
});

test('la primera pantalla es simétrica', async ({ page }) => {
  await page.goto('/');
  const centro = await page.evaluate(() => document.documentElement.clientWidth / 2);
  const ejeDe = async (selector: string) => {
    const caja = await page.locator(selector).boundingBox();
    if (!caja) throw new Error(`No se ve ${selector}`);
    return { x: caja.x + caja.width / 2, y: caja.y + caja.height / 2 };
  };
  for (const selector of ['.portada h1', '.lema', '.portada .campo', '.bajar'])
    expect((await ejeDe(selector)).x).toBeCloseTo(centro, 0);
  const [detener, bajar, antonio] = await Promise.all(
    ['.portada-pie button', '.bajar', '.scrib-lanzador'].map(ejeDe),
  );
  expect((detener?.x ?? 0) + (antonio?.x ?? 0)).toBeCloseTo(centro * 2, 0);
  expect(detener?.y).toBeCloseTo(antonio?.y ?? 0, 0);
  expect(bajar?.y).toBeCloseTo(antonio?.y ?? 0, 0);
});

test('en el teléfono nada tapa la lista ni el menú mueve la página', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Es propio del ancho móvil.');
  await page.goto('/');
  const titulo = page.getByRole('heading', { level: 1 });
  const antes = await titulo.boundingBox();
  await page.getByRole('button', { name: 'Abrir menú' }).click();
  const menu = page.getByRole('navigation', { name: 'Principal' });
  await expect(menu.getByRole('link', { name: 'Biblioteca' })).toBeVisible();
  expect((await titulo.boundingBox())?.y).toBe(antes?.y);
  await page.keyboard.press('Escape');

  await barra(page).fill('¿Qué hay en el jardín?');
  await expect(page.locator('.scrib-lanzador')).toBeHidden();
  // La barra sube para que el teclado no tape las sugerencias.
  await expect
    .poll(async () => (await page.locator('.portada .campo').boundingBox())?.y ?? 999)
    .toBeLessThan(40);
  await expect(page.getByRole('option')).toHaveCount(4);
});

for (const [ancho, alto] of [
  [320, 568],
  [430, 932],
  [820, 1180],
  [844, 390],
  [1920, 1080],
] as const)
  test(`la portada cabe en ${ancho} × ${alto}`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'El tamaño lo pone la prueba.');
    await page.setViewportSize({ width: ancho, height: alto });
    await page.goto('/');
    await expect(barra(page)).toBeInViewport();
    const sobra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sobra).toBe(0);
  });

test('el grabado va al lado del texto en escritorio y al 95 % en el teléfono', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');
  const imagen = grabado(page);
  await imagen.scrollIntoViewIfNeeded();
  await expect
    .poll(() => imagen.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0))
    .toBe(true);
  const medir = (selector: string) =>
    page.locator(selector).evaluate((e) => {
      const { left, right, top, width } = e.getBoundingClientRect();
      return { left, right, top, width };
    });
  const [seccion, foto, texto] = await Promise.all(
    ['.que-es', '.grabado', '.que-es-texto'].map(medir),
  );
  if (!seccion || !foto || !texto) throw new Error('Falta la sección');
  if (isMobile) {
    expect(foto.width / seccion.width).toBeCloseTo(0.95, 2);
    expect(foto.left - seccion.left).toBeCloseTo(seccion.right - foto.right, 0);
    expect(texto.top).toBeGreaterThan(foto.top);
  } else {
    expect(foto.right).toBeLessThan(texto.left);
    expect(foto.width).toBeLessThan(seccion.width / 2);
  }
});

test.describe('con la escena encendida', () => {
  test.describe.configure({ mode: 'serial', timeout: 45_000 });
  test.use({ conEscena: true });
  // Sin tarjeta gráfica la dibuja el procesador, y tarda.
  const conCalma = expect.configure({ timeout: 20_000 });

  test('el fondo se anima y deja limpia la zona del título y la barra', async ({ page }) => {
    await page.goto('/');
    await conCalma(lienzo(page)).toHaveAttribute('data-listo', '');
    await conCalma(lienzo(page)).toHaveAttribute('data-animado', '');
    const { dentro, fuera } = await pintado(page);
    expect(dentro).toBe(0);
    expect(fuera).toBeGreaterThan(2000);
  });

  test('el fondo se detiene al bajar a leer', async ({ page }) => {
    await page.goto('/');
    await conCalma(lienzo(page)).toHaveAttribute('data-animado', '');
    await page.getByRole('heading', { name: 'Lo que encontrarás' }).scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo({ top: 1e5, behavior: 'instant' }));
    await conCalma(lienzo(page)).not.toHaveAttribute('data-animado', '');
  });

  test('con movimiento reducido el fondo queda dibujado y quieto', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await conCalma(lienzo(page)).toHaveAttribute('data-listo', '');
    await conCalma(lienzo(page)).not.toHaveAttribute('data-animado', '');
    await expect(page.locator('.lema')).toBeVisible();
  });

  test('las animaciones se detienen con un botón y la elección se recuerda', async ({ page }) => {
    await page.goto('/');
    await conCalma(lienzo(page)).toHaveAttribute('data-animado', '');
    await page.getByRole('button', { name: 'Detener las animaciones' }).click();
    await conCalma(lienzo(page)).not.toHaveAttribute('data-animado', '');
    await page.reload();
    await conCalma(lienzo(page)).toHaveAttribute('data-listo', '');
    await conCalma(lienzo(page)).not.toHaveAttribute('data-animado', '');
    const enMarcha = await page.evaluate(
      () => document.getAnimations().filter((a) => a.playState === 'running').length,
    );
    expect(enMarcha).toBe(0);
    await page.getByRole('button', { name: 'Reanudar las animaciones' }).click();
    await conCalma(lienzo(page)).toHaveAttribute('data-animado', '');
  });

  test('al bajar, las letras del libro componen el grabado sin tapar los textos', async ({
    page,
  }) => {
    const letras = page.locator('.lluvia canvas');
    const seVe = () => grabado(page).evaluate((i) => Number(getComputedStyle(i).opacity));
    await page.goto('/');
    await conCalma(letras).toHaveAttribute('data-listo', '');
    await conCalma(lienzo(page)).toHaveAttribute('data-listo', '');
    await conCalma.poll(seVe).toBe(0);

    await bajar(page, 0.5);
    await conCalma(letras).toHaveAttribute('data-animado', '');
    expect((await pintado(page)).dentro).toBe(0);

    await page.locator('#que-es').evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
    await conCalma.poll(seVe).toBe(1);
    await conCalma(letras).not.toHaveAttribute('data-animado', '');

    // También hacia atrás, y con la pausa la imagen vuelve entera.
    await bajar(page, 0);
    await conCalma.poll(seVe).toBe(0);
    await page.getByRole('button', { name: 'Detener las animaciones' }).click();
    await conCalma.poll(seVe).toBe(1);
  });
});

test('con movimiento reducido, las tarjetas y el grabado ya están en su sitio', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(grabado(page)).toHaveCSS('opacity', '1');
  for (const tarjeta of await page.locator('.encontraras li').all())
    await expect(tarjeta).toHaveCSS('transform', 'none');
});

test('el pie está en la portada, centrado, y no en las demás páginas', async ({ page }) => {
  await page.goto('/');
  const pie = page.getByRole('contentinfo');
  await expect(pie.getByRole('link')).toHaveText([
    'Catecismo',
    'Biblioteca',
    'Cuaderno',
    'Preguntas frecuentes',
    'Contacto',
    'Acerca de',
    'Configuración',
    'Yamid Dev',
  ]);
  await expect(pie.getByRole('link', { name: 'Yamid Dev' })).toHaveAttribute(
    'href',
    'https://www.yamid.dev',
  );
  const caja = await pie.boundingBox();
  const centro = await page.evaluate(() => document.documentElement.clientWidth / 2);
  expect((caja?.x ?? 0) + (caja?.width ?? 0) / 2).toBeCloseTo(centro, 0);
  await pie.getByRole('link', { name: 'Contacto' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Contacto' })).toBeVisible();
  await expect(page.getByRole('contentinfo')).toHaveCount(0);
});
