import { type FormEvent, useId, useState } from 'react';
import type { AnotacionAstete, RangoAstete } from '../../dominio/anotacion-astete.ts';
import { cambiarAnotacionAstete, crearAnotacionAstete } from '../cuaderno.ts';

interface Props {
  rango: RangoAstete;
  cita: string;
  anotacion?: AnotacionAstete;
  alTerminar(): void;
  alCancelar?(): void;
}

/** Guarda solo el comentario y su ancla; el texto histórico queda en la fuente pública. */
export function FormularioAnotacionAstete({
  rango,
  cita,
  anotacion,
  alTerminar,
  alCancelar,
}: Props) {
  const campo = useId();
  const [texto, setTexto] = useState(anotacion?.texto ?? '');
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState('');

  const guardar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (!anotacion && !texto.trim()) {
      setAviso('Escribe un comentario. Para solo subrayar, usa la acción de subrayado.');
      return;
    }
    setGuardando(true);
    setAviso('');
    const guardado = anotacion
      ? await cambiarAnotacionAstete(anotacion.id, texto)
      : await crearAnotacionAstete({ ...rango, cita, texto: texto.trim() });
    setGuardando(false);
    if (!guardado) {
      setAviso('No se pudo guardar. Tu texto sigue aquí: inténtalo de nuevo.');
      return;
    }
    alTerminar();
  };

  return (
    <form className="formulario-apunte" onSubmit={(evento) => void guardar(evento)}>
      <label htmlFor={campo}>Tu comentario</label>
      <textarea
        id={campo}
        rows={4}
        value={texto}
        maxLength={10_000}
        onChange={(evento) => setTexto(evento.target.value)}
      />
      {aviso && <p role="alert">{aviso}</p>}
      <div className="opciones">
        <button type="submit" className="principal" disabled={guardando}>
          {guardando ? 'Guardando…' : anotacion ? 'Guardar' : 'Guardar comentario'}
        </button>
        {alCancelar && (
          <button type="button" onClick={alCancelar}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
