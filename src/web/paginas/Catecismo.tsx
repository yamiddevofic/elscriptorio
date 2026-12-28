import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { tramo } from '../../dominio/cita.ts';
import { MAX_RANGO } from '../../dominio/intencion.ts';
import { Caliz, Corazon, Libro, Vela } from '../componentes/Dibujos.tsx';
import { ExploradorCatecismo, type Parte } from '../componentes/ExploradorCatecismo.tsx';
import { TEMAS } from '../componentes/Temas.tsx';
import { INDICE } from '../indice.ts';

const DIBUJOS: Record<number, ReactNode> = {
  1: <Libro />,
  2: <Caliz />,
  3: <Corazon />,
  4: <Vela />,
};

const PARTES: Parte[] = INDICE.map(({ parte, titulo, capitulos }) => ({
  titulo,
  color: `var(--parte-${parte})`,
  dibujo: DIBUJOS[parte],
  capitulos: capitulos.map((c) => ({
    titulo: c.titulo,
    detalle: `${c.desde}–${c.hasta}`,
    ruta: `/catecismo/${tramo(c.desde, Math.min(c.hasta, c.desde + MAX_RANGO - 1))}`,
  })),
}));

/** El índice del libro. Preguntar y buscar se hace desde la portada; leer, desde aquí. */
export function Catecismo() {
  return (
    <div className="hoja catecismo en-libro">
      <title>Catecismo · El Scriptorio</title>
      <h1>Catecismo de la Iglesia Católica</h1>
      <p className="entrada">Elige cómo quieres recorrerlo.</p>
      <Link className="enlace estructura-enlace" to="/catecismo/estructura" viewTransition>
        ¿Cómo está organizado? <span>Conoce el prólogo y sus cuatro partes</span>
      </Link>
      <ExploradorCatecismo
        temas={TEMAS}
        alElegirTema="Elige un asunto para abrir los numerales relacionados."
        partes={PARTES}
        alElegirCapitulo="Abre un capítulo para leerlo en el orden del Catecismo."
      />
    </div>
  );
}
