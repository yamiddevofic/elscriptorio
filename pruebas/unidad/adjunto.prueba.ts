import { describe, expect, it } from 'vitest';
import {
  adjuntar,
  adjuntoValido,
  busquedaDeAdjunto,
  conAdjunto,
  MAX_ADJUNTO,
} from '../../src/dominio/adjunto.ts';

describe('adjunto', () => {
  it('recorta por una palabra entera lo que el servidor no admitiría', () => {
    const largo = adjuntar('Recurso «'.padEnd(400, 'x'), 'palabra '.repeat(500));
    expect(adjuntoValido(largo)).toBe(true);
    expect(largo.texto.length).toBeLessThanOrEqual(MAX_ADJUNTO);
    expect(largo.texto).toMatch(/palabra…$/);
    expect(adjuntar('Nota personal', 'Breve', 0)).toEqual({
      origen: 'Nota personal',
      texto: 'Breve',
    });
  });

  it('no vale vacío, sin procedencia ni demasiado largo', () => {
    expect(adjuntoValido({ origen: 'Nota personal', texto: '  ' })).toBe(false);
    expect(adjuntoValido({ origen: '', texto: 'algo' })).toBe(false);
    expect(adjuntoValido({ origen: 'Nota personal', texto: 'x'.repeat(MAX_ADJUNTO + 1) })).toBe(
      false,
    );
  });

  it('la IA lee la pregunta con el texto, y se busca también por su numeral', () => {
    const adjunto = adjuntar('Catecismo, numeral 3', 'En el jardín se canta.', 3);
    expect(conAdjunto('Explícamelo', adjunto)).toContain(
      '(Catecismo, numeral 3):\n«En el jardín se canta.»',
    );
    expect(conAdjunto('¿Qué es?')).toBe('¿Qué es?');
    expect(busquedaDeAdjunto('Explícamelo', adjunto)).toBe(
      'numeral 3 Explícamelo En el jardín se canta.',
    );
  });
});
