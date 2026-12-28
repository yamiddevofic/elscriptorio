import { Fragment, type ReactNode } from 'react';
import type { NumeralVista } from '../consultas.ts';
import { aParrafos, type Turno } from '../estudio.ts';
import { complementosDe } from '../fuentes.ts';
import { TextoConFuentes } from './TextoConFuentes.tsx';

interface Props {
  turno: Turno;
  /** Cada sitio enseña los numerales a su manera: al margen en el estudio, con enlace en el chat. */
  cita(numero: number, numeral: NumeralVista | undefined): ReactNode;
  /** Señala por dónde va escribiendo. */
  cursor?: boolean;
}

/** El texto de una respuesta, con cada cita junto a la frase que apoya. */
export function Redaccion({ turno, cita, cursor = false }: Props) {
  const parrafos = aParrafos(turno.partes);
  const complementos = complementosDe(turno);
  return (
    <div
      className="redaccion"
      data-pregunta={turno.estado === 'en-curso' ? undefined : turno.texto}
    >
      {parrafos.map((parrafo, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: los párrafos solo crecen por el final.
        <p key={i}>
          {parrafo.map((parte, j) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: ídem.
            <Fragment key={j}>
              {parte.tipo === 'texto' ? (
                <TextoConFuentes texto={parte.texto} complementos={complementos} />
              ) : (
                cita(
                  parte.numero,
                  turno.numerales.find((n) => n.numero === parte.numero),
                )
              )}
            </Fragment>
          ))}
          {cursor && i === parrafos.length - 1 && <span className="cursor" aria-hidden="true" />}
        </p>
      ))}
    </div>
  );
}
