import { describe, expect, it } from 'vitest';
import type { NumeralVista, SucesoVista } from '../../src/web/consultas.ts';
import { aParrafos, aplicar, preguntaDe, type Turno, vueltasDe } from '../../src/web/estudio.ts';
import { esperaDe } from '../../src/web/mensajes-ia.ts';
import * as ayudas from '../ayudas.ts';

const numeral = (n: number, texto: string): NumeralVista => ({
  ...ayudas.numeral(n, texto),
  pagina: 'https://ejemplo.test',
});

const VACIO: Turno = {
  id: 1,
  tipo: 'pregunta',
  texto: '¿?',
  estado: 'en-curso',
  adjunto: null,
  avisos: [],
  ocupado: false,
  partes: [],
  numerales: [],
  materiales: [],
  consultando: null,
  leyendo: null,
  sinIa: null,
  cierre: null,
  respaldada: false,
};

const suceso = (cambios: Partial<SucesoVista>): SucesoVista => ({
  tipo: 'texto',
  texto: null,
  motivo: null,
  cuantos: null,
  respaldada: null,
  numerales: [],
  materiales: [],
  ...cambios,
});
const cita = (n: NumeralVista) => suceso({ tipo: 'cita', numerales: [n] });
function seguir(sucesos: SucesoVista[]): Turno {
  const turno = { ...VACIO };
  for (const s of sucesos) Object.assign(turno, aplicar(turno, s));
  return turno;
}

describe('aplicar', () => {
  it('junta el texto y deja cada cita en su sitio, sin repetir numerales', () => {
    const uno = numeral(1, 'uno');
    const turno = seguir([
      suceso({ tipo: 'consulta', texto: 'jardín' }),
      suceso({ texto: 'Hola ' }),
      suceso({ texto: 'mundo' }),
      cita(uno),
      suceso({ texto: '. Sigue' }),
      cita(uno),
      suceso({ tipo: 'fin', motivo: 'completa', respaldada: true }),
    ]);
    expect(turno.partes).toEqual([
      { tipo: 'texto', texto: 'Hola mundo' },
      { tipo: 'cita', numero: 1 },
      { tipo: 'texto', texto: '. Sigue' },
      { tipo: 'cita', numero: 1 },
    ]);
    expect(turno.numerales).toEqual([uno]);
    expect(turno).toMatchObject({ estado: 'lista', consultando: null, respaldada: true });
  });

  it('descarta el borrador', () => {
    const turno = seguir([
      suceso({ texto: 'Voy a mirar' }),
      cita(numeral(1, 'uno')),
      suceso({ tipo: 'borrador' }),
    ]);
    expect(turno).toMatchObject({ partes: [], numerales: [] });
  });

  it('sin IA muestra solo las fuentes, aunque ya hubiera texto', () => {
    const turno = seguir([
      suceso({ texto: 'A medias' }),
      suceso({ tipo: 'fuentes', motivo: 'sin-conexion', numerales: [numeral(3, 'tres')] }),
    ]);
    expect(turno).toMatchObject({ estado: 'lista', sinIa: 'sin-conexion', partes: [] });
    expect(turno.numerales).toHaveLength(1);
  });
});

describe('aParrafos', () => {
  it('separa párrafos y pega la cita a la frase que apoya', () => {
    expect(
      aParrafos([
        { tipo: 'texto', texto: 'Primero.\n\n' },
        { tipo: 'cita', numero: 7 },
        { tipo: 'texto', texto: 'Segundo.' },
      ]),
    ).toEqual([
      [
        { tipo: 'texto', texto: 'Primero.' },
        { tipo: 'cita', numero: 7 },
      ],
      [{ tipo: 'texto', texto: 'Segundo.' }],
    ]);
  });
  it('no crea párrafos vacíos', () => {
    expect(aParrafos([{ tipo: 'texto', texto: '\n\n' }])).toEqual([]);
  });
});

describe('lo que se ve mientras se espera', () => {
  it('dice qué hace Antonio y qué lo frena en el equipo', () => {
    const avisado = {
      ...VACIO,
      ...aplicar(VACIO, suceso({ tipo: 'equipo', avisos: ['Batería'], ocupado: true })),
    };
    expect(avisado.avisos).toEqual(['Batería']);
    expect(esperaDe(avisado)).toContain('esperando a que se desocupe el equipo');
    const libre = { ...avisado, ...aplicar(avisado, suceso({ tipo: 'equipo', avisos: [] })) };
    expect(esperaDe(libre)).toBe('Antonio está pensando…');
    const leyendo = { ...libre, ...aplicar(libre, suceso({ tipo: 'leyendo', cuantos: 5 })) };
    expect(esperaDe(leyendo)).toContain('está leyendo 5 numerales');
    const escribe = { ...leyendo, ...aplicar(leyendo, suceso({ texto: 'La oración' })) };
    expect(esperaDe(escribe)).toBe('Antonio está respondiendo…');
  });
});

describe('preguntas sobre un fragmento', () => {
  const adjunto = { origen: 'Catecismo, numeral 3', texto: 'En el jardín', numero: 3 };
  it('fuera de su turno, la pregunta dice de dónde salió', () => {
    expect(preguntaDe({ texto: 'Explícame este fragmento', adjunto })).toBe(
      'Explícame este fragmento (Catecismo, numeral 3)',
    );
    expect(preguntaDe({ texto: 'x'.repeat(500), adjunto })).toHaveLength(500);
    const turno: Turno = {
      ...VACIO,
      texto: '¿Por qué?',
      adjunto,
      estado: 'lista',
      partes: [{ tipo: 'texto', texto: 'Porque sí.' }],
    };
    expect(vueltasDe([turno])).toEqual([
      { pregunta: '¿Por qué? (Catecismo, numeral 3)', respuesta: 'Porque sí.' },
    ]);
  });
});
