import { Link } from 'react-router';
import { adjuntar } from '../../dominio/adjunto.ts';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';
import { raiz, sinTildes, terminos } from '../../dominio/palabras.ts';
import { compartirAntiguo } from '../compartir.ts';
import type { NumeralVista } from '../consultas.ts';
import { compartiendo, preguntando } from '../pasaje.ts';
import { Icono } from './Iconos.tsx';

/** Un pasaje de un catecismo antiguo, letra por letra como está en el libro. */
export function PasajeAntiguo({ numeral, consulta }: { numeral: NumeralVista; consulta?: string }) {
  const { texto, antiguo } = numeral;
  if (!antiguo || texto === null) return null;
  const origen = `${antiguo.libro}, ${numeral.titulo}`;
  const raices = consulta ? terminos(consulta).map(raiz) : [];
  return (
    <div className="pasaje-antiguo">
      <blockquote lang="es" cite={antiguo.ruta} data-origen={origen}>
        {texto.split('\n').map((linea, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: el texto no cambia.
          <p key={i} data-tipo={linea.endsWith('?') ? 'pregunta' : undefined}>
            {linea.split(/([\p{L}\p{N}]+)/u).map((trozo, j) =>
              j % 2 && raices.some((r) => sinTildes(trozo).startsWith(r)) ? (
                // biome-ignore lint/suspicious/noArrayIndexKey: ídem.
                <mark key={j}>{trozo}</mark>
              ) : (
                trozo
              ),
            )}
          </p>
        ))}
      </blockquote>
      <p className="nota">Texto original de {antiguo.libro}.</p>
      <p className="pasaje-antiguo-acciones">
        <Link to={antiguo.ruta} viewTransition>
          Leer en su contexto
        </Link>
        <button
          type="button"
          className="enlace con-icono"
          onClick={() => preguntando.poner(adjuntar(origen, texto))}
        >
          <Icono nombre="preguntar" /> Preguntar a {NOMBRE_AGENTE}
        </button>
        <button
          type="button"
          className="enlace con-icono"
          onClick={() => compartiendo.poner(compartirAntiguo(numeral))}
        >
          <Icono nombre="compartir" /> Compartir
        </button>
      </p>
    </div>
  );
}

/** Lo que nadie debe pasar por alto al leer una respuesta basada en un libro de otra época. */
export function AvisoDeEpoca({ libro }: { libro: string }) {
  return (
    <p className="nota aviso-epoca">
      Se apoya en un catecismo antiguo: {libro}. Varias de sus normas y expresiones ya no están
      vigentes. Para lo que la Iglesia enseña hoy,{' '}
      <Link to="/catecismo" viewTransition>
        consulta el Catecismo actual
      </Link>
      .
    </p>
  );
}
