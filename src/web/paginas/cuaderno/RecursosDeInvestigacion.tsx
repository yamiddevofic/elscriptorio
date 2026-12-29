import { useRef, useState } from 'react';
import { EnlacesDeRecursos } from '../../componentes/EnlacesDeRecursos.tsx';
import { FormularioRecurso } from '../../componentes/FormularioRecurso.tsx';
import { useRecursos } from '../../recursos.ts';

/** Lo que se reunió para una investigación. Se añade aquí mismo, sin perder lo que se escribe. */
export function RecursosDeInvestigacion({ investigacionId }: { investigacionId: number }) {
  const { recursos = [], reintentar } = useRecursos();
  const suyos = recursos.filter((r) => r.investigacionId === investigacionId);
  const [guardado, setGuardado] = useState(false);
  const nuevo = useRef<HTMLDetailsElement>(null);
  return (
    <div className="investigacion-recursos">
      <h3>Recursos</h3>
      {suyos.length > 0 && <EnlacesDeRecursos recursos={suyos} />}
      <details ref={nuevo} onToggle={(e) => e.currentTarget.open && setGuardado(false)}>
        <summary>Añadir un recurso</summary>
        <FormularioRecurso
          investigacionId={investigacionId}
          alGuardar={() => {
            if (nuevo.current) nuevo.current.open = false;
            setGuardado(true);
            void reintentar();
          }}
        />
      </details>
      <p role="status" className="nota">
        {guardado && 'Recurso guardado.'}
      </p>
    </div>
  );
}
