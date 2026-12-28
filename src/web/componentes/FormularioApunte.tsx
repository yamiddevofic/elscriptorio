import { type FormEvent, useId, useState } from 'react';
import type { ApunteVista } from '../consultas-cuaderno.ts';
import { apuntar, cambiarApunte, cambiarImagenes } from '../cuaderno.ts';
import { useAdjuntas } from '../imagenes.ts';
import { Adjuntar, alPegarImagen } from './Imagenes.tsx';

interface Props {
  /** El que se cambia; sin él se crea uno nuevo. */
  apunte?: ApunteVista | undefined;
  /** De qué pasaje habla uno nuevo. Sin él es una nota suelta. */
  lugar?: Pick<ApunteVista, 'numero' | 'cita' | 'inicio'>;
  rotulo: string;
  /** Con guía, el rótulo no se ve: el campo ya dice para qué es. */
  guia?: string;
  alTerminar?(): void;
  alCancelar?(): void;
}

/** Escribir un apunte, nuevo o ya guardado, con sus imágenes. */
export function FormularioApunte({ apunte, lugar, rotulo, guia, alTerminar, alCancelar }: Props) {
  const campo = useId();
  const [texto, setTexto] = useState(apunte?.texto ?? '');
  const [quitadas, setQuitadas] = useState<number[]>([]);
  /** Si una imagen falla, el apunte ya existe: el segundo intento lo completa, no crea otro. */
  const [creado, setCreado] = useState<number | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const guardadas = apunte?.imagenes.filter((i) => !quitadas.includes(i.id)) ?? [];
  const adjuntas = useAdjuntas(guardadas.length);

  const cita = apunte ? apunte.cita : (lugar?.cita ?? null);
  const conImagenes = guardadas.length + adjuntas.lista.length > 0;
  const vacio = !texto.trim() && !conImagenes;

  const guardar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (!texto.trim() && !cita) {
      setAviso(
        conImagenes
          ? 'Escribe algo sobre la imagen: así podrás encontrarla después.'
          : 'La nota está vacía. Escribe algo o bórrala.',
      );
      return;
    }
    setGuardando(true);
    setAviso(null);
    const previo = apunte?.id ?? creado;
    const nuevo = { numero: null, cita: null, inicio: null, ...lugar };
    const id = previo
      ? (await cambiarApunte(previo, texto)) && previo
      : (await apuntar({ numero: nuevo.numero, cita, inicio: nuevo.inicio, texto }))?.id;
    if (!id) {
      setAviso('No se pudo guardar. Tu texto sigue aquí: inténtalo de nuevo.');
      setGuardando(false);
      return;
    }
    const pendientes = await cambiarImagenes(id, { quitar: quitadas, poner: adjuntas.lista });
    setGuardando(false);
    if (pendientes.quitar.length + pendientes.poner.length > 0) {
      setCreado(id);
      setQuitadas(pendientes.quitar);
      adjuntas.dejar(pendientes.poner);
      setAviso('El texto se guardó, pero alguna imagen no. Inténtalo de nuevo.');
      return;
    }
    setTexto('');
    setQuitadas([]);
    setCreado(null);
    adjuntas.dejar([]);
    alTerminar?.();
  };

  return (
    <form className="formulario-apunte" onSubmit={guardar}>
      <label htmlFor={campo} className={guia || apunte ? 'solo-lector' : undefined}>
        {rotulo}
      </label>
      <textarea
        id={campo}
        rows={guia ? 2 : 4}
        value={texto}
        maxLength={10_000}
        placeholder={guia}
        onChange={(e) => setTexto(e.target.value)}
        onPaste={alPegarImagen(adjuntas)}
      />
      <Adjuntar
        adjuntas={adjuntas}
        guardadas={guardadas}
        alQuitarGuardada={(id) => setQuitadas((antes) => [...antes, id])}
      />
      {aviso && <p role="alert">{aviso}</p>}
      {(!guia || !vacio || adjuntas.preparando) && (
        <div className="opciones">
          <button type="submit" className="principal" disabled={guardando || adjuntas.preparando}>
            {guardando ? 'Guardando…' : guia ? 'Guardar nota' : 'Guardar'}
          </button>
          {alCancelar && (
            <button type="button" onClick={alCancelar}>
              Cancelar
            </button>
          )}
        </div>
      )}
    </form>
  );
}
