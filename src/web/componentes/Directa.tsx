import { tramo } from '../../dominio/cita.ts';
import type { Hallazgo } from '../orientacion.ts';
import { colorDeParte, lugarDe as tituloDe } from './Numeral.tsx';

/** Dónde se lee entero lo que responde. */
export const rutaDe = ({ numeral, hasta }: Pick<Hallazgo, 'numeral' | 'hasta'>): string =>
  numeral?.antiguo?.ruta ??
  `/catecismo/${tramo(numeral?.numero ?? 1, Math.max(hasta, numeral?.numero ?? 1))}`;

/** Si esa ruta lleva a algo que ya se está mostrando. */
export function yaMostrada(hallazgo: Pick<Hallazgo, 'numeral' | 'hasta'>, ruta: string): boolean {
  const { numeral, hasta } = hallazgo;
  if (!numeral) return false;
  const numero = Number(/^\/catecismo\/(\d+)$/.exec(ruta)?.[1]);
  if (!numeral.antiguo && numero >= numeral.numero && numero <= Math.max(hasta, numeral.numero))
    return true;
  return ruta === rutaDe(hallazgo);
}

export const lugarDe = ({ numeral, hasta }: Hallazgo): string => {
  if (!numeral) return '';
  if (numeral.antiguo) return numeral.antiguo.libro;
  return hasta > numeral.numero
    ? `Numerales ${tramo(numeral.numero, hasta)}`
    : `Numeral ${numeral.numero}`;
};

/**
 * El texto que responde a lo escrito. Aparece por pasos: primero solo el lugar, cuando podría ser;
 * después sus palabras, cuando es casi seguro. Nunca dice que lo es sin serlo.
 */
export function Directa({
  hallazgo,
  vigente,
  alAbrir,
}: {
  hallazgo: Hallazgo;
  /** Si todavía corresponde a lo que hay escrito. */
  vigente: boolean;
  alAbrir: () => void;
}) {
  const { numeral, citas } = hallazgo;
  if (!numeral) return null;
  const segura = hallazgo.destino === 'texto';
  const varias = citas.length > 1 && new Set(citas.map((c) => c.numero)).size > 1;
  return (
    <button
      type="button"
      className="directa"
      data-segura={segura || undefined}
      data-anterior={!vigente || undefined}
      style={colorDeParte(numeral.antiguo ? 0 : numeral.parte)}
      onClick={alAbrir}
    >
      <span className="directa-lugar">
        {!segura && 'Quizá en '}
        <b>{segura ? lugarDe(hallazgo) : lugarDe(hallazgo).replace(/^N/, 'el n')}</b>
        <small>{tituloDe(numeral)}</small>
      </span>
      <span className="directa-texto" aria-hidden={!segura || undefined}>
        <span>
          {citas.map((c, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: un numeral puede dar dos frases.
            <q key={i}>
              {c.texto}
              {varias && <sup>{c.numero}</sup>}
            </q>
          ))}
        </span>
      </span>
    </button>
  );
}
