import { type CatecismoAntiguo, rutaAntigua } from '../conocimiento/catecismos-antiguos.ts';
import { tramo } from '../dominio/cita.ts';
import { MAX_RANGO } from '../dominio/intencion.ts';
import { type Capitulo, INDICE } from './indice.ts';

/** Un renglón del índice impreso en el libro: al tocarlo se abre ese lugar. */
export interface Entrada {
  titulo: string;
  detalle: string;
  ruta: string;
}

/** Dos páginas enfrentadas: a la izquierda, dónde se está; a la derecha, adónde se puede ir. */
export interface Pliego {
  parte: 0 | 1 | 2 | 3 | 4;
  rotulo: string;
  titulo: string;
  entradas: Entrada[];
}

export interface LibroDeLaMesa {
  titulo: string;
  ruta: string;
  pliegos: Pliego[];
}

const ORDINALES = ['', 'Primera parte', 'Segunda parte', 'Tercera parte', 'Cuarta parte'];
/** Los renglones que caben en una página sin apretarla. */
const POR_PAGINA = 5;

const rutaDe = ({ desde, hasta }: Pick<Capitulo, 'desde' | 'hasta'>) =>
  `/catecismo/${tramo(desde, Math.min(hasta, desde + MAX_RANGO - 1))}`;

const DEL_CATECISMO: LibroDeLaMesa = {
  titulo: 'Catecismo de la Iglesia Católica',
  ruta: '/catecismo',
  pliegos: [
    {
      parte: 0,
      rotulo: '',
      titulo: 'Catecismo de la Iglesia Católica',
      entradas: INDICE.map(({ titulo, capitulos }) => {
        const desde = capitulos[0]?.desde ?? 1;
        const hasta = capitulos.at(-1)?.hasta ?? desde;
        return {
          titulo,
          detalle: tramo(desde, hasta),
          ruta: rutaDe({ desde, hasta }),
        };
      }),
    },
    ...INDICE.map(
      ({ parte, titulo, capitulos }): Pliego => ({
        parte,
        rotulo: ORDINALES[parte] ?? '',
        titulo,
        entradas: capitulos.map((c) => ({
          titulo: c.titulo,
          detalle: tramo(c.desde, c.hasta),
          ruta: rutaDe(c),
        })),
      }),
    ),
  ],
};

/** El índice del libro que está abierto sobre la mesa: el Catecismo o, en público, uno antiguo. */
export function libroDeLaMesa(antiguo: CatecismoAntiguo | null): LibroDeLaMesa {
  if (!antiguo) return DEL_CATECISMO;
  const entradas = antiguo.secciones.map((s) => ({
    titulo: s.titulo,
    detalle: '',
    ruta: rutaAntigua(antiguo.id, s.id),
  }));
  const pliegos: Pliego[] = [];
  for (let i = 0; i < entradas.length; i += POR_PAGINA)
    pliegos.push({
      parte: 0,
      rotulo: `${antiguo.autor}, ${antiguo.anio}`,
      titulo: antiguo.titulo,
      entradas: entradas.slice(i, i + POR_PAGINA),
    });
  return { titulo: antiguo.titulo, ruta: rutaAntigua(antiguo.id), pliegos };
}
