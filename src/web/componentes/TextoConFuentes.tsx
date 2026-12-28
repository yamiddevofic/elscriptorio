import { Link } from 'react-router';
import { type Complemento, ETIQUETAS } from '../fuentes.ts';

/** Cada etiqueta de la respuesta lleva a su fuente: un documento oficial o una nota propia. */
export function TextoConFuentes({
  texto,
  complementos,
}: {
  texto: string;
  complementos: Complemento[];
}) {
  if (!complementos.length) return texto;
  return texto.split(ETIQUETAS).map((parte, i) => {
    const fuente = complementos.find((c) => parte === `[${c.etiqueta}]`);
    if (!fuente) return parte;
    const comunes = { title: fuente.nombre, 'aria-label': `${parte}, ${fuente.nombre}` };
    return fuente.ruta ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: una etiqueta puede repetirse en el párrafo.
      <Link key={i} to={fuente.ruta} viewTransition {...comunes}>
        {parte}
      </Link>
    ) : (
      // biome-ignore lint/suspicious/noArrayIndexKey: ídem.
      <a key={i} href={fuente.url ?? undefined} target="_blank" rel="noreferrer" {...comunes}>
        {parte}
      </a>
    );
  });
}
