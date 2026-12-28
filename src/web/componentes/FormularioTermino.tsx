import '../estilos/recursos.css';
import { type SubmitEvent, useId, useState } from 'react';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';
import { TEMAS, type Tema } from '../../dominio/diccionario.ts';
import {
  guardarTermino,
  leerFormas,
  leerNumerales,
  proponerTermino,
  type TerminoVista,
} from '../diccionario.ts';

interface Props {
  /** El que se edita; sin él se añade uno. */
  termino?: TerminoVista;
  /** Lo que se buscó y no estaba. */
  nombre?: string;
  alGuardar(nombre: string): void;
  alCancelar?(): void;
}

const enBlanco = (nombre = '') => ({
  termino: nombre,
  formas: '',
  tema: 'fe' as Tema,
  numerales: '',
  definicion: '',
});

/** Añade una palabra al diccionario o corrige la que ya está. */
export function FormularioTermino({ termino, nombre, alGuardar, alCancelar }: Props) {
  const [datos, setDatos] = useState(() =>
    termino
      ? {
          termino: termino.termino,
          formas: termino.formas.join(', '),
          tema: termino.tema,
          numerales: termino.numerales.join(', '),
          definicion: termino.escrita,
        }
      : enBlanco(nombre),
  );
  const [aviso, setAviso] = useState('');
  const [fallo, setFallo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const ayuda = useId();
  const poner = (cambio: Partial<typeof datos>) => setDatos((d) => ({ ...d, ...cambio }));

  const buscar = async () => {
    setOcupado(true);
    const propuesta = await proponerTermino(datos.termino);
    setOcupado(false);
    if (!propuesta?.numerales.length) {
      setAviso(
        propuesta
          ? 'El Catecismo no lo define con esas palabras. Puedes escribir tú la definición.'
          : 'No se pudo buscar. Inténtalo de nuevo.',
      );
      return;
    }
    poner({ numerales: propuesta.numerales.join(', ') });
    setAviso(`El numeral ${propuesta.numerales[0]} dice: ${propuesta.definicion}`);
  };

  const guardar = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (ocupado) return;
    setOcupado(true);
    const motivo = await guardarTermino(
      {
        termino: datos.termino,
        formas: leerFormas(datos.formas),
        tema: datos.tema,
        numerales: leerNumerales(datos.numerales),
        definicion: datos.definicion,
      },
      termino?.clave ?? null,
    );
    setOcupado(false);
    setFallo(motivo ?? '');
    if (motivo) return;
    if (!termino) setDatos(enBlanco());
    setAviso('');
    alGuardar(datos.termino.trim());
  };

  return (
    <form className="formulario-recurso" onSubmit={guardar}>
      <label>
        <span>
          Término{' '}
          {termino?.dePartida && <small>(para otros nombres, usa la casilla de abajo)</small>}
        </span>
        <input
          required
          // Con otro nombre, el que trae la aplicación volvería a aparecer junto al nuevo.
          readOnly={termino?.dePartida}
          maxLength={80}
          value={datos.termino}
          onChange={(e) => poner({ termino: e.target.value })}
        />
      </label>
      <label>
        Tema
        <select value={datos.tema} onChange={(e) => poner({ tema: e.target.value as Tema })}>
          {Object.entries(TEMAS).map(([valor, texto]) => (
            <option key={valor} value={valor}>
              {texto}
            </option>
          ))}
        </select>
      </label>
      <label className="ancho">
        <span>
          Otros nombres <small>(opcional, separados por comas)</small>
        </span>
        <input value={datos.formas} onChange={(e) => poner({ formas: e.target.value })} />
      </label>
      <label className="ancho">
        <span>
          Numerales del Catecismo <small>(el que mejor lo define, primero)</small>
        </span>
        <input
          inputMode="numeric"
          placeholder="1131, 1127"
          value={datos.numerales}
          onChange={(e) => poner({ numerales: e.target.value })}
        />
      </label>
      <div className="acciones ancho">
        <button
          type="button"
          className="enlace"
          disabled={ocupado || !datos.termino.trim()}
          onClick={buscar}
        >
          Buscar en el Catecismo
        </button>
      </div>
      <p role="status" className="nota ancho">
        {aviso}
      </p>
      <label className="ancho">
        <span>
          Definición <small>(opcional si indicas un numeral)</small>
        </span>
        <textarea
          rows={4}
          maxLength={1200}
          aria-describedby={ayuda}
          value={datos.definicion}
          onChange={(e) => poner({ definicion: e.target.value })}
        />
      </label>
      <p className="nota ancho" id={ayuda}>
        Si la dejas vacía, se cita la frase del numeral. {NOMBRE_AGENTE} citará como tuyo lo que
        escribas aquí.
      </p>
      <div className="acciones ancho">
        <button type="submit" disabled={ocupado || !datos.termino.trim()}>
          {termino ? 'Guardar cambios' : 'Añadir al diccionario'}
        </button>
        {alCancelar && (
          <button type="button" className="enlace" onClick={alCancelar}>
            Cancelar
          </button>
        )}
      </div>
      {fallo && (
        <p role="alert" className="ancho">
          {fallo}
        </p>
      )}
    </form>
  );
}
