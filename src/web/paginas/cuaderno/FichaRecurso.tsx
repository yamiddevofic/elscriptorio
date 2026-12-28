import { useEffect, useRef, useState } from 'react';
import { adjuntar } from '../../../dominio/adjunto.ts';
import { NOMBRE_AGENTE } from '../../../dominio/agente.ts';
import { Borrar } from '../../componentes/Borrar.tsx';
import { FormularioRecurso } from '../../componentes/FormularioRecurso.tsx';
import type { InvestigacionVista } from '../../investigaciones.ts';
import { preguntando } from '../../pasaje.ts';
import { detalleDe, type RecursoVista } from '../../recursos.ts';

interface Props {
  recurso: RecursoVista;
  investigaciones: InvestigacionVista[];
  /** Llega desde un enlace a este recurso: se abre y se pone a la vista. */
  destacar: boolean;
  alGuardar(): void;
  alBorrar(): void;
}

export function FichaRecurso({ recurso, investigaciones, destacar, alGuardar, alBorrar }: Props) {
  const [editando, setEditando] = useState(false);
  const detalle = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!destacar || !detalle.current) return;
    detalle.current.open = true;
    detalle.current.scrollIntoView({ block: 'nearest' });
  }, [destacar]);
  const { titulo, enlace, texto, investigacionId } = recurso;
  const origen = `Recurso «${titulo}»`;
  const investigacion = investigaciones.find((i) => i.id === investigacionId);

  return (
    <details className="recurso" ref={detalle}>
      <summary>
        <span>{titulo}</span>
        <small>{detalleDe(recurso)}</small>
      </summary>
      {editando ? (
        <FormularioRecurso
          recurso={recurso}
          investigaciones={investigaciones}
          alCancelar={() => setEditando(false)}
          alGuardar={() => {
            setEditando(false);
            alGuardar();
          }}
        />
      ) : (
        <>
          {enlace && (
            <p>
              <a href={enlace} target="_blank" rel="noreferrer">
                {new URL(enlace).hostname} ↗
              </a>
            </p>
          )}
          {texto ? (
            <p className="recurso-texto" data-origen={origen}>
              {texto}
            </p>
          ) : (
            <p className="nota">
              Añade un fragmento o un resumen para que {NOMBRE_AGENTE} lo tenga en cuenta.
            </p>
          )}
          {investigacion && <p className="nota">Para investigar: {investigacion.pregunta}</p>}
          <div className="acciones">
            <button
              type="button"
              className="enlace"
              aria-label={`Editar recurso: ${titulo}`}
              onClick={() => setEditando(true)}
            >
              Editar
            </button>
            {texto && (
              <button
                type="button"
                className="enlace"
                onClick={() => preguntando.poner(adjuntar(origen, texto))}
              >
                Preguntar a {NOMBRE_AGENTE}
              </button>
            )}
            <Borrar etiqueta={`Borrar recurso: ${titulo}`} alBorrar={alBorrar} />
          </div>
        </>
      )}
    </details>
  );
}
