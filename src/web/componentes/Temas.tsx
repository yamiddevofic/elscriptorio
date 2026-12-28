import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { tramo } from '../../dominio/cita.ts';
import { Balanza, Caliz, Corazon, Libro, Tablas, Vela } from './Dibujos.tsx';

/** Puertas de entrada al Catecismo: cada una abre el pasaje donde el libro trata ese tema. */
export const TEMAS = [
  { nombre: 'Credo', desde: 185, hasta: 197, color: 'var(--parte-1)', dibujo: <Libro /> },
  { nombre: 'Sacramentos', desde: 1113, hasta: 1132, color: 'var(--parte-2)', dibujo: <Caliz /> },
  { nombre: 'Mandamientos', desde: 2052, hasta: 2071, color: 'var(--parte-3)', dibujo: <Tablas /> },
  { nombre: 'Virtudes', desde: 1803, hasta: 1822, color: 'var(--parte-3)', dibujo: <Corazon /> },
  {
    nombre: 'Doctrina social',
    desde: 2419,
    hasta: 2425,
    color: 'var(--parte-3)',
    dibujo: <Balanza />,
  },
  { nombre: 'Oración', desde: 2558, hasta: 2565, color: 'var(--parte-4)', dibujo: <Vela /> },
];

export function Temas() {
  return (
    <ul className="temas">
      {TEMAS.map(({ nombre, desde, hasta, color, dibujo }, i) => (
        <li key={nombre} style={{ '--orden': i, '--tema': color } as CSSProperties}>
          <Link to={`/catecismo/${tramo(desde, hasta)}`} viewTransition>
            {dibujo}
            <strong>{nombre}</strong>
            <small>
              {desde}–{hasta}
            </small>
          </Link>
        </li>
      ))}
    </ul>
  );
}
