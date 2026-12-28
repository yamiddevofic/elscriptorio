import { useEffect, useRef } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Turno } from '../componentes/Turno.tsx';
import { llevarA } from '../desplazamiento.ts';
import { empezarDeNuevo, useTurnos } from '../estudio.ts';
import { useFuente, useLibroAntiguo } from '../usos.ts';

export function Estudio() {
  const turnos = useTurnos();
  const navegar = useNavigate();
  const fuente = useFuente();
  const libro = useLibroAntiguo();
  const lista = useRef<HTMLDivElement>(null);
  const ultimo = turnos.at(-1)?.id;
  const primero = useRef(ultimo);

  // Cada turno nuevo se lee desde su comienzo; mientras se escribe, la página no se mueve.
  useEffect(() => {
    if (ultimo === primero.current) return;
    primero.current = ultimo;
    const turno = lista.current?.lastElementChild;
    if (turno) llevarA(turno);
  }, [ultimo]);

  if (turnos.length === 0) return <Navigate to="/" replace />;

  return (
    <div className="estudio en-libro">
      <title>Estudio · El Scriptorio</title>
      <h1 className="solo-lector">Estudio</h1>
      <div ref={lista}>
        {turnos.map((turno) => (
          <Turno key={turno.id} turno={turno} />
        ))}
      </div>
      {libro && (
        <p className="colofon">
          Textos del {libro.titulo}, de {libro.autor}. {libro.edicion}. Obra en dominio público.
        </p>
      )}
      {fuente && !libro && (
        <p className="colofon">
          Texto del {fuente.titulo}, © {fuente.institucion}.{' '}
          <a href={fuente.url}>Edición oficial en vatican.va</a>
        </p>
      )}
      <p className="colofon">
        <button
          type="button"
          className="enlace"
          onClick={() => {
            empezarDeNuevo();
            navegar('/', { viewTransition: true });
          }}
        >
          Empezar un estudio nuevo
        </button>
      </p>
    </div>
  );
}
