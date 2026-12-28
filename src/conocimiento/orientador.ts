import { type Numeral, RESUMEN, type RepositorioCatecismo } from '../dominio/catecismo.ts';
import {
  breve,
  type Cita,
  citasDe,
  estaEnPeligro,
  type TemaDelicado,
  temaDelicado,
} from '../dominio/delicados.ts';
import type { Termino } from '../dominio/diccionario.ts';
import { conEquivalentes, equivalentes } from '../dominio/equivalencias.ts';
import { fragmentoDe } from '../dominio/fragmento.ts';
import { asuntoDe, interpretar, numeralesNombrados, pideConversar } from '../dominio/intencion.ts';
import { llano, raicesPropias } from '../dominio/palabras.ts';
import type { Buscador } from './buscador.ts';
import type { Diccionario } from './diccionario.ts';
import type { PasajesAntiguos } from './pasajes-antiguos.ts';

/** Quién debe atender lo que se escribe en la barra. */
export interface Orientacion {
  /** Un texto que lo responde por sí solo, Antonio o la lista de resultados. */
  destino: 'texto' | 'antonio' | 'resultados';
  /** De 0 a 1, cuánto de seguro es que ese texto sea la respuesta. */
  certeza: number;
  /** Por dónde se abre el texto, y hasta dónde conviene leerlo. */
  numeral: Numeral | null;
  hasta: number;
  /** Las frases que responden, copiadas tal cual. */
  citas: Cita[];
}

export interface Orientador {
  /** Sin `aFondo` no se consulta ningún modelo: es lo que se puede decir mientras se escribe. */
  orientar(consulta: string, aFondo: boolean): Promise<Orientacion>;
  /** Falso solo si es casi seguro que el libro no habla de eso. */
  loTrata(consulta: string): Promise<boolean>;
}

/** Desde aquí se ofrece como respuesta. Se mide con `npm run evaluar:directas`. */
export const SEGURA = 0.8;
/** Desde aquí se deja ver que podría ser, sin afirmarlo. */
export const POSIBLE = 0.6;

const CERTEZA = {
  /** Se pide un numeral por su número. */
  nombrado: 1,
  /** Un tema delicado, con las frases que se eligieron para él. */
  tema: 0.97,
  /** Lo escrito es, entero, un término del diccionario con su numeral elegido a mano. */
  termino: 0.97,
  /** El libro antiguo hace esa misma pregunta. */
  mismaPregunta: 0.95,
};
/** Lo que suma que las palabras lleven al mismo epígrafe que el significado, según en qué puesto. */
const ACUERDO = { primero: 0.25, cerca: 0.15, ninguno: -0.15 };
const PUESTOS_CERCA = 3;
/** «Vida en otros planetas» se queda en 0,45; por encima de esto el tema está, dicho de otro modo. */
const PARECIDO_DE_TEMA = 0.5;

const mismoLugar = (a: Numeral, b: Numeral) =>
  a.numero === b.numero ||
  (a.titulo === b.titulo &&
    a.epigrafe === b.epigrafe &&
    a.epigrafe !== null &&
    a.epigrafe !== RESUMEN);

interface Dependencias {
  catecismo: Pick<RepositorioCatecismo, 'buscar' | 'numeral' | 'rango'>;
  buscador: Pick<Buscador, 'buscar' | 'cercano'>;
  diccionario: Pick<Diccionario, 'nombrados' | 'definicion'>;
  /** Donde se responde con un catecismo antiguo, solo cuenta ese libro. */
  antiguo?: Pick<PasajesAntiguos, 'mismaPregunta'> | null;
}

/** El término que ocupa todo el texto. «Fe y esperanza» nombra dos y no es ninguno. */
function terminoEntero(asunto: string, nombrados: Termino[]): Termino | null {
  const [termino, otro] = nombrados;
  if (!termino || otro || !termino.numerales[0]) return null;
  const largo = llano(asunto).split(' ').length;
  const cabe = [termino.termino, ...termino.formas].some(
    (nombre) => llano(nombre).split(' ').length === largo,
  );
  return cabe ? termino : null;
}

/**
 * Decide si un texto responde por sí solo a lo que se escribe o si le toca a Antonio. No redacta ni
 * interpreta nada: elige un numeral, y dice cuánto de seguro es. Ante la duda, no lo ofrece.
 */
export function crearOrientador(d: Dependencias): Orientador {
  const sin = (consulta: string): Orientacion => ({
    destino:
      interpretar(consulta).tipo === 'pregunta' || pideConversar(consulta)
        ? 'antonio'
        : 'resultados',
    certeza: 0,
    numeral: null,
    hasta: 0,
    citas: [],
  });

  const con = (
    consulta: string,
    numeral: Numeral,
    certeza: number,
    citas: Cita[] = [
      { numero: numeral.numero, texto: fragmentoDe(numeral.texto, conEquivalentes(consulta)) },
    ],
    hasta = numeral.numero,
  ): Orientacion => ({
    ...sin(consulta),
    ...(certeza >= SEGURA && { destino: 'texto' as const }),
    certeza,
    numeral,
    hasta,
    citas,
  });

  /** El tramo entero y sus frases: mostrar solo una parte sería enseñarlo a medias. */
  const conTema = (consulta: string, tema: TemaDelicado): Orientacion | null => {
    const numerales = d.catecismo.rango(tema.tramo.desde, tema.tramo.hasta);
    const citas = citasDe(tema, numerales);
    return citas && numerales[0]
      ? con(consulta, numerales[0], CERTEZA.tema, citas, tema.tramo.hasta)
      : null;
  };

  return {
    async orientar(consulta, aFondo) {
      if (estaEnPeligro(consulta)) return { ...sin(consulta), destino: 'antonio' };
      const cita = interpretar(consulta);
      if (d.antiguo) {
        const pasaje = pideConversar(consulta) ? null : d.antiguo.mismaPregunta(consulta);
        return pasaje ? con(consulta, pasaje, CERTEZA.mismaPregunta) : sin(consulta);
      }
      if (cita.tipo === 'numeral') {
        const numeral = d.catecismo.numeral(cita.desde);
        return numeral
          ? con(consulta, numeral, CERTEZA.nombrado, undefined, cita.hasta)
          : sin(consulta);
      }
      if (pideConversar(consulta) || numeralesNombrados(consulta).length > 0) return sin(consulta);

      const tema = temaDelicado(consulta);
      // Si la pregunta parte de un error, hay que aclararlo: un texto suelto no lo hace.
      if (tema?.aclaracion) return { ...sin(consulta), destino: 'antonio' };
      const delicado = tema && conTema(consulta, tema);
      if (delicado) return delicado;

      const asunto = asuntoDe(consulta);
      const termino = terminoEntero(asunto, d.diccionario.nombrados(asunto));
      const elegido = termino && d.catecismo.numeral(termino.numerales[0] ?? 0);
      if (elegido)
        return con(consulta, elegido, CERTEZA.termino, [
          { numero: elegido.numero, texto: breve(d.diccionario.definicion(termino)) },
        ]);

      if (!aFondo) return sin(consulta);
      const cercano = await d.buscador.cercano(consulta);
      const parecido = cercano && d.catecismo.numeral(cercano.numero);
      if (!parecido) return sin(consulta);
      const puesto = d.catecismo
        .buscar(conEquivalentes(consulta), PUESTOS_CERCA)
        .findIndex((n) => mismoLugar(n, parecido));
      const acuerdo = puesto === 0 ? ACUERDO.primero : puesto > 0 ? ACUERDO.cerca : ACUERDO.ninguno;
      const certeza = Math.min(0.96, Math.max(0, cercano.parecido + acuerdo));
      if (certeza < POSIBLE) return sin(consulta);
      // Dentro de ese epígrafe, el que la búsqueda entera pone delante.
      const mejores = await d.buscador.buscar(consulta, PUESTOS_CERCA);
      return con(consulta, mejores.find((n) => mismoLugar(n, parecido)) ?? parecido, certeza);
    },
    async loTrata(consulta) {
      if (d.antiguo || pideConversar(consulta) || equivalentes(consulta)) return true;
      // Una palabra que el libro no usa ni una vez, y que el diccionario tampoco conoce.
      const conocidas = new Set(
        d.diccionario
          .nombrados(consulta)
          .flatMap((t) => raicesPropias([t.termino, ...t.formas].join(' '))),
      );
      const ajena = raicesPropias(consulta).some(
        (r) => !conocidas.has(r) && d.catecismo.buscar(r, 1).length === 0,
      );
      if (!ajena) return true;
      const cercano = await d.buscador.cercano(consulta);
      return !cercano || cercano.parecido >= PARECIDO_DE_TEMA;
    },
  };
}
