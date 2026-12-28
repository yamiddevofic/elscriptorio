import { afterEach, describe, expect, it, vi } from 'vitest';
import { crearIaPropia, PROVEEDORES_PUBLICOS } from '../../src/ia/propia.ts';
import { interpretarGuardada } from '../../src/web/ia-propia.ts';
import { destinoDe } from '../../src/web/mensajes-ia.ts';

const CLAVE = 'clave-de-visita-123';
afterEach(() => vi.unstubAllGlobals());

describe('la IA que trae quien visita', () => {
  const ia = crearIaPropia(() => true);
  it('no admite direcciones escritas por cualquiera', () => {
    expect(PROVEEDORES_PUBLICOS.every((p) => p.id === 'anthropic' || /^https:/.test(p.url))).toBe(
      true,
    );
    expect(ia.modelo({ proveedor: 'otro', modelo: 'm', clave: CLAVE })).toBeNull();
  });
  it.each([
    ['proveedor', { proveedor: 'nadie' }],
    ['clave corta', { clave: 'abc' }],
    ['clave con saltos de línea', { clave: 'abcdefgh\r\nX-Otra: 1' }],
    ['modelo', { modelo: 'uno dos' }],
    ['modelo fuera de la lista', { proveedor: 'anthropic', modelo: 'gpt' }],
  ])('rechaza sin salir a la red: %s', (_, cambio) => {
    const red = vi.fn();
    vi.stubGlobal('fetch', red);
    expect(ia.modelo({ proveedor: 'openai', modelo: 'm', clave: CLAVE, ...cambio })).toBeNull();
    expect(red).not.toHaveBeenCalled();
  });
  it('la clave va solo a la dirección de su proveedor', async () => {
    const red = vi.fn(async () => Response.json({ data: [{ id: 'modelo-a' }] }));
    vi.stubGlobal('fetch', red);
    expect(await ia.probar({ proveedor: 'openai', clave: CLAVE }, 'v')).toMatchObject({
      bien: true,
      modelos: ['modelo-a'],
    });
    const [url, opciones] = red.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.openai.com/v1/models');
    expect(opciones.headers).toMatchObject({ Authorization: `Bearer ${CLAVE}` });
  });
  it('no sirve para probar claves en serie', async () => {
    const red = vi.fn();
    vi.stubGlobal('fetch', red);
    const limitada = crearIaPropia(() => false);
    expect(await limitada.probar({ proveedor: 'openai', clave: CLAVE }, 'v')).toMatchObject({
      bien: false,
      motivo: 'limite',
    });
    expect(red).not.toHaveBeenCalled();
  });
});

describe('lo guardado en el navegador', () => {
  it('ignora lo que no encaja', () => {
    const vacia = interpretarGuardada(null);
    expect(vacia).toMatchObject({ activa: false, clave: '' });
    for (const roto of ['{', '3', 'null', '"x"']) expect(interpretarGuardada(roto)).toEqual(vacia);
    expect(interpretarGuardada('{"activa":"sí","clave":7,"modelo":"m","otro":1}')).toEqual({
      ...vacia,
      modelo: 'm',
    });
  });
  it('avisa de adónde va la pregunta antes de enviarla', () => {
    const publico = {
      local: false,
      publico: true,
      proveedor: 'Cloudflare',
      modelo: 'm',
      conCuaderno: false,
    };
    expect(destinoDe(publico)).toContain('Cloudflare');
    expect(destinoDe(publico, 'Mistral')).toContain('se envía a Mistral con tu clave');
  });
});
