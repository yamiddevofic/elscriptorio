import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

const PUERTO = 4399;
const PUERTO_CONFIGURACION = 4398;
const PUERTO_CUADERNO = 4396;
const PUERTO_PUBLICO = 4395;
// Usa el Chromium del sistema si lo hay; si no, el que instala `npx playwright install chromium`.
const delSistema = ['/usr/bin/chromium', '/usr/bin/google-chrome'].find(existsSync);

export default defineConfig({
  testDir: 'pruebas/navegador',
  fullyParallel: true,
  workers: 5,
  timeout: 20_000,
  expect: { timeout: 6000 },
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}`,
    // Con TRAZA=1 se graba cada paso; por defecto no, porque multiplica el tiempo de las pruebas.
    trace: process.env.TRAZA ? 'retain-on-failure' : 'off',
    launchOptions: delSistema ? { executablePath: delSistema } : {},
  },
  projects: [
    {
      // Cambia ajustes de todo el servidor: usa uno propio para no molestar a las demás.
      name: 'configuracion',
      testMatch: 'configuracion.prueba.ts',
      use: {
        baseURL: `http://127.0.0.1:${PUERTO_CONFIGURACION}`,
        viewport: { width: 1280, height: 800 },
      },
    },
    {
      // Lo escrito en el cuaderno se ve en todas las páginas: también va aparte.
      name: 'cuaderno',
      // Comparten el historial: de una en una para no estorbarse.
      fullyParallel: false,
      workers: 1,
      testMatch: [
        'cuaderno.prueba.ts',
        'diccionario.prueba.ts',
        'imagenes.prueba.ts',
        'investigacion.prueba.ts',
        'recursos.prueba.ts',
      ],
      use: {
        baseURL: `http://127.0.0.1:${PUERTO_CUADERNO}`,
        viewport: { width: 1280, height: 800 },
      },
    },
    {
      // Lo que ve quien entra al sitio público, sin el texto completo del Catecismo.
      name: 'publico',
      // El modelo de respaldo atiende una pregunta a la vez: dos pruebas juntas se la quitarían.
      fullyParallel: false,
      workers: 1,
      testMatch: 'publico.prueba.ts',
      use: {
        baseURL: `http://127.0.0.1:${PUERTO_PUBLICO}`,
        viewport: { width: 375, height: 740 },
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'escritorio',
      testMatch: [
        'portada.prueba.ts',
        'antiguos.prueba.ts',
        'ayuda.prueba.ts',
        'estudio.prueba.ts',
        'scrib.prueba.ts',
        'busqueda.prueba.ts',
        'biblioteca.prueba.ts',
        'libro.prueba.ts',
        // Solo aquí: en el teléfono no hay rueda, y el dedo usa el desplazamiento del sistema.
        'desplazamiento.prueba.ts',
      ],
      use: { viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'movil',
      testMatch: [
        'portada.prueba.ts',
        'antiguos.prueba.ts',
        'ayuda.prueba.ts',
        'estudio.prueba.ts',
        'scrib.prueba.ts',
        'busqueda.prueba.ts',
        'biblioteca.prueba.ts',
        'libro.prueba.ts',
      ],
      use: { viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: [
    { puerto: PUERTO, env: {} as Record<string, string> },
    { puerto: PUERTO_CONFIGURACION, env: { CONFIGURACION: '1', PUERTO_SERVICIO: '4397' } },
    { puerto: PUERTO_CUADERNO, env: { CONFIGURACION: '1' } },
    { puerto: PUERTO_PUBLICO, env: { PUBLICO: '1' } },
  ].map(({ puerto, env }) => ({
    command: 'node pruebas/navegador/servidor.ts',
    env: { PUERTO: `${puerto}`, ...env },
    url: `http://127.0.0.1:${puerto}/salud`,
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM' as const, timeout: 3000 },
  })),
});
