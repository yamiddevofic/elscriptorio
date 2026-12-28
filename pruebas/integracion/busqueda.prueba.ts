import { beforeEach, describe, expect, it } from 'vitest';
import { crearBuscador, definicionesDe, fusionar } from '../../src/conocimiento/buscador.ts';
import { crearIndexador } from '../../src/conocimiento/indexador.ts';
import { crearVectorizador } from '../../src/conocimiento/vectorizador.ts';
import { repositorioAjustes } from '../../src/persistencia/ajustes.ts';
import { abrirBase } from '../../src/persistencia/base.ts';
import { guardarCatecismo, repositorioCatecismo } from '../../src/persistencia/catecismo.ts';
import { almacenDeVectores } from '../../src/persistencia/vectores.ts';
import { FUENTE, NUMERALES, numeral } from '../ayudas.ts';

const MODELO = 'embeddinggemma';
let vectorizados: string[];
let caido: boolean;
const ollama = {
  async vectorizar(_: string, textos: string[], senal: AbortSignal) {
    senal.throwIfAborted();
    if (caido) throw new Error('sin conexión');
    vectorizados.push(...textos);
    return textos.map((t) => Float32Array.from(/canción|melodía/.test(t) ? [1, 0] : [0, 1]));
  },
};

function preparar() {
  const base = abrirBase(':memory:');
  guardarCatecismo(base, FUENTE, NUMERALES);
  const catecismo = repositorioCatecismo(base);
  const vectores = almacenDeVectores(base);
  const ajustes = repositorioAjustes(base);
  return {
    base,
    ajustes,
    indexador: crearIndexador(catecismo, vectores, ollama),
    buscador: crearBuscador(catecismo, vectores, crearVectorizador(ollama, ajustes)),
  };
}
beforeEach(() => {
  vectorizados = [];
  caido = false;
});
const numeros = async (b: ReturnType<typeof preparar>['buscador'], consulta: string) =>
  (await b.buscar(consulta, 2)).map((n) => n.numero);

describe('búsqueda por significado', () => {
  it('encuentra lo que las palabras no alcanzan', async () => {
    const { buscador, indexador } = preparar();
    expect(await numeros(buscador, 'melodía')).toEqual([]);
    await indexador.iniciar(MODELO);
    expect(await numeros(buscador, 'melodía')).toEqual([2, 3]);
  });

  it('si Ollama falla o está desactivada, busca por palabras', async () => {
    const { buscador, indexador, ajustes } = preparar();
    await indexador.iniciar(MODELO);
    const esperado = await numeros(buscador, 'fuente');
    caido = true;
    expect(await numeros(buscador, 'fuente')).toContain(1);
    caido = false;
    ajustes.cambiar({ busquedaPorSignificado: false });
    vectorizados = [];
    expect(await numeros(buscador, 'fuente')).toEqual([1]);
    expect(vectorizados).toEqual([]);
    expect(esperado).toContain(1);
  });

  it('fusionar premia lo que sale alto en ambas listas', () => {
    expect(
      fusionar(
        [
          [1, 2, 3],
          [3, 2],
        ],
        2,
      ),
    ).toEqual([3, 2]);
  });
});

describe('definiciones', () => {
  it('quien pregunta qué es algo recibe primero dónde se define', async () => {
    const base = abrirBase(':memory:');
    guardarCatecismo(base, FUENTE, [
      numeral(1, 'El jardín, el jardín y otra vez el jardín: todos hablan del jardín.'),
      numeral(2, 'El jardín secreto es un lugar apartado.'),
      numeral(3, 'Los jardines son lugares donde se cultivan flores.'),
      numeral(4, 'La fuente está en el jardín.'),
    ]);
    const catecismo = repositorioCatecismo(base);
    // El término a secas va antes que una clase suya; el que solo lo nombra no define nada.
    expect(definicionesDe('¿Qué es un jardín?', catecismo)).toEqual([3, 2]);
    expect(definicionesDe('¿Por qué hay un jardín?', catecismo)).toEqual([]);
  });
});

describe('índice', () => {
  it('se interrumpe, continúa y solo recalcula lo que cambió', async () => {
    const { base, indexador } = preparar();
    expect(indexador.estado(MODELO)).toMatchObject({ hechos: 0, total: 5, enMarcha: false });
    const marcha = indexador.iniciar(MODELO);
    expect(indexador.estado(MODELO).enMarcha).toBe(true);
    indexador.detener();
    await marcha;
    const { hechos } = indexador.estado(MODELO);
    expect(hechos).toBeLessThan(5);

    await indexador.iniciar(MODELO);
    expect(indexador.estado(MODELO)).toMatchObject({ hechos: 5, fallo: false });

    guardarCatecismo(base, FUENTE, [numeral(1, 'Texto corregido.'), ...NUMERALES.slice(1)]);
    vectorizados = [];
    await indexador.iniciar(MODELO);
    expect(vectorizados).toEqual(['title: Título de prueba | text: Texto corregido.']);
  });

  it('anota el fallo sin perder lo hecho', async () => {
    const { indexador } = preparar();
    caido = true;
    await expect(indexador.iniciar(MODELO)).rejects.toThrow();
    expect(indexador.estado(MODELO)).toMatchObject({ fallo: true, enMarcha: false });
  });
});
