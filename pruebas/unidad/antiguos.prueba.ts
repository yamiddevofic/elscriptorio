import { describe, expect, it } from 'vitest';
import {
  CATECISMOS_ANTIGUOS,
  catecismoAntiguo,
} from '../../src/conocimiento/catecismos-antiguos.ts';
import astete from '../../src/contenido/astete-1787.json' with { type: 'json' };
import { crearPaginas } from '../../src/servidor/paginas.ts';

const contenido = astete as unknown as Record<string, [string, string][]>;

describe('catecismo de Astete', () => {
  it('tiene texto para cada sección, en su orden', () => {
    const secciones = catecismoAntiguo('astete')?.secciones;
    expect(Object.keys(contenido)).toEqual(secciones?.map((s) => s.id));
    for (const bloques of Object.values(contenido)) expect(bloques.length).toBeGreaterThan(20);
  });
  it('cada capítulo del índice abre un título del texto, y ninguna sección se queda fuera', () => {
    const { partes = [], secciones = [] } = catecismoAntiguo('astete') ?? {};
    const entradas = partes.flatMap((p) => p.entradas);
    for (const { titulo, seccion, bloque = 0 } of entradas.filter((e) => e.bloque !== undefined))
      expect(contenido[seccion]?.[bloque]?.[0], titulo).toBe('titulo');
    expect([...new Set(entradas.map((e) => e.seccion))]).toEqual(secciones.map((s) => s.id));
  });
  it('no arrastra marcas de la transcripción ni restos de la digitalización', () => {
    for (const [tipo, texto] of Object.values(contenido).flat()) {
      expect(['titulo', 'pregunta', 'respuesta', 'parrafo']).toContain(tipo);
      expect(texto).not.toMatch(/[{}[\]|<>^•*$#_]|''|\s{2}|\s[,.;:?]|1em|§/);
    }
  });
  it('cada pregunta tiene su respuesta', () => {
    for (const bloques of Object.values(contenido))
      bloques.forEach(([tipo], i) => {
        if (tipo === 'pregunta') expect(bloques[i + 1]?.[0], bloques[i]?.[1]).toBe('respuesta');
      });
  });
  it('recupera lo que solo se lee en el facsímil', () => {
    const textos = Object.values(contenido).flatMap((b) => b.map(([, texto]) => texto));
    expect(textos).toContain('Y estamos obligados à orar?');
    expect(textos.some((t) => t.startsWith('Lo que en la primera bienaventuranza;'))).toBe(true);
  });
  it('conserva los mandamientos como son', () => {
    // La digitalización había perdido el «no» y leído «Hombre» por «Nombre».
    expect(contenido.oraciones?.map(([, texto]) => texto)).toContain(
      'El segundo, no jurar su Santo Nombre en vano.',
    );
  });
});

describe('páginas para buscadores', () => {
  const paginas = crearPaginas({
    catecismo: { numeral: () => undefined },
    secciones: { todas: () => [] },
    muestraTexto: false,
    modoLocal: false,
    urlPublica: 'https://ejemplo.test',
    plantilla: () => '<head><title>x</title></head>',
  });
  it('el mapa lleva a lo que se puede leer entero aquí', () => {
    const mapa = paginas.sitemap() ?? '';
    expect(mapa).toContain('https://ejemplo.test/biblioteca/antiguos/astete/credo');
    for (const { id, secciones } of CATECISMOS_ANTIGUOS)
      for (const s of secciones) expect(mapa).toContain(`/${id}/${s.id}<`);
  });
});
