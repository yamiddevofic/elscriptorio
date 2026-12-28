import { type Numeral, RESUMEN, type RepositorioCatecismo } from '../dominio/catecismo.ts';
import { textoCompleto } from '../dominio/cita.ts';
import type { DatosTermino } from '../dominio/diccionario.ts';
import { conEquivalentes } from '../dominio/equivalencias.ts';
import { terminoDefinido } from '../dominio/intencion.ts';
import { sinTildes } from '../dominio/palabras.ts';
import type { AlmacenDeVectores } from '../persistencia/vectores.ts';
import { producto, type Vectorizador } from './vectorizador.ts';

export interface Buscador {
  buscar(consulta: string, limite: number): Promise<Numeral[]>;
  /** Numerales de otros lugares del libro que hablan de lo mismo. No consulta al modelo. */
  relacionados(numero: number, limite: number): Numeral[];
  /** Lo más parecido por significado y cuánto, de 0 a 1. Nulo si no se puede buscar así. */
  cercano(consulta: string): Promise<{ numero: number; parecido: number } | null>;
  /** El vector del numeral, para compararlo con otros contenidos. */
  vectorDe(numero: number): Float32Array | null;
}

const CANDIDATOS = 30;
/**
 * Por debajo, el parecido no dice nada: «receta de arepas» se queda en 0,17 y la pregunta con
 * respuesta que menos se parece a su numeral, en 0,39.
 */
const PARECIDO_MINIMO = 0.3;
/** Constante habitual de la fusión por posición: suaviza la ventaja del primer puesto. */
const SUAVIZADO = 60;
/** Los vecinos se leen de corrido: relacionar un numeral con el siguiente no aporta nada. */
const VECINDAD = 5;

/** Una definición vale más que salir alto por palabras y por significado a la vez. */
const PESO_DEFINICION = 2.5;
/** Nombrar un término no es preguntar por él: su definición solo acompaña. */
const PESO_NOMBRADO = 1;
const MAX_DEFINICIONES = 4;
/** En «¿es pecado faltar a misa?» ayudan las definiciones de los dos; de una lista, ninguna. */
const MAX_NOMBRADOS = 3;

/** Suma 1/(60 + puesto) de cada lista, por su peso: gana lo que sale alto en varias. */
export function fusionar(listas: number[][], limite: number, pesos: number[] = []): number[] {
  const puntos = new Map<number, number>();
  listas.forEach((lista, l) => {
    lista.forEach((numero, i) => {
      const suma = (pesos[l] ?? 1) / (SUAVIZADO + i + 1);
      puntos.set(numero, (puntos.get(numero) ?? 0) + suma);
    });
  });
  return [...puntos]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limite)
    .map(([numero]) => numero);
}

const literal = (texto: string) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Los numerales que dicen qué es algo: «La oración es la elevación del alma a Dios». Contar
 * palabras no los encuentra, porque «oración» sale en cientos y los que más la repiten no la definen.
 */
export function definicionesDe(
  consulta: string,
  catecismo: Pick<RepositorioCatecismo, 'buscar' | 'total'>,
): number[] {
  const termino = terminoDefinido(consulta);
  if (!termino) return [];
  // Se pregunta por «un sacramento» y el libro define «los sacramentos».
  const cosa = sinTildes(termino)
    .split(/\s+/)
    .map((p) =>
      p.length > 4 ? `${literal(p.replace(/(?:(?<=[^aeiou])es|s)$/, ''))}(?:e?s)?` : literal(p),
    )
    .join('\\s+');
  // «La oración cristiana es» define la oración; «la oración de petición es», otra cosa.
  const define = new RegExp(
    `(?:^|[.:;!?»”"“«\\n]\\s*)(?:(?:el|la|los|las|un|una)\\s+)?${cosa}(\\s+(?!de\\b|del\\b|y\\b|que\\b|no\\b|se\\b)\\p{L}+)?\\s*,?\\s+(?:es|son|significan?|consiste|designa)\\s+(?!tambien\\b|asi\\b|por\\b|en\\b)`,
    'u',
  );
  const titula = new RegExp(
    `^#.*\\b(?:que|quien) (?:es|son) (?:(?:el|la|los|las)\\s+)?${cosa}\\b`,
    'mu',
  );
  return catecismo
    .buscar(termino, catecismo.total())
    .flatMap((n) => {
      const texto = sinTildes(textoCompleto(n));
      const hallada = define.exec(texto);
      const lugar = hallada?.index ?? -1;
      const puntos =
        (titula.test(sinTildes(n.previo ?? '')) ? 4 : 0) +
        (hallada ? 1 : 0) +
        // El término a secas, antes que una clase suya: «la oración» y no «la oración contemplativa».
        (hallada && !hallada[1] ? 2 : 0) +
        (lugar === 0 || sinTildes(n.texto).search(define) === 0 ? 2 : 0) +
        (lugar >= 0 && n.epigrafe === RESUMEN ? 1 : 0);
      return puntos > 0 ? [{ numero: n.numero, puntos }] : [];
    })
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, MAX_DEFINICIONES)
    .map((n) => n.numero);
}

/** Busca por palabras y, si el índice está completo, también por significado. */
export function crearBuscador(
  catecismo: RepositorioCatecismo,
  vectores: AlmacenDeVectores,
  vectorizador: Vectorizador,
  /** Los términos del diccionario que nombra una consulta. */
  nombrados: (consulta: string) => Pick<DatosTermino, 'numerales'>[] = () => [],
): Buscador {
  let memoria: { modelo: string; filas: ReturnType<AlmacenDeVectores['todos']> } | null = null;

  const filas = () => {
    const modelo = vectorizador.modelo();
    if (!modelo) return [];
    if (memoria?.modelo === modelo) return memoria.filas;
    // A medias favorecería a los primeros numerales: se espera a tenerlos todos.
    const total = catecismo.total();
    if (total === 0 || vectores.contar(modelo) < total) return [];
    memoria = { modelo, filas: vectores.todos(modelo) };
    return memoria.filas;
  };

  const cercanos = (v: Float32Array, limite: number, vale = (_: number) => true) =>
    filas()
      .filter((f) => vale(f.numero))
      .map((f) => ({ numero: f.numero, parecido: producto(v, f.valores) }))
      .sort((a, b) => b.parecido - a.parecido)
      .slice(0, limite);

  const porSignificado = async (consulta: string): Promise<number[]> => {
    if (filas().length === 0) return [];
    const v = await vectorizador.consulta(consulta);
    return v
      ? cercanos(v, CANDIDATOS)
          .filter((c) => c.parecido >= PARECIDO_MINIMO)
          .map((c) => c.numero)
      : [];
  };

  const vectorDe = (numero: number) => filas().find((f) => f.numero === numero)?.valores ?? null;

  return {
    vectorDe,
    async cercano(consulta) {
      if (filas().length === 0) return null;
      const v = await vectorizador.consulta(consulta);
      return (v && cercanos(v, 1)[0]) ?? null;
    },
    async buscar(consulta, limite) {
      // El significado se busca con lo que escribió la persona; las palabras, también con las del libro.
      const ampliada = conEquivalentes(consulta);
      const palabras = catecismo.buscar(ampliada, Math.max(limite, CANDIDATOS));
      const significado = await porSignificado(consulta);
      const terminos = nombrados(ampliada).slice(0, MAX_NOMBRADOS);
      const definiciones = [
        // Lo que se eligió a mano como definición, antes que lo que parece serlo.
        ...(terminoDefinido(consulta) ? terminos.flatMap((t) => t.numerales) : []),
        ...definicionesDe(consulta, catecismo),
      ].filter((n, i, todos) => todos.indexOf(n) === i);
      const tratados = terminos.flatMap((t) => t.numerales.slice(0, 1));
      if (significado.length + definiciones.length + tratados.length === 0)
        return palabras.slice(0, limite);
      const orden = fusionar(
        [palabras.map((n) => n.numero), significado, definiciones, tratados],
        limite,
        [1, 1, PESO_DEFINICION, PESO_NOMBRADO],
      );
      return orden.flatMap((numero) => catecismo.numeral(numero) ?? []);
    },
    relacionados(numero, limite) {
      const numeral = catecismo.numeral(numero);
      if (!numeral) return [];
      const lejano = (n: number) => Math.abs(n - numero) > VECINDAD;
      const v = vectorDe(numero);
      if (v) return cercanos(v, limite, lejano).flatMap((c) => catecismo.numeral(c.numero) ?? []);
      const tema = numeral.epigrafe && numeral.epigrafe !== RESUMEN ? numeral.epigrafe : '';
      return catecismo
        .buscar(`${tema} ${numeral.titulo}`, limite + 2 * VECINDAD)
        .filter((n) => lejano(n.numero))
        .slice(0, limite);
    },
  };
}
