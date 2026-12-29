import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cabeEnRedes,
  comoTexto,
  compartirFragmento,
  compartirPasaje,
  compartirRespuesta,
  compartirTramo,
  redes,
} from '../../src/web/compartir.ts';
import { diaDe, porDias } from '../../src/web/fechas.ts';
import { numeral } from '../ayudas.ts';

const pagina = 'https://www.vatican.va/archive/catechism_sp/p1_sp.html';
const pasaje = { numero: 3, cita: 'Una canción & más', pagina } as never;
const vista = (n: number) => ({ ...numeral(n, 'Texto largo'), pagina }) as never;
const enlace = (nombre: string, c: Parameters<typeof redes>[0]) =>
  new URL(redes(c).find((r) => r.nombre === nombre)?.url ?? '').searchParams;

afterEach(() => vi.unstubAllGlobals());

describe('compartir', () => {
  it('desde este equipo se da la dirección oficial, no la local', () => {
    vi.stubGlobal('location', {
      host: '127.0.0.1:4310',
      hostname: '127.0.0.1',
      origin: 'http://127.0.0.1:4310',
    });
    expect(compartirPasaje(pasaje).url).toBe(pagina);
  });

  it('en un sitio público se da la página del numeral', () => {
    vi.stubGlobal('location', {
      host: 'ejemplo.test',
      hostname: 'ejemplo.test',
      origin: 'https://ejemplo.test',
    });
    expect(compartirPasaje(pasaje).url).toBe('https://ejemplo.test/catecismo/3');
    const varios = compartirTramo([vista(1), vista(2), vista(3)]);
    expect(varios?.url).toBe('https://ejemplo.test/catecismo/1-3');
    expect(varios?.texto).not.toContain('Texto largo');
    expect(compartirTramo([])).toBeNull();
  });

  it('la cita viaja con su referencia y sin romper el enlace', () => {
    vi.stubGlobal('location', {
      host: 'localhost:4310',
      hostname: 'localhost',
      origin: 'http://localhost:4310',
    });
    const texto = `«Una canción & más»\n— Catecismo de la Iglesia Católica, 3`;
    expect(enlace('WhatsApp', compartirPasaje(pasaje)).get('text')).toBe(`${texto}\n${pagina}`);
    expect(enlace('Telegram', compartirPasaje(pasaje)).get('url')).toBe(pagina);
  });

  it('un texto largo solo se recorta si lleva dónde leerlo entero', () => {
    const largo = { titulo: 'T', texto: 'a'.repeat(3000), referencia: 'R' };
    expect(cabeEnRedes({ ...largo, url: null } as never)).toBe(false);
    expect(cabeEnRedes({ ...largo, url: pagina } as never)).toBe(true);
    expect(enlace('X', { ...largo, url: pagina } as never).get('text')?.length).toBeLessThan(1400);
  });
});

describe('compartir lo que escribe la IA', () => {
  const turno = {
    texto: '¿Qué hay en el jardín?',
    partes: [
      { tipo: 'texto', texto: 'Se canta.' },
      { tipo: 'cita', numero: 3 },
    ],
    numerales: [{ ...numeral(3, 'Texto'), pagina }],
    cierre: 'completa',
  };

  it('la respuesta entera dice quién la escribió y qué numerales cita', () => {
    const c = compartirRespuesta(turno as never);
    expect(comoTexto(c)).toBe(
      '¿Qué hay en el jardín?\n\nSe canta. (CEC 3)\n— Respuesta redactada por IA a partir del Catecismo de la Iglesia Católica',
    );
    expect(c.url).toBe(pagina);
  });

  it('avisa si quedó incompleta o no cita nada', () => {
    const c = compartirRespuesta({ ...turno, numerales: [], cierre: 'cortada' } as never);
    expect(c.texto).toContain('(La respuesta quedó incompleta.)');
    expect(c.referencia).toContain('sin citas del Catecismo');
    expect(c.url).toBeNull();
  });

  it('un fragmento lleva la pregunta y el aviso de IA', () => {
    const c = compartirFragmento({
      pregunta: turno.texto,
      texto: 'Se canta. (CEC 3)',
      pagina,
    } as never);
    expect(comoTexto(c)).toBe(
      '«Se canta. (CEC 3)»\n— Fragmento de una respuesta redactada por IA a «¿Qué hay en el jardín?»',
    );
  });
});

describe('fechas del historial', () => {
  const ahora = new Date(2026, 11, 25, 0, 5);
  const iso = (...f: [number, number, number, number]) => new Date(...f).toISOString();

  it('habla de días, no de veinticuatro horas', () => {
    expect(diaDe(iso(2026, 11, 25, 0), ahora)).toBe('Hoy');
    expect(diaDe(iso(2026, 11, 24, 23), ahora)).toBe('Ayer');
    expect(diaDe(iso(2026, 11, 20, 10), ahora)).toMatch(/domingo.*20.*diciembre/);
    expect(diaDe(iso(2025, 11, 25, 10), ahora)).toContain('2025');
  });

  it('agrupa por día sin cambiar el orden', () => {
    const hoy = new Date().toISOString();
    expect(
      porDias(
        [
          { f: hoy, n: 1 },
          { f: hoy, n: 2 },
        ],
        (c) => c.f,
      ),
    ).toEqual([
      [
        'Hoy',
        [
          { f: hoy, n: 1 },
          { f: hoy, n: 2 },
        ],
      ],
    ]);
  });
});
