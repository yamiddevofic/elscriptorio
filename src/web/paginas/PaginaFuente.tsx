import { Link, useParams } from 'react-router';
import { DOCUMENTOS } from '../../conocimiento/catalogo-fuentes.ts';
import { NoEncontrada } from './Avisos.tsx';

export function PaginaFuente() {
  const { id } = useParams();
  const documento = DOCUMENTOS.find((d) => d.id === id);
  if (!documento) return <NoEncontrada />;
  return (
    <article className="hoja">
      <title>{documento.titulo} · El Scriptorio</title>
      <p className="miga">
        <Link to="/biblioteca">Biblioteca</Link> / Fuentes oficiales
      </p>
      <h1>{documento.titulo}</h1>
      <p className="nota">{documento.institucion}</p>
      <p>Temas relacionados · {documento.temas.join(', ')}</p>
      <p>
        <a href={documento.url} target="_blank" rel="noreferrer">
          Leer el documento en la Santa Sede ↗
        </a>
      </p>
    </article>
  );
}
