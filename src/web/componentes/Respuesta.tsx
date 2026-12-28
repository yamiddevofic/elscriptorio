import { useRef, useState } from 'react';
import { citaDe, direccionDeCita } from '../citas.ts';
import { compartirRespuesta } from '../compartir.ts';
import { acercar } from '../desplazamiento.ts';
import { detener, type Turno } from '../estudio.ts';
import { esperaDe, yaResponde } from '../mensajes-ia.ts';
import { compartiendo } from '../pasaje.ts';
import { AvisosDelEquipo } from './AvisosDelEquipo.tsx';
import { DocumentosRelacionados } from './DocumentosRelacionados.tsx';
import { Glosa } from './Glosa.tsx';
import { Icono } from './Iconos.tsx';
import { NotasUsadas } from './NotasUsadas.tsx';
import { colorDeParte } from './Numeral.tsx';
import { AvisoDeEpoca } from './PasajeAntiguo.tsx';
import { Redaccion } from './Redaccion.tsx';

/** La respuesta redactada, con los numerales citados al margen. */
export function Respuesta({ turno }: { turno: Turno }) {
  const { estado, numerales, materiales, partes, cierre, respaldada } = turno;
  const escribiendo = estado === 'en-curso';
  const antiguo = numerales[0]?.antiguo;
  const [senalado, setSenalado] = useState<number | null>(null);
  const glosas = useRef(new Map<number, HTMLDetailsElement>());

  const abrirGlosa = (numero: number) => {
    const glosa = glosas.current.get(numero);
    if (!glosa) return;
    glosa.open = true;
    glosa.querySelector('summary')?.focus({ preventScroll: true });
    acercar(glosa);
  };

  return (
    <div className="folio">
      <div className="respuesta">
        {escribiendo ? (
          <div className="antonio-espera">
            {!yaResponde(turno) && (
              <div className="respuesta-esqueleto" aria-hidden="true">
                <span className="esqueleto esqueleto-linea" />
                <span className="esqueleto esqueleto-linea esqueleto-linea-larga" />
                <span className="esqueleto esqueleto-linea esqueleto-linea-media" />
                <span className="esqueleto esqueleto-linea esqueleto-linea-separada" />
                <span className="esqueleto esqueleto-linea esqueleto-linea-larga" />
                <span className="esqueleto esqueleto-linea esqueleto-linea-corta" />
              </div>
            )}
            <p role="status">{esperaDe(turno)}</p>
            <button type="button" className="enlace" onClick={detener}>
              Detener
            </button>
          </div>
        ) : estado === 'detenida' ? (
          <p className="estado" role="status">
            Respuesta detenida.
          </p>
        ) : null}
        <AvisosDelEquipo turno={turno} />
        <Redaccion
          turno={turno}
          cursor={escribiendo}
          cita={(numero, numeral) => {
            const { cifra, nombre, referencia } = citaDe(numero, numerales);
            return (
              <button
                type="button"
                className="llamada"
                data-cita={numero}
                data-referencia={referencia}
                data-pagina={numeral && direccionDeCita(numeral)}
                style={colorDeParte(numeral?.parte ?? 0)}
                aria-label={`Ver ${nombre}`}
                data-senalado={senalado === numero || undefined}
                onClick={() => abrirGlosa(numero)}
                onPointerEnter={() => setSenalado(numero)}
                onPointerLeave={() => setSenalado(null)}
              >
                {cifra}
              </button>
            );
          }}
        />
        {estado === 'lista' && turno.literal && respaldada && (
          <p className="nota">
            Frases copiadas de la fuente, sin redacción de IA. Léelas en su contexto antes de sacar
            conclusiones.
          </p>
        )}
        {estado === 'lista' && !turno.literal && (
          <p className="nota">
            {cierre === 'rechazada' && 'La IA prefirió no responder a esta pregunta. '}
            {cierre === 'cortada' && 'La respuesta quedó incompleta. '}
            {cierre === 'completa' &&
              !respaldada &&
              'Esta respuesta no incluye citas verificadas: tómala con reserva. '}
            Redactado por IA. Ayuda a estudiar, pero no habla en nombre de la Iglesia.
          </p>
        )}
        {estado === 'lista' && antiguo && <AvisoDeEpoca libro={antiguo.libro} />}
        {estado === 'lista' && partes.length > 0 && (
          <button
            type="button"
            className="con-icono"
            onClick={() => compartiendo.poner(compartirRespuesta(turno))}
          >
            <Icono nombre="compartir" /> Compartir la respuesta
          </button>
        )}
        <NotasUsadas materiales={materiales} />
        <DocumentosRelacionados turno={turno} />
      </div>
      {numerales.length > 0 && (
        <aside className="glosas" aria-label={antiguo ? 'Pasajes citados' : 'Numerales citados'}>
          {numerales.map((n) => (
            <Glosa
              key={n.numero}
              numeral={n}
              cifra={citaDe(n.numero, numerales).cifra}
              senalada={senalado === n.numero}
              alSenalar={setSenalado}
              guardar={(nodo) => {
                if (nodo) glosas.current.set(n.numero, nodo);
                else glosas.current.delete(n.numero);
              }}
            />
          ))}
        </aside>
      )}
    </div>
  );
}
