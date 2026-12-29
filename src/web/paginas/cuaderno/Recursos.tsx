import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery } from 'urql';
import { NOMBRE_AGENTE } from '../../../dominio/agente.ts';
import { Cargando, FalloDeCarga } from '../../componentes/Estados.tsx';
import { FormularioRecurso } from '../../componentes/FormularioRecurso.tsx';
import { INVESTIGACIONES } from '../../investigaciones.ts';
import { borrarRecurso, useRecursos } from '../../recursos.ts';
import { FichaRecurso } from './FichaRecurso.tsx';

/** Los recursos propios de la Biblioteca: añadir, editar y borrar. */
export function Recursos() {
  const { recursos, fallo, reintentar } = useRecursos();
  const [{ data }] = useQuery({ query: INVESTIGACIONES, requestPolicy: 'cache-and-network' });
  const investigaciones = data?.investigaciones ?? [];
  const [busqueda] = useSearchParams();
  const [aviso, setAviso] = useState('');
  const nuevo = useRef<HTMLDetailsElement>(null);

  const borrar = async (id: number) => {
    const borrado = await borrarRecurso(id);
    if (borrado) void reintentar();
    setAviso(borrado ? 'Recurso borrado.' : 'No se pudo borrar.');
  };

  return (
    <div className="hoja recursos">
      <title>Tus recursos · El Scriptorio</title>
      <p className="miga">
        <Link to="/biblioteca" viewTransition>
          Biblioteca
        </Link>
      </p>
      <h1>Tus recursos</h1>
      <p className="entrada">
        Aquí va lo que te acompaña en el estudio. Guarda un fragmento o un resumen y {NOMBRE_AGENTE}{' '}
        podrá citarlo cuando venga al caso: siempre como tuyo, y con el Catecismo como fuente de
        verdad.
      </p>
      <details className="recurso recurso-nuevo" ref={nuevo}>
        <summary>Añadir un recurso</summary>
        <FormularioRecurso
          investigaciones={investigaciones}
          alGuardar={() => {
            if (nuevo.current) nuevo.current.open = false;
            setAviso('Recurso guardado.');
            void reintentar();
          }}
        />
      </details>
      <p role="status" className="nota">
        {aviso}
      </p>
      {fallo && <FalloDeCarga alReintentar={reintentar} />}
      {!recursos && !fallo && <Cargando texto="Abriendo tus recursos…" />}
      {recursos?.length === 0 && (
        <p>Todavía no has guardado ninguno. ¿Qué estás leyendo por estos días?</p>
      )}
      {recursos?.map((r) => (
        <FichaRecurso
          key={r.id}
          recurso={r}
          investigaciones={investigaciones}
          destacar={busqueda.get('ver') === `${r.id}`}
          alGuardar={() => {
            setAviso('Cambios guardados.');
            void reintentar();
          }}
          alBorrar={() => borrar(r.id)}
        />
      ))}
    </div>
  );
}
