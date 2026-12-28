import { setTimeout as esperar } from 'node:timers/promises';
import type { Numeral } from '../dominio/catecismo.ts';
import { DIRECCION_OFICIAL } from '../dominio/cita.ts';
import { ERRATAS } from './erratas.ts';
import { reconocerTitulos, textoOficial } from './oficial.ts';
import { leerPagina } from './vaticano.ts';

/** Lee en la edición oficial el texto que una instalación pública no guarda (ADR-012). */
export interface Lector {
  /** Los mismos numerales con su texto. Omite los que no se pudieron leer a tiempo. */
  leer(numerales: Numeral[]): Promise<Numeral[]>;
}

/** La pausa que pide vatican.va en su robots.txt, entre una página y la siguiente. */
const PAUSA = 2000;
const ESPERA = 15_000;
/** Una consulta parecida enseguida no vuelve a pedir la página. Vive en memoria y caduca. */
const VIGENCIA = 60 * 60_000;
const MAX_PAGINAS = 24;
/** Con más páginas en cola, quien pregunta esperaría demasiado. */
const MAX_COLA = 10;

type Textos = Map<number, string>;

async function bajar(pagina: string): Promise<string> {
  const respuesta = await fetch(`${DIRECCION_OFICIAL}/${pagina}`, {
    signal: AbortSignal.timeout(ESPERA),
  });
  if (!respuesta.ok) throw new Error(`vatican.va respondió ${respuesta.status}.`);
  return new TextDecoder('windows-1252').decode(await respuesta.arrayBuffer());
}

export function crearLector(
  lugares: Pick<Numeral, 'titulo' | 'epigrafe'>[],
  { traer = bajar, pausa = PAUSA, espera = ESPERA, ahora = Date.now } = {},
): Lector {
  const esTitulo = reconocerTitulos(lugares);
  const memoria = new Map<string, { hasta: number; textos: Promise<Textos> }>();
  let turno: Promise<unknown> = Promise.resolve();
  let enCola = 0;

  const interpretar = (html: string, pagina: string): Textos =>
    new Map(
      leerPagina(html, pagina).map((oficial) => {
        const texto = textoOficial(oficial, esTitulo);
        const [errata, correccion] = ERRATAS[oficial.numero] ?? [];
        return [oficial.numero, errata ? texto.replace(errata, correccion ?? errata) : texto];
      }),
    );

  const textosDe = (pagina: string): Promise<Textos> => {
    const guardada = memoria.get(pagina);
    if (guardada && guardada.hasta > ahora()) return guardada.textos;
    if (enCola >= MAX_COLA) return Promise.reject(new Error('Hay demasiadas páginas en cola.'));
    enCola += 1;
    const inicio = turno;
    turno = inicio.then(() => esperar(pausa, undefined, { ref: false }));
    const textos = inicio
      .then(() => traer(pagina))
      .then((html) => interpretar(html, pagina))
      .finally(() => {
        enCola -= 1;
      });
    memoria.delete(pagina);
    memoria.set(pagina, { hasta: ahora() + VIGENCIA, textos });
    textos.catch(() => memoria.delete(pagina));
    const [antigua] = memoria.keys();
    if (memoria.size > MAX_PAGINAS && antigua) memoria.delete(antigua);
    return textos;
  };

  return {
    async leer(numerales) {
      const limite = esperar(espera, null, { ref: false });
      const leidos = await Promise.all(
        numerales.map(async (n) => {
          if (!n.pagina) return [];
          const textos = await Promise.race([textosDe(n.pagina), limite]).catch(() => null);
          const texto = textos?.get(n.numero);
          return texto ? [{ ...n, texto }] : [];
        }),
      );
      return leidos.flat();
    },
  };
}
