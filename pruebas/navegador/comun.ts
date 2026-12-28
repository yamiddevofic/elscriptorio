import { AxeBuilder } from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';
import { NOMBRE_AGENTE } from '../../src/dominio/agente.ts';

/** Cualquier error de consola, incluidos los de la política de seguridad, hace fallar la prueba. */
export const test = base.extend<{ sinErrores: undefined; conEscena: boolean }>({
  // Aquí no hay tarjeta gráfica: la escena de la portada la dibujaría el procesador en cada
  // página abierta a la vez. Solo la encienden las pruebas que tratan de ella.
  conEscena: [false, { option: true }],
  page: async ({ page, conEscena }, usar) => {
    // El oscuro viene puesto; aquí se sigue al sistema para poder probar los dos.
    await page.addInitScript(() => {
      if (!localStorage.getItem('tema')) localStorage.setItem('tema', 'sistema');
    });
    if (!conEscena)
      await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string) {
          return tipo === 'webgl2' ? null : Reflect.apply(original, this, [tipo]);
        } as typeof original;
      });
    await usar(page);
  },
  sinErrores: [
    async ({ page }, usar) => {
      const errores: string[] = [];
      page.on('pageerror', (e) => errores.push(e.message));
      page.on('console', (m) => {
        // El navegador anota el 404 de una página que no existe, y eso es lo correcto.
        if (m.type() === 'error' && !m.location().url.endsWith('/no-existe'))
          errores.push(m.text());
      });
      await usar(undefined);
      expect(errores).toEqual([]);
    },
    { auto: true },
  ],
});

export const barra = (page: Page) => page.getByRole('combobox', { name: /El Scriptorio/ });
/** Va a una página desde la cabecera; en el teléfono, abriendo antes el menú. */
export const irPorElMenu = async (page: Page, nombre: string) => {
  const abrir = page.getByRole('button', { name: 'Abrir menú' });
  if (await abrir.isVisible()) await abrir.click();
  await page.getByRole('banner').getByRole('link', { name: nombre, exact: true }).click();
};
export const enviar = async (page: Page, texto: string) => {
  await barra(page).fill(texto);
  if (/[¿?]/.test(texto))
    await page.getByRole('button', { name: `Preguntar a ${NOMBRE_AGENTE}` }).click();
  else await barra(page).press('Enter');
};
export async function accesible(page: Page) {
  // Se mide con las animaciones de entrada terminadas: a medio fundido el contraste no es real.
  await page.waitForTimeout(100);
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        // Las que se repiten, como la respiración del monje, no son de entrada; las del scroll
        // no terminan solas.
        .filter((a) => a.effect?.getTiming().iterations === 1 && a.timeline === document.timeline)
        .map((a) => a.finished),
    ),
  );
  // El modo directo no abre otra página por análisis. Solo omite marcos de otros sitios, y no hay.
  const { violations } = await new AxeBuilder({ page }).setLegacyMode().analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
}
