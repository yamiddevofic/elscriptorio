import { useEffect, useRef } from 'react';
import { Navigate, useLocation, useNavigate, useNavigationType } from 'react-router';
import { Turno } from '../componentes/Turno.tsx';
import { llevarA } from '../desplazamiento.ts';
import { empezarDeNuevo, retomar, seConserva, useTurnos, visitaActual } from '../estudio.ts';
import { useFuente, useLibroAntiguo } from '../usos.ts';

export function Estudio() {
  const { state: visita, key } = useLocation();
  const regresa = useNavigationType() === 'POP';
  const turnos = useTurnos();
  // El de la visita puede ser otro: se trae antes de decidir si hay algo que enseñar.
  const esOtro = visita?.estudio !== undefined && visita.estudio !== visitaActual().estudio;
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

  useEffect(() => {
    if (esOtro) retomar(visita);
  }, [esOtro, visita]);

  // Al regresar dentro del mismo estudio, se muestra la consulta de esa parada.
  // biome-ignore lint/correctness/useExhaustiveDependencies: solo al cambiar de parada.
  useEffect(() => {
    if (!regresa || visita?.turno === undefined) return;
    const turno = document.getElementById(`turno-${visita.turno}`)?.closest('.turno');
    if (turno && turno !== lista.current?.firstElementChild) llevarA(turno);
  }, [key]);

  if (esOtro && seConserva(visita)) return null;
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
