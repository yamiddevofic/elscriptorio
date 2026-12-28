import type { Buscador } from '../src/conocimiento/buscador.ts';
import { crearOrientador, type Orientador } from '../src/conocimiento/orientador.ts';
import type { Fuente, Numeral, RepositorioCatecismo } from '../src/dominio/catecismo.ts';

/** Textos inventados: las pruebas no copian el Catecismo ni dependen de él. */
export const FUENTE: Fuente = {
  slug: 'catecismo',
  titulo: 'Catecismo de prueba',
  edicion: 'Edición de prueba',
  institucion: 'Institución de prueba',
  autoridad: 'magisterio',
  derechos: 'privado',
  url: 'https://ejemplo.test/',
  huella: 'a'.repeat(64),
};

export const numeral = (
  numero: number,
  texto: string,
  epigrafe: string | null = null,
): Numeral => ({
  numero,
  parte: 2,
  titulo: 'Título de prueba',
  epigrafe,
  previo: null,
  texto,
  pagina: null,
});

export const NUMERALES: Numeral[] = [
  numeral(1, 'El jardín tiene una fuente antigua.'),
  numeral(2, 'La canción se aprende de memoria.', 'La música'),
  numeral(3, 'En el jardín se escucha una canción.\nSegundo párrafo del jardín.'),
  numeral(4, 'Los jardineros riegan al amanecer.'),
  numeral(5, 'Nada que ver con lo demás.', 'El jardín'),
];

export async function reunir<T>(sucesos: AsyncIterable<T>): Promise<T[]> {
  const lista: T[] = [];
  for await (const s of sucesos) lista.push(s);
  return lista;
}

/** Un buscador solo por palabras, para lo que no prueba la búsqueda. */
export const buscadorSimple = (catecismo: RepositorioCatecismo): Buscador => ({
  buscar: async (consulta, limite) => catecismo.buscar(consulta, limite),
  relacionados: (numero) => catecismo.rango(numero + 1, numero + 1),
  vectorDe: () => null,
  cercano: async () => null,
});

/** Un orientador sin diccionario ni significado. */
export const orientadorSimple = (catecismo: RepositorioCatecismo): Orientador =>
  crearOrientador({
    catecismo,
    buscador: buscadorSimple(catecismo),
    diccionario: { nombrados: () => [], definicion: () => '' },
  });
