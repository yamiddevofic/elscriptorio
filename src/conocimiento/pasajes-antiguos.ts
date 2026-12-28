import type { Numeral } from '../dominio/catecismo.ts';
import { raiz, terminos } from '../dominio/palabras.ts';
import { type CatecismoAntiguo, rutaAntigua } from './catecismos-antiguos.ts';

export type BloqueAntiguo = [tipo: 'titulo' | 'pregunta' | 'respuesta' | 'parrafo', texto: string];
export type ContenidoAntiguo = Record<string, BloqueAntiguo[]>;

/** Un catecismo antiguo repartido en pasajes que se buscan y se citan como los numerales (ADR-013). */
export interface PasajesAntiguos {
  total(): number;
  rango(desde: number, hasta: number): Numeral[];
  /** Los más pertinentes primero. */
  buscar(consulta: string, limite: number): Numeral[];
  /** El pasaje donde el libro hace la misma pregunta, si es también el más pertinente. */
  mismaPregunta(consulta: string): Numeral | null;
}

/** «Los Apóstoles.» no se entiende solo: se juntan preguntas seguidas hasta tener contexto. */
const PALABRAS_MINIMAS = 60;
/** Con menos que esto es una frase de enlace, como «Decid las obras de Misericordia». */
const PALABRAS_SUELTAS = 12;

const cuantas = (texto: string) => texto.split(/\s+/).length;

/** Agrupa los bloques sin tocar una letra: cada línea de un pasaje es un bloque del libro. */
function repartir(bloques: BloqueAntiguo[]) {
  const pasajes: { inicio: number; lineas: string[] }[] = [];
  let palabras = 0;
  bloques.forEach(([tipo, texto], i) => {
    const actual = pasajes.at(-1);
    const trasTitulo = bloques[i - 1]?.[0] === 'titulo';
    // Una respuesta nunca se separa de su pregunta, ni un título de lo que encabeza.
    const nuevo =
      !actual ||
      (tipo === 'titulo' && !trasTitulo && palabras >= PALABRAS_SUELTAS) ||
      (tipo !== 'respuesta' && !trasTitulo && palabras >= PALABRAS_MINIMAS);
    if (nuevo) {
      pasajes.push({ inicio: i, lineas: [texto] });
      palabras = cuantas(texto);
    } else {
      actual.lineas.push(texto);
      palabras += cuantas(texto);
    }
  });
  return pasajes.map(({ inicio, lineas }) => ({ inicio, texto: lineas.join('\n') }));
}

/**
 * Lleva una palabra sin tildes a una forma común a las dos ortografías: «Christo» y «Cristo»,
 * «muger» y «mujer», «haver» y «haber». Se aplica también a la consulta, así que no importa si el
 * resultado no es una palabra de verdad.
 */
export const comun = (palabra: string): string =>
  palabra
    .replace(/chr/g, 'cr')
    .replace(/chari/g, 'cari')
    .replace(/ph/g, 'f')
    .replace(/(?<!c)h/g, '')
    .replace(/qu(?=[ao])/g, 'cu')
    .replace(/v/g, 'b')
    .replace(/bapt/g, 'baut')
    .replace(/x(?=[aeiou])/g, 'j')
    .replace(/g(?=[ei])/g, 'j')
    .replace(/z(?=[ei])/g, 'c')
    .replace(/^sc/, 'c')
    .replace(/nct/g, 'nt')
    .replace(/y(?=[^aeiou])/g, 'i')
    .replace(/([^crl])\1/g, '$1');

/** Palabras de hoy y las que usa un catecismo del siglo XVIII para lo mismo. */
const EQUIVALENTES: Record<string, string> = {
  aborto: 'preñadas criaturas',
  bebe: 'niño bautismo',
  bebes: 'niños bautismo',
  creacion: 'criador crió',
  confesion: 'penitencia confesar',
  confesarse: 'penitencia confesar',
  diablo: 'demonio',
  eucaristia: 'comunión comulgar',
  casarse: 'matrimonio',
  casamiento: 'matrimonio',
  cielo: 'gloria',
  jesucristo: 'jesus cristo',
  mentir: 'mentira mentiras',
  misa: 'sacrificio altar',
  mundo: 'criador cielo tierra',
  reconciliacion: 'penitencia confesión',
  rezar: 'orar oración',
  robar: 'hurtar',
  robo: 'hurto hurtar',
  sexo: 'deshonestas castidad',
  suicidio: 'matan',
};
/** Cuando la palabra de hoy también está en el libro. Si no está, su equivalente ocupa su lugar. */
const PESO_EQUIVALENTE = 0.4;
/** «¿Cuántos…?» pide una lista. La palabra en sí no distingue nada: el libro la usa para todo. */
const INTERROGATIVAS = /^cuant[oa]s?$/;
/** Lo que se pregunta dice de qué trata un pasaje mejor que lo que se menciona al responder. */
const PESO_PREGUNTA = 3;
/**
 * Donde el libro define o enumera: «Qué cosa es el Bautismo?», «Los Sacramentos de la Santa Madre
 * Iglesia son siete». Se suma aparte porque en BM25 repetir una palabra deja pronto de contar.
 */
const PESO_DEFINICION = 1.5;
const PESO_LISTA_PEDIDA = 4;
const DEFINE = /\b(?:qu[eéè]|qui[eéè]n(?:es)?) (?:cosas? )?(?:es|son)\b.{0,60}\?$/iu;
const ENUMERA = /^L[oa]s [^.:?]{0,80}?\bson\b/u;
/**
 * Cuando el libro hace la misma pregunta: «¿Quién es Dios?» y «Quien es Dios nuestro Señor?». No
 * depende de lo rara que sea la palabra, porque las más importantes salen en todas partes.
 */
const PESO_MISMA_PREGUNTA = 8;
const PREGUNTA_QUE_ES =
  /\b(?:qu[eéè]|qui[eéè]n(?:es)?) (?:cosas? )?(?:es|son|significa) ([^?.:;]{2,80})/iu;
/** «La Santísima Trinidad quien es?»: el libro a veces pregunta al revés. */
const PREGUNTA_AL_REVES = /^([^?.:;,]{2,80}) (?:qu[eéè]|qui[eéè]n) es\?$/iu;
/** Constantes habituales de BM25. */
const K = 1.2;
const B = 0.6;

const raicesDe = (texto: string, maximo: number) =>
  terminos(texto, maximo).map((t) => raiz(comun(t)));

/** Las palabras de aquello por lo que se pregunta, o nada si no se pregunta qué o quién es algo. */
const definidoEn = (texto: string) => {
  const cosa = (PREGUNTA_AL_REVES.exec(texto) ?? PREGUNTA_QUE_ES.exec(texto))?.[1] ?? '';
  return new Set(raicesDe(cosa.replace(/jesu-christo/gi, 'jesucristo'), 12));
};

export function crearPasajesAntiguos(
  { id, autor, anio, secciones }: CatecismoAntiguo,
  contenido: ContenidoAntiguo,
): PasajesAntiguos {
  const pasajes = secciones
    .flatMap((s) => repartir(contenido[s.id] ?? []).map((p) => ({ ...p, seccion: s })))
    .map(
      ({ inicio, texto, seccion }, i): Numeral => ({
        numero: i + 1,
        parte: 0,
        titulo: seccion.titulo,
        epigrafe: null,
        previo: null,
        texto,
        pagina: null,
        antiguo: {
          libro: `${autor}, ${anio}`,
          ruta: `${rutaAntigua(id, seccion.id)}#p-${inicio}`,
        },
      }),
    );

  const titulos = new Set(
    Object.values(contenido).flatMap((b) =>
      b.flatMap(([tipo, t]) => (tipo === 'titulo' ? [t] : [])),
    ),
  );
  const fichas = pasajes.map((p) => {
    const veces = new Map<string, number>();
    const definidas = new Set<string>();
    const enumeradas = new Set<string>();
    const preguntas: Set<string>[] = [];
    let largo = 0;
    for (const linea of p.texto.split('\n')) {
      if (DEFINE.test(linea) || titulos.has(linea))
        for (const r of raicesDe(linea, 40)) definidas.add(r);
      for (const r of raicesDe(ENUMERA.exec(linea)?.[0] ?? '', 40)) enumeradas.add(r);
      if (DEFINE.test(linea)) preguntas.push(definidoEn(linea));
      const peso = linea.endsWith('?') ? PESO_PREGUNTA : 1;
      for (const palabra of linea.split(/[^\p{L}\p{N}]+/u))
        for (const r of raicesDe(palabra, 1)) {
          veces.set(r, (veces.get(r) ?? 0) + peso);
          largo += 1;
        }
    }
    return { p, veces, largo, definidas, enumeradas, preguntas };
  });
  const medio = fichas.reduce((suma, f) => suma + f.largo, 0) / (fichas.length || 1);
  const enCuantos = new Map<string, number>();
  for (const { veces } of fichas)
    for (const r of veces.keys()) enCuantos.set(r, (enCuantos.get(r) ?? 0) + 1);
  const rareza = (r: string) => {
    const n = enCuantos.get(r) ?? 0;
    return Math.log(1 + (fichas.length - n + 0.5) / (n + 0.5));
  };

  /** Qué parte de la pregunta del libro es lo que se busca; cero si le falta algo. */
  const coincidencia = (definido: Set<string>, suya: Set<string>) =>
    definido.size > 0 && [...definido].every((r) => suya.has(r)) ? definido.size / suya.size : 0;

  const libro: PasajesAntiguos = {
    total: () => pasajes.length,
    rango: (desde, hasta) => pasajes.slice(Math.max(0, desde - 1), Math.max(0, hasta)),
    mismaPregunta(consulta) {
      const definido = definidoEn(consulta);
      const [mejor] = libro.buscar(consulta, 1);
      const suya = fichas.find((f) => f.p === mejor)?.preguntas ?? [];
      return mejor && suya.some((p) => coincidencia(definido, p) >= 0.5) ? mejor : null;
    },
    buscar(consulta, limite) {
      const buscadas = new Map<string, number>();
      const todas = terminos(consulta);
      const utiles = todas.filter((t) => !INTERROGATIVAS.test(t));
      const palabras = utiles.length > 0 ? utiles : todas;
      const pideLista = utiles.length < todas.length;
      for (const t of palabras) {
        const peso = enCuantos.has(raiz(comun(t))) ? PESO_EQUIVALENTE : 1;
        for (const r of raicesDe(EQUIVALENTES[t] ?? '', 8)) buscadas.set(r, peso);
      }
      for (const t of palabras) buscadas.set(raiz(comun(t)), 1);
      const definido = definidoEn(consulta);
      return fichas
        .map(({ p, veces, largo, definidas, enumeradas, preguntas }) => {
          let puntos =
            PESO_MISMA_PREGUNTA * Math.max(0, ...preguntas.map((p) => coincidencia(definido, p)));
          for (const [r, peso] of buscadas) {
            const n = veces.get(r) ?? 0;
            const enTexto = (n * (K + 1)) / (n + K * (1 - B + (B * largo) / medio));
            const enLista = pideLista ? PESO_LISTA_PEDIDA : PESO_DEFINICION;
            const extra =
              (definidas.has(r) ? PESO_DEFINICION : 0) + (enumeradas.has(r) ? enLista : 0);
            if (n > 0) puntos += peso * rareza(r) * (enTexto + extra);
          }
          return { p, puntos };
        })
        .filter((f) => f.puntos > 0)
        .sort((a, b) => b.puntos - a.puntos || a.p.numero - b.p.numero)
        .slice(0, limite)
        .map((f) => f.p);
    },
  };
  return libro;
}
