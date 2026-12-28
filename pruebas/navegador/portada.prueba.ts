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

/** El peor contraste de cada texto de la portada con lo que tiene detrás, velos incluidos. */
const contrastes = async (page: Page) => {
  await expect(lienzo(page)).toHaveCSS('opacity', '1');
  const textos = await page.evaluate(() =>
    [...document.querySelectorAll('.portada :is(h1, .lema, .portada-temas a), .cabecera a')]
      .flatMap((texto) => {
        const renglones = document.createRange();
        renglones.selectNodeContents(texto);
        const { color } = getComputedStyle(texto);
        return [...renglones.getClientRects()].map(({ x, y, width, height }) => ({
          tinta: color.match(/[\d.]+/g)?.map(Number) ?? [],
          caja: [x, y, width, height].map(Math.round) as [number, number, number, number],
        }));
      })
      .filter(({ caja }) => caja[2] > 0 && caja[3] > 0),
  );
  // Se fotografía el mismo sitio sin las letras.
  const sinLetras = await page.addStyleTag({
    content: `.portada *, .cabecera * { color: transparent !important; text-decoration-color: transparent !important; transition: none !important; }
      .cabecera svg { visibility: hidden !important; }`,
  });
  const foto = await page.screenshot({ scale: 'css' });
  await sinLetras.evaluate((estilo: Element) => estilo.remove());
  return page.evaluate(
    async ({ datos, textos }) => {
      const canal = (c: number) => (c <= 10.31 ? c / 3294.6 : ((c / 255 + 0.055) / 1.055) ** 2.4);
      const luz = (r = 0, g = 0, b = 0) =>
        0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
      const imagen = new Image();
      imagen.src = `data:image/png;base64,${datos}`;
      await imagen.decode();
      const plano = new OffscreenCanvas(imagen.width, imagen.height).getContext('2d');
      if (!plano) throw new Error('Sin contexto 2D.');
      plano.drawImage(imagen, 0, 0);
      return textos.map(({ tinta, caja }) => {
        const suya = luz(...tinta);
        const { data } = plano.getImageData(...caja);
        let peor = 21;
        for (let i = 0; i < data.length; i += 4) {
          const otra = luz(data[i], data[i + 1], data[i + 2]);
          peor = Math.min(peor, (Math.max(suya, otra) + 0.05) / (Math.min(suya, otra) + 0.05));
        }
        return peor;
      });
    },
    { datos: foto.toString('base64'), textos },
  );
};

/** Lo clara que se ve la franja central del libro, de 0 a 255. */
const luzDelLibro = async (page: Page) => {
  // La escena aparece poco a poco: se mira cuando ya se ve entera.
  await expect(lienzo(page)).toHaveCSS('opacity', '1');
  const [x = 0, y = 0, width = 1, height = 1] = await page.evaluate(() => {
    const estilo = getComputedStyle(document.querySelector('main') as Element);
    const de = (lado: string) => Number.parseFloat(estilo.getPropertyValue(`--libro-${lado}`));
    const [izquierda, arriba] = [de('izquierda'), de('arriba')];
    const [ancho, alto] = [de('derecha') - izquierda, de('abajo') - arriba];
    return [izquierda + ancho * 0.35, arriba + alto * 0.25, ancho * 0.3, alto * 0.35];
  });
  const foto = await page.screenshot({ clip: { x, y, width, height } });
  return page.evaluate(async (datos) => {
    const imagen = new Image();
    imagen.src = `data:image/png;base64,${datos}`;
    await imagen.decode();
    const copia = new OffscreenCanvas(imagen.width, imagen.height);
    const plano = copia.getContext('2d');
    if (!plano) throw new Error('Sin contexto 2D.');
    plano.drawImage(imagen, 0, 0);
    const { data } = plano.getImageData(0, 0, imagen.width, imagen.height);
    let suma = 0;
    for (let i = 0; i < data.length; i += 4)
      suma += ((data[i] ?? 0) + (data[i + 1] ?? 0) + (data[i + 2] ?? 0)) / 3;
    return suma / (data.length / 4);
  }, foto.toString('base64'));
};

test('la primera pantalla presenta el título, qué es y la barra', async ({ page, isMobile }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('¿Qué quieres comprender hoy?');
  await expect(page.locator('.lema')).toContainText('una biblioteca católica para estudiar');
  // En el teléfono, la pregunta y la barra bastan.
  if (isMobile) await expect(page.locator('.lema')).toBeHidden();
  else await expect(page.locator('.lema')).toBeInViewport();
  await expect(barra(page)).toBeInViewport();
  await expect(page.locator('.portada .dibujo')).toHaveCount(0);
});

test('sin WebGL la portada funciona igual', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');
  await expect(page.locator('#telon')).toHaveCount(0);
  // Sin la escena no hay a qué acercarse.
  await expect(page.getByRole('button', { name: 'Acercarse' })).toHaveCount(0);
  await barra(page).fill('jardín');
  await expect(page.getByRole('option').first()).toBeVisible();
  await expect(lienzo(page)).not.toHaveAttribute('data-listo', '');
});

test(`el globo invita a chatear con ${NOMBRE_AGENTE} y abre el chat`, async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'En el teléfono taparía el libro.');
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

test('al bajar la barra pasa a la cabecera, pero no mientras se escribe', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'En el teléfono taparía lo que se lee.');
  await page.goto('/');
  await barra(page).fill('molinos');
  await page.evaluate(() => window.scrollTo(0, 1200));
  await expect(page.locator('.portada .campo')).not.toBeInViewport();
  await expect(page.getByRole('banner').getByRole('combobox')).toHaveCount(0);
  await expect(barra(page)).toHaveValue('molinos');
  await barra(page).evaluate((campo: HTMLInputElement) => campo.blur());
  await expect(page.getByRole('banner').getByRole('combobox')).toBeVisible();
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

test('la primera pantalla es simétrica', async ({ page, isMobile }) => {
  await page.goto('/');
  const centro = await page.evaluate(() => document.documentElement.clientWidth / 2);
  const ejeDe = async (selector: string) => {
    const caja = await page.locator(selector).boundingBox();
    if (!caja) throw new Error(`No se ve ${selector}`);
    return { x: caja.x + caja.width / 2, y: caja.y + caja.height / 2 };
  };
  for (const selector of [
    '.portada h1',
    ...(isMobile ? [] : ['.lema']),
    '.portada .campo',
    '.mando',
  ])
    expect((await ejeDe(selector)).x).toBeCloseTo(centro, 0);
  const [detener, bajar, antonio] = await Promise.all(
    ['.portada-pie > button', '.mando', '.scrib-lanzador'].map(ejeDe),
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
  await expect(page.getByRole('option').first()).toBeVisible();
  expect(await page.getByRole('option').count()).toBeLessThanOrEqual(4);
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
    await expect(page.locator('#telon')).toHaveCount(0);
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
  test.describe.configure({ mode: 'serial', timeout: 100_000 });
  test.use({ conEscena: true });
  // Sin tarjeta gráfica la dibuja el procesador, y tarda.
  const conCalma = expect.configure({ timeout: 45_000 });

  for (const esquema of ['light', 'dark'] as const)
    test(`el scriptorio se anima y todo se lee sobre él (${esquema})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: esquema });
      await page.goto('/');
      await conCalma(lienzo(page)).toHaveAttribute('data-listo', '');
      await conCalma(lienzo(page)).toHaveAttribute('data-animado', '');
      const todos = await contrastes(page);
      expect(todos.length).toBeGreaterThan(1);
      for (const contraste of todos) expect(contraste).toBeGreaterThan(4.5);
    });

  test('la pantalla de carga espera a que el scriptorio esté completo', async ({ page }) => {
    // Qué se veía de la escena en el momento de levantarse.
    await page.addInitScript(() => {
      new MutationObserver((_, vigia) => {
        if (!document.querySelector('#telon[data-levantado]')) return;
        vigia.disconnect();
        const lienzo = document.querySelector('.fondo canvas');
        document.documentElement.dataset.prueba = String(lienzo?.hasAttribute('data-listo'));
      }).observe(document, { subtree: true, childList: true, attributes: true });
    });
    await page.goto('/', { waitUntil: 'commit' });
    await expect(page.locator('#telon')).toBeVisible();
    // Sin tarjeta gráfica puede acabarse antes la paciencia: entonces se entra sin la escena.
    await conCalma(page.locator('#telon')).toHaveCount(0);
    await conCalma(lienzo(page)).toHaveAttribute('data-listo', '');
    const abierta = await page.evaluate(() => performance.now());
    if (abierta < 14_000) await expect(page.locator('html')).toHaveAttribute('data-prueba', 'true');
  });

  test('tocar un renglón del libro entra en él', async ({ page, isMobile }) => {
    await page.goto('/');
    await conCalma(lienzo(page)).toHaveAttribute('data-listo', '');
    const [x, y] = await page.evaluate(() => {
      const estilo = getComputedStyle(document.querySelector('main') as Element);
      const de = (nombre: string) =>
        Number.parseFloat(estilo.getPropertyValue(`--libro-${nombre}`));
      return [
        de('derecha') - (de('derecha') - de('izquierda')) * 0.3,
        de('arriba') + (de('abajo') - de('arriba')) * 0.5,
      ];
    });
    await page.mouse.click(x ?? 0, y ?? 0);
    if (isMobile) {
      // En el teléfono las páginas son pequeñas para acertar a un renglón: primero se acerca.
      await expect(page.getByRole('button', { name: 'Página siguiente' })).toBeVisible();
      return;
    }
    await conCalma(page).toHaveURL(/\/catecismo\/\d+-\d+$/);
    await expect(page.locator('html')).not.toHaveAttribute('data-entrando', '');
  });

  test('buscar desde la portada entra en el libro y llega a los resultados', async ({ page }) => {
    await page.goto('/');
    await conCalma(lienzo(page)).toHaveAttribute('data-listo', '');
    await barra(page).fill('molinos');
    await barra(page).press('Enter');
    await expect(page.locator('html')).toHaveAttribute('data-entrando', '');
    await conCalma(page).toHaveURL('/estudio');
    await expect(page.getByRole('heading', { level: 2, name: 'molinos' })).toBeVisible();
    await expect(page.locator('html')).not.toHaveAttribute('data-entrando', '');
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
    // Acercarse sigue siendo posible: se llega sin recorrido.
    await page.getByRole('button', { name: 'Acercarse' }).click();
    await expect(page.getByRole('button', { name: 'Al libro' })).toBeVisible();
    await conCalma(lienzo(page)).not.toHaveAttribute('data-animado', '');
  });

  test('al acercarse, el título se aparta y la barra pasa a la cabecera', async ({ page }) => {
    await page.goto('/');
    await conCalma(lienzo(page)).toHaveAttribute('data-listo', '');
    await page.getByRole('button', { name: 'Acercarse' }).click();
    // El título deja de verse, pero sigue nombrando la página para el lector de pantalla.
    await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('opacity', '0');
    await expect(page.getByRole('banner').getByRole('combobox')).toBeVisible();
    await expect(barra(page)).toHaveCount(1);
    await page.getByRole('button', { name: 'Al libro' }).click();
    await expect(page.getByRole('button', { name: 'Página siguiente' })).toBeVisible();
    // Escape deshace el camino, paso a paso.
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Al libro' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('opacity', '1');
  });

  test('desde la mesa se abre el libro por un capítulo', async ({ page }) => {
    await page.goto('/');
    await conCalma(lienzo(page)).toHaveAttribute('data-listo', '');
    await page.getByRole('button', { name: 'Acercarse' }).click();
    await page.getByRole('button', { name: 'Capítulos' }).click();
    const indice = page.getByRole('dialog', { name: 'Ir a un capítulo' });
    await indice.getByRole('button', { name: /Creo en Jesucristo/ }).click();
    await conCalma(page).toHaveURL(/\/catecismo\/422-\d+$/);
  });

  test('quieta y de noche, la luz sale de la vela desde el primer dibujo', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
    await page.goto('/');
    await conCalma(lienzo(page)).toHaveAttribute('data-listo', '');
    const primera = await luzDelLibro(page);
    // Al volver del día la mesa se dibuja de nuevo, ya con todo en su sitio.
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
    await expect.poll(() => luzDelLibro(page), { timeout: 20_000 }).toBeGreaterThan(primera + 20);
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
    await expect
      .poll(async () => Math.abs((await luzDelLibro(page)) - primera), { timeout: 20_000 })
      .toBeLessThan(3);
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
