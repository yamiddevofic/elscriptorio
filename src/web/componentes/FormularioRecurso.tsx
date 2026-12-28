import '../estilos/recursos.css';
import { type SubmitEvent, useId, useState } from 'react';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';
import type { Investigacion } from '../../dominio/investigacion.ts';
import { type DatosRecurso, TIPOS_RECURSO, type TipoRecurso } from '../../dominio/recurso.ts';
import { guardarRecurso, NOMBRES_TIPO, type RecursoVista } from '../recursos.ts';

interface Props {
  /** El que se edita; sin él se crea uno nuevo. */
  recurso?: RecursoVista;
  /** Fija la investigación: se añade desde ella. */
  investigacionId?: number;
  /** Para elegir la investigación, si no está fija. */
  investigaciones?: Pick<Investigacion, 'id' | 'pregunta'>[];
  alGuardar(): void;
  alCancelar?(): void;
}

const enBlanco = (investigacionId: number | null): DatosRecurso => ({
  tipo: 'libro',
  titulo: '',
  autor: '',
  enlace: null,
  texto: '',
  investigacionId,
});

/** Añade o edita un recurso propio. */
export function FormularioRecurso({
  recurso,
  investigacionId,
  investigaciones = [],
  alGuardar,
  alCancelar,
}: Props) {
  const [datos, setDatos] = useState<DatosRecurso>(() => {
    if (!recurso) return enBlanco(investigacionId ?? null);
    const { tipo, titulo, autor, enlace, texto, investigacionId: suya } = recurso;
    return { tipo, titulo, autor, enlace, texto, investigacionId: suya };
  });
  const [fallo, setFallo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const ayuda = useId();
  const poner = (cambio: Partial<DatosRecurso>) => setDatos((d) => ({ ...d, ...cambio }));

  const guardar = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (guardando) return;
    setGuardando(true);
    const motivo = await guardarRecurso(datos, recurso?.id);
    setGuardando(false);
    setFallo(motivo ?? '');
    if (motivo) return;
    if (!recurso) setDatos(enBlanco(investigacionId ?? null));
    alGuardar();
  };

  return (
    <form className="formulario-recurso" onSubmit={guardar}>
      <label className="ancho">
        Título
        <input
          required
          maxLength={200}
          value={datos.titulo}
          onChange={(e) => poner({ titulo: e.target.value })}
        />
      </label>
      <label>
        Tipo
        <select value={datos.tipo} onChange={(e) => poner({ tipo: e.target.value as TipoRecurso })}>
          {TIPOS_RECURSO.map((t) => (
            <option key={t} value={t}>
              {NOMBRES_TIPO[t]}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>
          Autor <small>(opcional)</small>
        </span>
        <input
          maxLength={200}
          value={datos.autor}
          onChange={(e) => poner({ autor: e.target.value })}
        />
      </label>
      <label className="ancho">
        <span>
          Enlace <small>(opcional)</small>
        </span>
        <input
          type="text"
          inputMode="url"
          maxLength={2000}
          value={datos.enlace ?? ''}
          onChange={(e) => poner({ enlace: e.target.value || null })}
        />
      </label>
      <label className="ancho">
        <span>
          Fragmento o resumen <small>(opcional)</small>
        </span>
        <textarea
          rows={5}
          maxLength={10_000}
          aria-describedby={ayuda}
          value={datos.texto}
          onChange={(e) => poner({ texto: e.target.value })}
        />
      </label>
      <p className="nota ancho" id={ayuda}>
        {NOMBRE_AGENTE} no abre el enlace: solo puede leer y citar lo que escribas aquí.
      </p>
      {investigaciones.length > 0 && (
        <label className="ancho">
          <span>
            Investigación <small>(opcional)</small>
          </span>
          <select
            value={datos.investigacionId ?? ''}
            onChange={(e) =>
              poner({ investigacionId: e.target.value ? Number(e.target.value) : null })
            }
          >
            <option value="">Ninguna</option>
            {investigaciones.map((i) => (
              <option key={i.id} value={i.id}>
                {i.pregunta}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="acciones ancho">
        <button type="submit" disabled={guardando || !datos.titulo.trim()}>
          {recurso ? 'Guardar cambios' : 'Guardar recurso'}
        </button>
        {alCancelar && (
          <button type="button" className="enlace" onClick={alCancelar}>
            Cancelar
          </button>
        )}
      </div>
      {fallo && (
        <p role="alert" className="ancho">
          {fallo}
        </p>
      )}
    </form>
  );
}
