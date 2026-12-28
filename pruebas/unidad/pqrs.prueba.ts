import { describe, expect, it } from 'vitest';
import { enlacesDePqrs } from '../../src/web/pqrs.ts';

describe('formulario de PQRS', () => {
  const datos = {
    clase: 'Reclamo',
    nombre: ' Ana & Luis ',
    mensaje: '  No abre el n.º 1213.\n¿Pueden revisarlo? 100 % ',
  } as const;

  it('deja el correo con asunto, mensaje y nombre', () => {
    const correo = new URL(enlacesDePqrs(datos).correo);
    expect(correo.pathname).toBe('yamiddev@gmail.com');
    expect(correo.searchParams.get('subject')).toBe('Reclamo sobre El Scriptorio');
    expect(correo.searchParams.get('body')).toBe(
      'No abre el n.º 1213.\n¿Pueden revisarlo? 100 %\n\nAna & Luis',
    );
    // Hay programas de correo que muestran el «+» en vez de un espacio.
    expect(correo.search).not.toContain('+');
  });

  it('deja el mismo mensaje en WhatsApp', () => {
    const whatsapp = new URL(enlacesDePqrs({ ...datos, nombre: '' }).whatsapp);
    expect(whatsapp.origin + whatsapp.pathname).toBe('https://wa.me/573124673850');
    expect(whatsapp.searchParams.get('text')).toBe(
      'Reclamo sobre El Scriptorio\n\nNo abre el n.º 1213.\n¿Pueden revisarlo? 100 %',
    );
  });
});
