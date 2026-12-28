import { describe, expect, it } from 'vitest';
import { crearPaginas } from '../../src/servidor/paginas.ts';
import { numeral } from '../ayudas.ts';

const plantilla = '<head><title>Vieja</title><meta name="description" content="vieja" /></head>';
const crear = (cambios = {}) =>
  crearPaginas({
    catecismo: {
      numeral: (n) =>
        n < 9 ? numeral(n, `Dice "hola" </script><b> ${'y más '.repeat(60)}`) : undefined,
    },
    secciones: {
      todas: () => [
        { slug: 'santos', nombre: 'Santos', resumen: 'Vidas.', temas: [], grupo: '' } as never,
      ],
    },
    muestraTexto: true,
    modoLocal: false,
    urlPublica: 'https://ejemplo.test',
    plantilla: () => plantilla,
    ...cambios,
  });

describe('páginas para buscadores y vistas previas', () => {
  it('cada numeral tiene título, descripción y dirección propios, sin HTML inyectado', () => {
    const { cuerpo, estado } = crear().html('/catecismo/3/');
    expect(estado).toBe(200);
    expect(cuerpo.match(/<title>/g)).toHaveLength(1);
    expect(cuerpo).toContain('<title>Catecismo 3: Título de prueba · El Scriptorio</title>');
    expect(cuerpo).toContain('content="Dice &quot;hola&quot; &lt;/script&gt;&lt;b&gt;');
    expect(cuerpo).toContain('<link rel="canonical" href="https://ejemplo.test/catecismo/3" />');
    expect(cuerpo).toContain('BreadcrumbList');
    expect(cuerpo).not.toContain('noindex');
    expect(cuerpo).not.toContain('vieja');
  });

  it('sin permiso para mostrar el texto, ni se cita ni se indexa', () => {
    const paginas = crear({ muestraTexto: false });
    expect(paginas.html('/catecismo/3').cuerpo).not.toContain('Dice');
    expect(paginas.html('/catecismo/3').cuerpo).toContain('noindex');
    expect(paginas.sitemap()).not.toContain('/catecismo/3<');
    expect(crear().sitemap()).toContain('<loc>https://ejemplo.test/catecismo/3</loc>');
  });

  it.each([
    '/estudio',
    '/cuaderno/ensayos/1',
    '/configuracion',
    '/catecismo/1-3',
    '/biblioteca/santos',
  ])('%s existe pero no se indexa', (ruta) => {
    const { cuerpo, estado } = crear().html(ruta);
    expect(estado).toBe(200);
    expect(cuerpo).toContain('noindex');
  });

  it.each(['/nada', '/catecismo/9', '/catecismo/hola', '/biblioteca/nada'])(
    '%s responde 404',
    (ruta) => {
      const { cuerpo, estado } = crear().html(ruta);
      expect(estado).toBe(404);
      expect(cuerpo).not.toContain('canonical');
    },
  );

  it.each(['/contacto', '/preguntas-frecuentes'])('%s se ofrece a los buscadores', (ruta) => {
    const { cuerpo, estado } = crear().html(ruta);
    expect(estado).toBe(200);
    expect(cuerpo).not.toContain('noindex');
    expect(crear().sitemap()).toContain(`<loc>https://ejemplo.test${ruta}</loc>`);
  });

  it('en este equipo no se ofrece nada a los buscadores', () => {
    const paginas = crear({ modoLocal: true });
    expect(paginas.robots()).toContain('Disallow: /\n');
    expect(paginas.sitemap()).toBeNull();
    expect(paginas.html('/').cuerpo).toContain('noindex');
  });

  it('sin dirección pública no inventa ninguna', () => {
    const paginas = crear({ urlPublica: null });
    expect(paginas.html('/').cuerpo).not.toMatch(/canonical|og:url|og:image/);
    expect(paginas.robots()).not.toContain('Sitemap');
  });
});
