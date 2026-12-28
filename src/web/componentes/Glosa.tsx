import { Link } from 'react-router';
import { TOTAL_NUMERALES } from '../../dominio/catecismo.ts';
import { tramo } from '../../dominio/cita.ts';
import type { NumeralVista } from '../consultas.ts';
import { colorDeParte, lugarDe } from './Numeral.tsx';
import { PasajeAntiguo } from './PasajeAntiguo.tsx';
import { TextoDeNumeral } from './TextoDeNumeral.tsx';

interface PropsGlosa {
  numeral: NumeralVista;
  /** La que lleva la cita dentro de la respuesta. */
  cifra: number;
  senalada: boolean;
  alSenalar(numero: number | null): void;
  guardar(nodo: HTMLDetailsElement | null): void;
}

/** Nota al margen: el pasaje junto a la frase que apoya. */
export function Glosa({ numeral, cifra, senalada, alSenalar, guardar }: PropsGlosa) {
  const { numero } = numeral;
  return (
    <details
      ref={guardar}
      style={colorDeParte(numeral.parte)}
      data-senalado={senalada || undefined}
      onPointerEnter={() => alSenalar(numero)}
      onPointerLeave={() => alSenalar(null)}
    >
      <summary>
        <span className="glosa-cifra">{cifra}</span> {lugarDe(numeral)}
      </summary>
      {numeral.antiguo ? (
        <PasajeAntiguo numeral={numeral} />
      ) : (
        <>
          <TextoDeNumeral numeral={numeral} />
          <Link
            to={`/catecismo/${tramo(Math.max(1, numero - 2), Math.min(TOTAL_NUMERALES, numero + 2))}`}
            viewTransition
          >
            Leer en su contexto
          </Link>
        </>
      )}
    </details>
  );
}
