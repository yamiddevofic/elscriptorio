import { expect, type Page } from '@playwright/test';
import { accesible, test } from './comun.ts';

// Comparten el cuaderno de un mismo servidor: van en orden y cada una borra lo suyo.
test.describe.configure({ mode: 'serial' });

const FOTO = 'public/icono-512.png';
const campo = (page: Page) => page.getByLabel('Nota nueva');
const elegir = (page: Page) => page.getByLabel('Añadir imágenes');
const guardar = (page: Page) => page.getByRole('button', { name: 'Guardar nota' });
const ficha = (page: Page, texto: string) =>
  page.locator('.fichas > li').filter({ hasText: texto });
const cargadas = (page: Page) =>
  page
    .locator('.imagenes img')
    .evaluateAll((fotos) =>
      (fotos as HTMLImageElement[]).map((f) => f.complete && f.naturalWidth > 0),
    );

async function borrar(page: Page, texto: string) {
  await ficha(page, texto).getByRole('button', { name: 'Borrar' }).click();
  await ficha(page, texto).getByRole('button', { name: 'Sí, borrar' }).click();
  await expect(ficha(page, texto)).toHaveCount(0);
}

/** Pega una imagen dibujada en la página, como quien copia una captura de pantalla. */
const pegar = (page: Page, ancho: number, alto: number) =>
  campo(page).evaluate(
    async (nodo, [an, al]) => {
      const lienzo = document.createElement('canvas');
      lienzo.width = an;
      lienzo.height = al;
      const pincel = lienzo.getContext('2d');
      if (pincel) {
        pincel.fillStyle = '#7a3b1d';
        pincel.fillRect(0, 0, an, al);
      }
      const blob = await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, 'image/png'));
      if (!blob) throw new Error('No se pudo dibujar.');
      const datos = new DataTransfer();
      datos.items.add(new File([blob], 'captura.png', { type: 'image/png' }));
      nodo.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: datos, bubbles: true, cancelable: true }),
      );
    },
    [ancho, alto] as const,
  );

test('se elige una imagen, se describe, se guarda y se ve en grande', async ({ page }) => {
  await page.goto('/cuaderno');
  await campo(page).fill('El vitral de la parroquia');
  await elegir(page).setInputFiles(FOTO);
  await page.getByLabel('Descripción de la imagen nueva 1').fill('Vitral azul');
  await accesible(page);
  await guardar(page).click();

  await expect(ficha(page, 'El vitral').getByRole('button', { name: 'Ampliar' })).toBeVisible();
  // El formulario queda listo para otra nota.
  await expect(campo(page)).toHaveValue('');
  await expect(page.locator('.adjuntas')).toHaveCount(0);

  await page.reload();
  await expect.poll(() => cargadas(page)).toEqual([true]);
  await page.getByRole('searchbox').fill('azul');
  await expect(ficha(page, 'El vitral')).toHaveCount(1);
  await page.getByRole('button', { name: 'Ampliar: Vitral azul' }).click();
  await expect(page.getByRole('dialog', { name: 'Vitral azul' })).toBeVisible();
  await expect(page.locator('.imagen-grande')).toBeVisible();
  await accesible(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('una imagen guardada se quita sin perder la nota', async ({ page }) => {
  await page.goto('/cuaderno');
  const nota = ficha(page, 'El vitral');
  await nota.getByRole('button', { name: 'Cambiar' }).click();
  // En edición el texto está en su campo, así que la ficha ya no lo muestra.
  const edicion = page.locator('.fichas > li').filter({ has: page.locator('form') });
  await edicion.getByRole('button', { name: 'Quitar Vitral azul' }).click();
  await edicion.getByRole('button', { name: 'Cancelar' }).click();
  // Cancelar no quita nada.
  await expect(nota.getByRole('button', { name: 'Ampliar: Vitral azul' })).toBeVisible();

  await nota.getByRole('button', { name: 'Cambiar' }).click();
  await edicion.getByRole('button', { name: 'Quitar Vitral azul' }).click();
  await edicion.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(nota).toHaveCount(1);
  await expect(page.locator('.imagenes')).toHaveCount(0);
  await page.reload();
  await expect(nota).toHaveCount(1);
  await expect(page.locator('.imagenes')).toHaveCount(0);

  // Vaciarla no la guarda en blanco.
  await nota.getByRole('button', { name: 'Cambiar' }).click();
  await edicion.getByLabel('Texto del apunte').fill('');
  await edicion.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(edicion.getByRole('alert')).toContainText('La nota está vacía');
  await edicion.getByRole('button', { name: 'Cancelar' }).click();
  await borrar(page, 'El vitral');
});

test('se pega una captura grande y se guarda reducida', async ({ page }) => {
  await page.goto('/cuaderno');
  await campo(page).fill('Captura del mapa');
  await pegar(page, 3200, 1000);
  await expect(page.locator('.adjuntas li')).toHaveCount(1);
  // Pegar una imagen no toca lo escrito.
  await expect(campo(page)).toHaveValue('Captura del mapa');
  await guardar(page).click();
  const foto = ficha(page, 'Captura del mapa').locator('img');
  await expect(foto).toHaveAttribute('width', '1600');
  await expect(foto).toHaveAttribute('height', '500');
  await borrar(page, 'Captura del mapa');
});

test('avisa si falta el texto o el archivo no es una imagen', async ({ page }) => {
  await page.goto('/cuaderno');
  await elegir(page).setInputFiles({
    name: 'roto.png',
    mimeType: 'image/png',
    buffer: Buffer.from('esto no es una imagen'),
  });
  await expect(page.getByRole('alert')).toContainText('No se pudo abrir alguna imagen');
  await elegir(page).setInputFiles(FOTO);
  await expect(page.locator('.adjuntas li')).toHaveCount(1);
  await guardar(page).click();
  await expect(page.getByRole('alert')).toContainText('Escribe algo sobre la imagen');
  // Lo elegido sigue ahí.
  await expect(page.locator('.adjuntas li')).toHaveCount(1);
  await page.getByRole('button', { name: 'Quitar imagen nueva 1' }).click();
  await expect(page.locator('.adjuntas')).toHaveCount(0);
});

test('un numeral se comenta solo con una imagen', async ({ page }) => {
  await page.goto('/catecismo/3');
  await page.getByRole('button', { name: 'Comentar el numeral 3' }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByLabel('Añadir imágenes').setInputFiles(FOTO);
  await expect(dialogo.locator('.adjuntas li')).toHaveCount(1);
  await accesible(page);
  await dialogo.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const comentarios = page.locator('.comentarios');
  await expect(comentarios.getByRole('button', { name: 'Ampliar: imagen 1' })).toBeVisible();
  await accesible(page);
  await comentarios.getByRole('button', { name: 'Borrar' }).click();
  await comentarios.getByRole('button', { name: 'Sí, borrar' }).click();
  await expect(comentarios).toHaveCount(0);
});
