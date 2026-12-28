import { useMutation } from 'urql';
import { ELEGIR_ORIGEN } from '../../consultas-ajustes.ts';
import { useAjustes } from './Configuracion.tsx';
import { useEleccion } from './eleccion.ts';
import { ModeloLocal } from './ModeloLocal.tsx';
import { ModelosNube } from './ModelosNube.tsx';

const OPCIONES = [
  ['local', 'Local', 'Gratis y privado: tus preguntas no salen de este equipo. Más lento.'],
  ['nube', 'Nube', 'Más rápido y preciso. Pide una clave y envía tus preguntas al proveedor.'],
] as const;

/** Quién responde las preguntas y, debajo, solo las opciones de lo elegido. */
export function ConexionIA() {
  const { origen } = useAjustes();
  const [, guardar] = useMutation(ELEGIR_ORIGEN);
  const [visto, elegir] = useEleccion(origen, (o) => guardar({ origen: o }));

  return (
    <section aria-labelledby="titulo">
      <h2 id="titulo">Conexión con IA</h2>
      <div className="origenes" role="radiogroup" aria-labelledby="titulo">
        {OPCIONES.map(([valor, nombre, explica]) => (
          <label key={valor}>
            <input
              type="radio"
              name="origen"
              aria-describedby={`explica-${valor}`}
              aria-labelledby={`nombre-${valor}`}
              checked={visto === valor}
              onChange={() => elegir(valor)}
            />
            <strong id={`nombre-${valor}`}>{nombre}</strong>
            <span id={`explica-${valor}`}>{explica}</span>
          </label>
        ))}
      </div>
      {visto === 'local' ? <ModeloLocal /> : <ModelosNube />}
    </section>
  );
}
