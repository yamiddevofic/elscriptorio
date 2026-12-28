import { type FormEvent, useEffect, useRef, useState } from 'react';
import { MAX_TEXTO } from '../../../dominio/intencion.ts';
import { cliente } from '../../cliente.ts';
import { AvisosDelEquipo } from '../../componentes/AvisosDelEquipo.tsx';
import { colorDeParte, lugarDe } from '../../componentes/Numeral.tsx';
import { BUSCAR, type MaterialVista, type NumeralVista } from '../../consultas.ts';
import { clienteCuaderno, PARECIDOS } from '../../consultas-cuaderno.ts';
import { consultarIA, type Turno } from '../../estudio.ts';
import { SIN_IA } from '../../mensajes-ia.ts';

interface Props {
  /** El párrafo donde está el cursor. */
  parrafo(): string;
  insertar(texto: string): void;
}

interface Hallado {
  numerales: NumeralVista[];
  propios: MaterialVista[];
}

const comoCita = (texto: string, numero: number | null) =>
  `${texto.replace(/^/gm, '> ')}${numero ? `\n> (CEC ${numero})` : ''}`;

/** De un recurso se dice de dónde viene; un apunte es de quien escribe. */
const conFuente = ({ clase, titulo, texto }: MaterialVista) =>
  clase === 'recurso' ? `${texto}\n(${titulo})` : texto;

const EXTRACTO = 180;
const extracto = (texto: string) =>
  texto.length > EXTRACTO ? `${texto.slice(0, texto.lastIndexOf(' ', EXTRACTO))}…` : texto;

/** Junto al ensayo: pasajes, apuntes y recursos para citar, y la IA para consultar. */
export function Apoyos({ parrafo, insertar }: Props) {
  const [consulta, setConsulta] = useState('');
  const [hallado, setHallado] = useState<Hallado | 'buscando' | 'fallo' | null>(null);
  const [vacio, setVacio] = useState(false);

  const buscar = async (texto: string) => {
    const limpio = texto.trim().slice(0, MAX_TEXTO);
    setVacio(!limpio);
    if (!limpio) return;
    setHallado('buscando');
    const [pasajes, propios] = await Promise.all([
      cliente.query(BUSCAR, { consulta: limpio }).toPromise(),
      clienteCuaderno
        .query(
          PARECIDOS,
          { texto: limpio, clases: ['apunte', 'recurso'] },
          { requestPolicy: 'network-only' },
        )
        .toPromise(),
    ]);
    setHallado(
      pasajes.data
        ? { numerales: pasajes.data.buscar.slice(0, 6), propios: propios.data?.parecidos ?? [] }
        : 'fallo',
    );
  };

  return (
    <aside className="apoyos" aria-label="Apoyos">
      <section aria-labelledby="citar">
        <h2 id="citar">Citar</h2>
        <form
          className="fila"
          onSubmit={(e) => {
            e.preventDefault();
            buscar(consulta);
          }}
        >
          <input
            type="search"
            value={consulta}
            maxLength={MAX_TEXTO}
            aria-label="Buscar en el Catecismo, tus apuntes y tus recursos"
            placeholder="Un tema o un numeral"
            onChange={(e) => setConsulta(e.target.value)}
          />
          <button type="submit">Buscar</button>
        </form>
        <button type="button" className="enlace" onClick={() => buscar(parrafo())}>
          Buscar lo relacionado con este párrafo
        </button>
        <div role="status">
          {vacio && <p className="nota">Escribe algo primero.</p>}
          {hallado === 'buscando' && <p className="nota">Buscando…</p>}
          {hallado === 'fallo' && <p className="nota">No hubo respuesta. Inténtalo de nuevo.</p>}
        </div>
        {hallado && typeof hallado === 'object' && (
          <ul className="hallazgos">
            {hallado.numerales.length + hallado.propios.length === 0 && (
              <li className="nota">Nada con esas palabras.</li>
            )}
            {hallado.propios.map((m) => (
              <li key={`${m.clase}-${m.id}`}>
                <strong>
                  {m.clase === 'recurso' ? 'Tu recurso' : 'Tu apunte'} · {m.titulo}
                </strong>
                <p>{extracto(m.texto)}</p>
                <button type="button" className="enlace" onClick={() => insertar(conFuente(m))}>
                  Insertar
                </button>
              </li>
            ))}
            {hallado.numerales.map((n) => (
              <li key={n.numero} style={colorDeParte(n.parte)}>
                <strong>
                  <span className="glosa-cifra">{n.numero}</span> {lugarDe(n)}
                </strong>
                {n.texto && <p className="extracto">{extracto(n.texto)}</p>}
                {n.texto && (
                  <button
                    type="button"
                    className="enlace"
                    aria-label={`Insertar cita del ${n.numero}`}
                    onClick={() => insertar(comoCita(n.texto ?? '', n.numero))}
                  >
                    Insertar cita
                  </button>
                )}
                <button
                  type="button"
                  className="enlace"
                  aria-label={`Solo la referencia al ${n.numero}`}
                  onClick={() => insertar(`(CEC ${n.numero})`)}
                >
                  Solo la referencia
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <ConsultaIA insertar={insertar} />
    </aside>
  );
}

const redactado = (turno: Turno) =>
  turno.partes
    .map((p) => (p.tipo === 'texto' ? p.texto : ` (CEC ${p.numero})`))
    .join('')
    .trim();

function ConsultaIA({ insertar }: Pick<Props, 'insertar'>) {
  const [pregunta, setPregunta] = useState('');
  const [turno, setTurno] = useState<Turno | null>(null);
  const detener = useRef<(() => void) | null>(null);
  useEffect(() => () => detener.current?.(), []);

  const enCurso = turno?.estado === 'en-curso';
  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    detener.current?.();
    if (enCurso) return setTurno({ ...turno, estado: 'detenida' });
    if (pregunta.trim()) detener.current = consultarIA(pregunta.trim(), setTurno);
  };
  const texto = turno ? redactado(turno) : '';

  return (
    <section aria-labelledby="consultar">
      <h2 id="consultar">Consultar a la IA</h2>
      <form className="fila" onSubmit={enviar}>
        <input
          value={pregunta}
          maxLength={MAX_TEXTO}
          aria-label="Pregunta para la IA"
          placeholder="¿Qué te falta aclarar?"
          onChange={(e) => setPregunta(e.target.value)}
        />
        <button type="submit">{enCurso ? 'Detener' : 'Preguntar'}</button>
      </form>
      <div role="status">
        {enCurso && !texto && (
          <p className="nota">Leyendo el Catecismo. Con un modelo local puede tardar un minuto.</p>
        )}
        {turno && <AvisosDelEquipo turno={turno} />}
        {(turno?.estado === 'fallo' || turno?.sinIa) && (
          <p className="nota">{SIN_IA[turno.sinIa ?? ''] ?? 'La IA no pudo responder.'}</p>
        )}
      </div>
      {texto && <p className="redactado">{texto}</p>}
      {texto && !enCurso && (
        <>
          <p className="nota">Redactado por IA: comprueba las citas antes de hacerlo tuyo.</p>
          <button type="button" className="enlace" onClick={() => insertar(texto)}>
            Insertar en el ensayo
          </button>
        </>
      )}
    </section>
  );
}
