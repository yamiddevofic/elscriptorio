import { beforeEach, describe, expect, it } from 'vitest';
import { crearBuscador } from '../../src/conocimiento/buscador.ts';
import { crearDiccionario, type Diccionario } from '../../src/conocimiento/diccionario.ts';
import { materialesDeTerminos } from '../../src/dominio/diccionario.ts';
import { repositorioAjustes } from '../../src/persistencia/ajustes.ts';
import { abrirBase, type Base } from '../../src/persistencia/base.ts';
import { guardarCatecismo, repositorioCatecismo } from '../../src/persistencia/catecismo.ts';
import { repositorioCuaderno } from '../../src/persistencia/cuaderno.ts';
import { repositorioCuentas } from '../../src/persistencia/cuentas.ts';
import { repositorioTerminos } from '../../src/persistencia/diccionario.ts';
import { repositorioInvestigaciones } from '../../src/persistencia/investigaciones.ts';
import { repositorioRecursos } from '../../src/persistencia/recursos.ts';
import { repositorioSecciones } from '../../src/persistencia/secciones.ts';
import { crearAplicacion } from '../../src/servidor/aplicacion.ts';
import { crearRegistro } from '../../src/servidor/registro.ts';
import type { TerminoVista } from '../../src/web/diccionario.ts';
import { buscadorSimple, FUENTE, NUMERALES, numeral, orientadorSimple } from '../ayudas.ts';

const VIRTUD = 'Se habla mucho de ella. La virtud es una disposición firme a hacer el bien.';
const PARTIDA = [
  { termino: 'Virtud', formas: ['virtudes'], tema: 'moral', numerales: [40], definicion: '' },
  { termino: 'Alba', formas: [], tema: 'liturgia', numerales: [], definicion: 'Vestidura blanca.' },
] as const;
const partida = PARTIDA.map((t) => ({ ...t, formas: [...t.formas], numerales: [...t.numerales] }));

interface Respuesta {
  data: {
    diccionario: TerminoVista[];
    guardarTermino: TerminoVista;
    proponerTermino: Pick<TerminoVista, 'numerales' | 'definicion'>;
  };
  errors?: { message: string }[];
}

let base: Base;
let diccionario: Diccionario;
let pedir: (query: string, variables?: object) => Promise<Respuesta>;

beforeEach(() => {
  base = abrirBase(':memory:');
  guardarCatecismo(base, FUENTE, [...NUMERALES, numeral(40, VIRTUD)]);
  const catecismo = repositorioCatecismo(base);
  diccionario = crearDiccionario(partida, repositorioTerminos(base), catecismo.numeral);
  const buscador = buscadorSimple(catecismo);
  const app = crearAplicacion({
    secciones: repositorioSecciones(base),
    catecismo,
    buscador,
    orientador: orientadorSimple(catecismo),
    seccionesAfines: async () => [],
    destino: async () => ({
      local: true,
      publico: false,
      proveedor: '',
      modelo: null,
      conCuaderno: true,
    }),
    asistente: { async *preguntar() {} },
    modoLocal: true,
    cuaderno: {
      cuaderno: repositorioCuaderno(base),
      investigaciones: repositorioInvestigaciones(base),
      recursos: repositorioRecursos(base),
      diccionario,
      memoria: { actualizar: async () => {}, parecidos: async () => [] },
      ajustes: repositorioAjustes(base),
      catecismo,
      buscador,
    },
    registro: crearRegistro('error', () => {}),
    produccion: true,
  });
  pedir = async (query, variables = {}) => {
    const r = await app.request('http://127.0.0.1:4310/cuaderno/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }),
    });
    return (await r.json()) as Respuesta;
  };
});

const LISTA = '{ diccionario { clave termino estado dePartida escrita definicion } }';
const GUARDAR = `mutation ($datos: TerminoEntrada!, $nuevo: Boolean!, $anterior: String) {
  guardarTermino(datos: $datos, nuevo: $nuevo, anterior: $anterior) { clave estado formas numerales definicion }
}`;

describe('diccionario', () => {
  it('muestra la frase del Catecismo o el borrador, y dice qué es cada cosa', async () => {
    const { data } = await pedir(LISTA);
    expect(data.diccionario).toEqual([
      {
        clave: 'alba',
        termino: 'Alba',
        estado: 'borrador',
        dePartida: true,
        escrita: 'Vestidura blanca.',
        definicion: 'Vestidura blanca.',
      },
      {
        clave: 'virtud',
        termino: 'Virtud',
        estado: 'catecismo',
        dePartida: true,
        escrita: '',
        definicion: 'La virtud es una disposición firme a hacer el bien.',
      },
    ]);
  });

  it('aprobar un borrador lo entrega a la IA, y volver al original lo retira', async () => {
    const paraIa = () => materialesDeTerminos(diccionario.nombrados('¿Qué es el alba?'));
    expect(paraIa()).toEqual([]);
    await pedir('mutation { aprobarTermino(clave: "alba") { estado } }');
    expect(paraIa()).toMatchObject([{ clase: 'termino', id: 'alba', texto: 'Vestidura blanca.' }]);
    await pedir('mutation { borrarTermino(clave: "alba") }');
    expect(paraIa()).toEqual([]);
    expect(diccionario.termino('alba')?.estado).toBe('borrador');
  });

  it('se añade, se corrige, cambia de nombre y se borra', async () => {
    const datos = { termino: ' Zaqueo ', tema: 'biblia', definicion: 'Subió a un árbol.' };
    const { data } = await pedir(GUARDAR, {
      datos: { ...datos, formas: ['publicano', 'zaqueo', ''] },
      nuevo: true,
    });
    expect(data.guardarTermino).toMatchObject({ estado: 'revisado', formas: ['publicano'] });
    const cambio = await pedir(GUARDAR, {
      datos: { ...datos, termino: 'Zaqueo de Jericó' },
      nuevo: false,
      anterior: 'zaqueo',
    });
    expect(cambio.data.guardarTermino.clave).toBe('zaqueo de jerico');
    expect(diccionario.todos().map((t) => t.termino)).toEqual([
      'Alba',
      'Virtud',
      'Zaqueo de Jericó',
    ]);
    await pedir('mutation { borrarTermino(clave: "zaqueo de jerico") }');
    expect(diccionario.todos()).toHaveLength(2);
  });

  it('no pisa otro término ni acepta datos sin sentido', async () => {
    const motivo = async (datos: object, otros = {}) =>
      (await pedir(GUARDAR, { datos: { tema: 'fe', ...datos }, nuevo: true, ...otros })).errors?.[0]
        ?.message;
    expect(await motivo({ termino: 'alba', definicion: 'Otra.' })).toContain('ya está');
    expect(
      await motivo({ termino: 'Virtud', definicion: 'x' }, { nuevo: false, anterior: 'alba' }),
    ).toContain('ya está');
    expect(await motivo({ termino: '¿?', definicion: 'x' })).toBe('Escribe el término.');
    expect(await motivo({ termino: 'Nuevo' })).toContain('Escribe una definición');
    expect(await motivo({ termino: 'Nuevo', numerales: [4000] })).toContain('2865');
    expect(await motivo({ termino: 'Nuevo', definicion: 'x', tema: 'cocina' })).toContain('tema');
  });

  it('propone el numeral que define una palabra sin preguntarle a ninguna IA', async () => {
    const pregunta =
      'query ($t: String!) { proponerTermino(termino: $t) { numerales definicion } }';
    expect((await pedir(pregunta, { t: 'virtud' })).data.proponerTermino).toEqual({
      numerales: [40],
      definicion: 'La virtud es una disposición firme a hacer el bien.',
    });
    expect((await pedir(pregunta, { t: 'zanahoria' })).data.proponerTermino.numerales).toEqual([]);
  });

  it('cada cuenta tiene el suyo', () => {
    const cuentas = repositorioCuentas(base);
    const ana = cuentas.crear('ana@example.test', 'huella', '2026-12-27T00:00:00.000Z');
    const datos = { termino: 'Alba', formas: [], tema: 'liturgia', numerales: [] } as const;
    const deAna = repositorioTerminos(base, ana.id);
    deAna.guardar({ ...datos, formas: [], numerales: [], definicion: 'La de Ana.' });
    repositorioTerminos(base).guardar({ ...datos, formas: [], numerales: [], definicion: 'Otra.' });
    expect(deAna.listar().map((t) => t.definicion)).toEqual(['La de Ana.']);
    deAna.borrar('alba');
    expect(repositorioTerminos(base).listar()).toHaveLength(1);
  });

  it('lleva la búsqueda al numeral que define lo que se pregunta', async () => {
    const catecismo = repositorioCatecismo(base);
    const sinVectores = {
      modelo: () => null,
      consulta: async () => null,
      documentos: async () => [],
    };
    const vectores = { contar: () => 0, todos: () => [] } as never;
    const buscador = crearBuscador(catecismo, vectores, sinVectores, (texto) =>
      texto.includes('templanza') ? [{ numerales: [40] }] : [],
    );
    // «templanza» no aparece en el texto del numeral: solo el diccionario sabe que está ahí.
    expect((await buscador.buscar('¿Qué es la templanza?', 3)).map((n) => n.numero)).toEqual([40]);
    expect(await buscador.buscar('zanahoria', 3)).toEqual([]);
  });
});
