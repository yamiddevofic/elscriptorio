import { type SubmitEvent, useState } from 'react';
import { CLASES_PQRS, type ClasePqrs, enlacesDePqrs, MAX_MENSAJE } from '../pqrs.ts';

type Via = 'whatsapp' | 'correo';
const AVISOS: Record<Via, string> = {
  whatsapp: 'Se abrió WhatsApp con tu mensaje. Revísalo y envíalo desde allí.',
  correo: 'Se abrió tu correo con el mensaje. Revísalo y envíalo desde allí.',
};

/** Peticiones, quejas, reclamos y sugerencias: redacta el mensaje y lo abre donde la persona elija. */
export function FormularioPqrs() {
  const [clase, setClase] = useState<ClasePqrs>('Sugerencia');
  const [nombre, setNombre] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [enviado, setEnviado] = useState<Via | null>(null);

  const enviar = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!mensaje.trim()) return;
    const boton = e.nativeEvent.submitter;
    const via: Via =
      boton instanceof HTMLButtonElement && boton.value === 'correo' ? 'correo' : 'whatsapp';
    const enlaces = enlacesDePqrs({ clase, nombre, mensaje });
    if (via === 'correo') window.location.href = enlaces.correo;
    else window.open(enlaces.whatsapp, '_blank', 'noopener,noreferrer');
    setEnviado(via);
  };

  return (
    <form className="pqrs" onSubmit={enviar}>
      <fieldset>
        <legend>¿Qué quieres enviar?</legend>
        {CLASES_PQRS.map((c) => (
          <label key={c.nombre}>
            <input
              type="radio"
              name="clase"
              value={c.nombre}
              checked={clase === c.nombre}
              onChange={() => setClase(c.nombre)}
            />
            <span>
              <strong>{c.nombre}</strong>
              <small>{c.ayuda}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <label>
        Tu mensaje
        <textarea
          required
          rows={4}
          maxLength={MAX_MENSAJE}
          value={mensaje}
          onChange={(e) => {
            setMensaje(e.target.value);
            setEnviado(null);
          }}
        />
      </label>
      <label>
        Tu nombre <small>(opcional)</small>
        <input
          type="text"
          autoComplete="name"
          maxLength={80}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
        />
      </label>
      <div className="pqrs-acciones">
        <button type="submit" value="whatsapp" className="principal">
          Enviar por WhatsApp
        </button>
        <button type="submit" value="correo">
          Enviar por correo
        </button>
      </div>
      <p role="status">
        {enviado ? AVISOS[enviado] : 'El mensaje sale desde tu cuenta. Aquí no guardamos nada.'}
      </p>
    </form>
  );
}
