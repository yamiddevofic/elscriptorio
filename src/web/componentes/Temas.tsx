import { tramo } from '../../dominio/cita.ts';
import { Balanza, Caliz, Corazon, Libro, Tablas, Vela } from './Dibujos.tsx';
import type { Tema } from './ExploradorCatecismo.tsx';

/** Puertas de entrada al Catecismo: cada una abre el pasaje donde el libro trata ese tema. */
export const TEMAS: Tema[] = (
  [
    ['Credo', 185, 197, 1, <Libro key="d" />],
    ['Sacramentos', 1113, 1132, 2, <Caliz key="d" />],
    ['Mandamientos', 2052, 2071, 3, <Tablas key="d" />],
    ['Virtudes', 1803, 1822, 3, <Corazon key="d" />],
    ['Doctrina social', 2419, 2425, 3, <Balanza key="d" />],
    ['Oración', 2558, 2565, 4, <Vela key="d" />],
  ] as const
).map(([titulo, desde, hasta, parte, dibujo]) => ({
  titulo,
  detalle: `${desde}–${hasta}`,
  ruta: `/catecismo/${tramo(desde, hasta)}`,
  color: `var(--parte-${parte})`,
  dibujo,
}));
