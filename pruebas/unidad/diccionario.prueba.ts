import { describe, expect, it } from 'vitest';
import diccionarioDePartida from '../../src/contenido/diccionario.json' with { type: 'json' };
import { TOTAL_NUMERALES } from '../../src/dominio/catecismo.ts';
import {
  claveDeTermino,
  completarPartida,
  crearReconocedor,
  type DatosTermino,
  definicionDe,
  type EntradaDePartida,
  esTema,
  fraseQueDefine,
  materialesDeTerminos,
  reunirTerminos,
} from '../../src/dominio/diccionario.ts';
import { frasesDe } from '../../src/dominio/fragmento.ts';
import {
  buscarTerminos,
  delGrupo,
  leerFormas,
  leerNumerales,
  type TerminoVista,
} from '../../src/web/diccionario.ts';

const partida = completarPartida(diccionarioDePartida as EntradaDePartida[]);
const dato = (termino: string, otros: Partial<DatosTermino> = {}): DatosTermino => ({
  termino,
  formas: [],
  tema: 'fe',
  numerales: [],
  definicion: '',
  ...otros,
});

describe('diccionario de partida', () => {
  it('cada término dice dónde se define o trae su borrador, con datos válidos', () => {
    expect(partida.length).toBeGreaterThan(800);
    for (const { termino, tema, numerales, definicion } of partida) {
      expect(esTema(tema), termino).toBe(true);
      expect(numerales.length > 0 || definicion.length > 20, termino).toBe(true);
      for (const n of numerales) expect(n > 0 && n <= TOTAL_NUMERALES, termino).toBe(true);
    }
  });

  it('ningún nombre lleva a dos términos distintos', () => {
    const vistos = new Map<string, string>();
    const repetidos = partida.flatMap(({ termino, formas }) =>
      [termino, ...formas].flatMap((nombre) => {
        const clave = claveDeTermino(nombre);
        const otro = vistos.get(clave);
        vistos.set(clave, termino);
        return otro ? [`${nombre}: ${otro} y ${termino}`] : [];
      }),
    );
    expect(repetidos).toEqual([]);
  });

  it('no confunde palabras corrientes de una pregunta con términos', () => {
    const reconocer = crearReconocedor(partida);
    const nombres = (texto: string) => reconocer(texto).map((t) => t.termino);
    expect(nombres('¿Es verdad que una persona puede hacerlo de esta forma?')).toEqual([]);
    expect(nombres('Tengo una duda: ¿está mal lo que manda?')).toEqual([]);
  });
});

describe('la frase que define', () => {
  it('elige la que dice qué es, no la primera que lo menciona', () => {
    const texto =
      'Muchos hablan hoy de la virtud en cualquier conversación. La virtud es una disposición habitual y firme a hacer el bien. Se aprende.';
    expect(fraseQueDefine(texto, ['Virtud'])).toBe(
      'La virtud es una disposición habitual y firme a hacer el bien.',
    );
  });

  it('corta tras «-ión.» y no tras una abreviatura', () => {
    expect(frasesDe('Trata de la oración. Después sigue (cf. Lc 1). Y acaba.')).toEqual([
      'Trata de la oración.',
      'Después sigue (cf. Lc 1).',
      'Y acaba.',
    ]);
  });

  it('completa un encabezado con la frase siguiente', () => {
    expect(fraseQueDefine('El sentido literal. Es el de las palabras.', ['Sentido literal'])).toBe(
      'El sentido literal. Es el de las palabras.',
    );
  });

  it('empieza donde se le señala y, en una enumeración, toma solo su parte', () => {
    const numeral = {
      previo: null,
      texto: 'Se llama herejía la negación; apostasía es el rechazo total; cisma, otra cosa.',
    };
    const termino = dato('Apostasía', { numerales: [1], desde: 'apostasía es' });
    expect(definicionDe(termino, numeral)).toBe('…apostasía es el rechazo total…');
    // Si el texto cambió, vuelve a elegir sola.
    expect(definicionDe({ ...termino, desde: 'no está' }, numeral)).toContain('herejía');
  });

  it('manda lo escrito, y sin texto no inventa nada', () => {
    expect(definicionDe(dato('Alba', { definicion: 'Vestidura.' }), undefined)).toBe('Vestidura.');
    expect(definicionDe(dato('Fe', { numerales: [150] }), undefined)).toBe('');
  });
});

describe('reconocer términos', () => {
  const reconocer = crearReconocedor([
    dato('Sacramento'),
    dato('Orden', { formas: ['sacramento del Orden'] }),
    dato('Epíclesis'),
    dato('Sacerdote'),
  ]);
  const nombres = (texto: string) => reconocer(texto).map((t) => t.termino);

  it('gana el nombre más largo, sin tildes ni plurales', () => {
    expect(nombres('¿Qué es el sacramento del orden?')).toEqual(['Orden']);
    expect(nombres('los SACRAMENTOS y la epiclesis')).toEqual(['Sacramento', 'Epíclesis']);
    expect(nombres('el orden del día')).toEqual(['Orden']);
    expect(nombres('ordenar la casa')).toEqual([]);
    expect(nombres('¿Por qué los sacerdotes no se casan?')).toEqual(['Sacerdote']);
  });
});

describe('lo propio sobre lo de partida', () => {
  const base = [
    dato('Fe', { numerales: [150], desde: 'La fe' }),
    dato('Alba', { definicion: 'Vestidura blanca.' }),
  ];

  it('distingue lo literal, los borradores y lo revisado', () => {
    const [alba, fe, nuevo] = reunirTerminos(base, [
      dato('fe', { numerales: [150], formas: ['creencia'] }),
      dato('Zaqueo', { definicion: 'Subió a un árbol.' }),
    ]);
    expect(alba).toMatchObject({ estado: 'borrador', dePartida: true });
    expect(fe).toMatchObject({ estado: 'revisado', dePartida: true, desde: 'La fe' });
    expect(nuevo).toMatchObject({ termino: 'Zaqueo', estado: 'revisado', dePartida: false });
  });

  it('la IA solo lee definiciones que alguien revisó', () => {
    const terminos = reunirTerminos(base, [dato('Zaqueo', { definicion: 'Subió a un árbol.' })]);
    expect(materialesDeTerminos(terminos).map((m) => m.titulo)).toEqual(['Zaqueo']);
  });
});

describe('página del diccionario', () => {
  const vista = (termino: string, otros: Partial<TerminoVista> = {}): TerminoVista => ({
    ...dato(termino),
    clave: claveDeTermino(termino),
    estado: 'catecismo',
    dePartida: true,
    escrita: '',
    ...otros,
  });
  const terminos = [
    vista('Bautismo', { definicion: 'Puerta de la vida.' }),
    vista('Pila bautismal', { definicion: 'Donde se celebra el Bautismo.', estado: 'borrador' }),
    vista('Bautismo de deseo'),
  ];

  it('pone primero el que se llama así', () => {
    expect(buscarTerminos(terminos, 'BAUTISMO').map((t) => t.termino)).toEqual([
      'Bautismo',
      'Bautismo de deseo',
      'Pila bautismal',
    ]);
    expect(buscarTerminos(terminos, ' ')).toEqual([]);
  });

  it('filtra por tema y por estado', () => {
    expect(delGrupo(terminos, 'borrador')).toHaveLength(1);
    expect(delGrupo(terminos, 'fe')).toHaveLength(3);
    expect(delGrupo(terminos, 'moral')).toHaveLength(0);
  });

  it('entiende listas escritas a mano', () => {
    expect(leerNumerales('1131, 1127 y 1084')).toEqual([1131, 1127, 1084]);
    expect(leerFormas(' misa, , Santa Misa;cena ')).toEqual(['misa', 'Santa Misa', 'cena']);
  });
});
