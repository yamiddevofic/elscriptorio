import type { Turno } from '../estudio.ts';

/** Lo que frena al modelo local y no depende de la aplicación. Sobra si ya respondió entero. */
export function AvisosDelEquipo({ turno }: { turno: Turno }) {
  if (turno.cierre === 'completa') return null;
  return (
    <ListaDeAvisos
      avisos={turno.avisos}
      titulo={turno.sinIa ? 'Por qué pudo fallar' : 'Por qué puede tardar'}
    />
  );
}

/** Cada aviso dice qué pasa y qué hacer. */
export function ListaDeAvisos({ avisos, titulo }: { avisos: string[]; titulo: string }) {
  return (
    // Existe siempre: un lector de pantalla solo anuncia lo que cambia dentro de algo que ya estaba.
    <div role="status" aria-label={titulo}>
      {avisos.length > 0 && (
        <div className="avisos-equipo">
          <strong>{titulo}</strong>
          <ul>
            {avisos.map((aviso) => (
              <li key={aviso}>{aviso}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
