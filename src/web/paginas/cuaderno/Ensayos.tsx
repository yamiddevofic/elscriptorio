import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQuery } from 'urql';
import { sinMarcas } from '../../../dominio/escrito.ts';
import { Cargando } from '../../componentes/Estados.tsx';
import { ENSAYOS } from '../../consultas-cuaderno.ts';
import { diaDe } from '../../fechas.ts';
import { crearEnsayo, cuerpoDe, PLANTILLAS } from './ensayos.ts';

export function Ensayos() {
  const [{ data, fetching }] = useQuery({ query: ENSAYOS, requestPolicy: 'cache-and-network' });
  const [fallo, setFallo] = useState(false);
  const navegar = useNavigate();
  const crear = async (titulo: string, partes: string[]) => {
    const id = await crearEnsayo(titulo, cuerpoDe(partes));
    if (id) navegar(`/cuaderno/ensayos/${id}`);
    else setFallo(true);
  };
  if (!data && fetching) return <Cargando texto="Buscando tus ensayos…" />;

  return (
    <section aria-labelledby="apartado">
      <title>Ensayos · El Scriptorio</title>
      <h2 id="apartado">Ensayos</h2>
      <p>Escribe con el Catecismo, tus apuntes y tus recursos al lado. Empieza uno nuevo:</p>
      <div className="opciones">
        {PLANTILLAS.map(({ nombre, titulo, partes }) => (
          <button key={nombre} type="button" onClick={() => crear(titulo, partes)}>
            {nombre}
          </button>
        ))}
      </div>
      {fallo && <p role="alert">No se pudo crear el ensayo. Inténtalo de nuevo.</p>}
      <ul className="fichas">
        {data?.ensayos.map(({ id, titulo, cuerpo, actualizado }) => (
          <li key={id}>
            <p className="ficha-origen">
              <Link to={`/cuaderno/ensayos/${id}`}>{titulo}</Link>
              <time dateTime={actualizado}>{diaDe(actualizado)}</time>
            </p>
            <p className="ficha-resumen">{sinMarcas(cuerpo).replace(/\s+/g, ' ').slice(0, 200)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
