import { describe, expect, it } from 'vitest';
import {
  type Investigacion,
  materialesDeInvestigaciones,
} from '../../src/dominio/investigacion.ts';
import { compartirFragmento, compartirRespuesta } from '../../src/web/compartir.ts';
import { comoLinea, complementosDe, conNombres } from '../../src/web/fuentes.ts';

const documento = {
  etiqueta: 'F1',
  titulo: 'Dei Verbum',
  institucion: 'Concilio Vaticano II',
  tipo: 'constitucion',
  referencia: 'n. 1',
  url: 'https://www.vatican.va/dv',
};
const material = { id: '4', titulo: 'La huerta', texto: 'Algo privado', numero: null };
const turno = {
  documentos: [documento],
  documentosConsultados: true,
  materiales: [
    { ...material, clase: 'ensayo' as const, etiqueta: 'N1' },
    { ...material, clase: 'pregunta' as const, etiqueta: null },
  ],
};

describe('fuentes complementarias', () => {
  it('reúne los documentos consultados y las notas citables, cada una con su sitio', () => {
    expect(complementosDe(turno)).toEqual([
      { etiqueta: 'F1', nombre: 'Dei Verbum, n. 1', url: documento.url, ruta: null },
      { etiqueta: 'N1', nombre: 'tu ensayo «La huerta»', url: null, ruta: '/cuaderno/ensayos/4' },
    ]);
    // Con IA de nube los documentos son lecturas sugeridas: la respuesta no se apoya en ellos.
    expect(complementosDe({ ...turno, documentosConsultados: false })).toHaveLength(1);
  });

  it('un recurso propio se nombra como tuyo y lleva a su ficha', () => {
    const materiales = [{ ...material, clase: 'recurso' as const, etiqueta: 'N1' }];
    expect(complementosDe({ materiales })).toEqual([
      {
        etiqueta: 'N1',
        nombre: 'tu recurso «La huerta»',
        url: null,
        ruta: '/biblioteca/recursos?ver=4',
      },
    ]);
  });

  it('fuera de la respuesta, la etiqueta se cambia por el nombre', () => {
    const complementos = complementosDe(turno);
    expect(conNombres('Uno [F1], dos [N1], tres [F9].', complementos)).toBe(
      'Uno (Dei Verbum, n. 1), dos (tu ensayo «La huerta»), tres [F9].',
    );
    expect(complementos.map(comoLinea)[0]).toBe(
      '[F1] Dei Verbum, n. 1 · https://www.vatican.va/dv',
    );
  });

  it('al compartir no se revela qué nota se usó', () => {
    const compartida = compartirRespuesta({
      ...turno,
      texto: '¿Qué es?',
      partes: [{ tipo: 'texto', texto: 'Uno [F1] y dos [N1].' }],
      numerales: [],
      cierre: 'completa',
    } as never);
    expect(compartida.texto).toContain('Uno [F1] y dos (nota personal).');
    expect(compartida.texto).toContain('[F1] Dei Verbum');
    expect(compartida.texto).not.toMatch(/huerta|privado/);
    const conRecurso = compartirRespuesta({
      ...turno,
      materiales: [{ ...material, clase: 'recurso', etiqueta: 'N1' }],
      texto: '¿Qué es?',
      partes: [{ tipo: 'texto', texto: 'Dos [N1].' }],
      numerales: [],
      cierre: 'completa',
    } as never);
    expect(conRecurso.texto).toContain('Dos (recurso personal).');
    expect(conRecurso.texto).not.toMatch(/huerta|privado/);
    const fragmento = compartirFragmento({ pregunta: 'x', texto: 'Uno [F1] y dos [N1].' } as never);
    expect(fragmento.texto).toBe('«Uno y dos.»');
  });
});

it('solo una investigación respondida puede complementar una respuesta', () => {
  const base = { pregunta: '¿Por qué el incienso?', fuentes: '', creado: '', actualizado: '' };
  const todas: Investigacion[] = [
    { ...base, id: 1, estado: 'investigando', respuesta: 'Borrador de la IA' },
    { ...base, id: 2, estado: 'respondida', respuesta: 'Mi conclusión' },
    { ...base, id: 3, estado: 'respondida', respuesta: '  ' },
  ];
  expect(materialesDeInvestigaciones(todas)).toEqual([
    {
      clase: 'investigacion',
      id: '2',
      trozo: 0,
      titulo: '¿Por qué el incienso?',
      texto: 'Mi conclusión',
      numero: null,
    },
  ]);
});
