import type { ConComplementos } from '../fuentes.ts';

const TIPOS: Record<string, string> = {
  constitucion: 'Constitución',
  directorio: 'Directorio',
  carta: 'Carta',
  catequesis: 'Catequesis',
};

/** Los documentos de la Biblioteca que acompañan a una respuesta: consultados o por leer. */
export function DocumentosRelacionados({ turno }: { turno: ConComplementos }) {
  const { documentos, documentosConsultados: consultados } = turno;
  if (!documentos?.length) return null;
  return (
    <details className="contexto">
      <summary>
        {consultados ? 'Fuentes oficiales complementarias' : 'Lecturas oficiales relacionadas'}
      </summary>
      <ul className="documentos-relacionados">
        {documentos.map((d) => (
          <li key={d.etiqueta}>
            <a href={d.url} target="_blank" rel="noreferrer">
              {consultados && `[${d.etiqueta}] `}
              {d.titulo}
            </a>
            <small>
              {TIPOS[d.tipo] ?? d.tipo} · {d.institucion} · {d.referencia} · abre en otra pestaña
            </small>
          </li>
        ))}
      </ul>
    </details>
  );
}
