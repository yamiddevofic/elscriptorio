import '../estilos/documentos.css';
import type { ComponentProps, CSSProperties } from 'react';
import { Link } from 'react-router';
import { anioDe, type DocumentoOficial } from '../../conocimiento/catalogo-fuentes.ts';
import { colorDeTema } from '../colores.ts';
import { coleccionDe } from '../estante.ts';

const TIPOS: Record<DocumentoOficial['tipo'], string> = {
  constitucion: 'Constitución conciliar',
  directorio: 'Directorio',
  carta: 'Carta apostólica',
  catequesis: 'Catequesis',
};

/**
 * La primera hoja de un documento, como se vería sobre la mesa. No imita sellos ni firmas: el original
 * es el de la Santa Sede, y adentro está el enlace.
 */
export function Documento({
  documento,
  ...resto
}: { documento: DocumentoOficial } & Omit<ComponentProps<typeof Link>, 'to'>) {
  const { id, titulo, institucion, tipo } = documento;
  const anio = anioDe(documento);
  return (
    <li
      className="documento"
      style={{ '--seccion': colorDeTema(coleccionDe(documento)) } as CSSProperties}
    >
      <Link to={`/biblioteca/fuentes/${id}`} viewTransition {...resto}>
        <small>{TIPOS[tipo]}</small>
        <strong>{titulo}</strong>
        <span className="documento-firma">
          {institucion}
          {anio && `, ${anio}`}
        </span>
      </Link>
    </li>
  );
}
