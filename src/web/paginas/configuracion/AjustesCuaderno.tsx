import { Link } from 'react-router';
import { useMutation } from 'urql';
import { AJUSTAR_CUADERNO } from '../../consultas-ajustes.ts';
import { useAjustes } from './Configuracion.tsx';
import { useEleccion } from './eleccion.ts';

/** Qué se guarda de lo que se estudia y quién puede leerlo. */
export function AjustesCuaderno() {
  const { guardarHistorial, usarCuaderno, cuadernoEnNube } = useAjustes();
  const [, guardar] = useMutation(AJUSTAR_CUADERNO);
  const [eleccion, ajustar] = useEleccion(
    { guardarHistorial, usarCuaderno, cuadernoEnNube },
    guardar,
  );

  return (
    <section aria-labelledby="titulo">
      <h2 id="titulo">Cuaderno</h2>
      <p>Tus apuntes, ensayos, recursos e historial se guardan solo en este equipo.</p>
      <div className="datos">
        <div className="dato">
          <label className="interruptor">
            <input
              type="checkbox"
              checked={eleccion.guardarHistorial}
              onChange={(e) => ajustar({ ...eleccion, guardarHistorial: e.target.checked })}
            />
            Guardar el historial
          </label>
          <p className="nota">
            Preguntas, búsquedas y numerales abiertos. Si lo desactivas, lo ya guardado sigue en{' '}
            <Link to="/cuaderno/historial">Historial</Link> hasta que lo borres.
          </p>
        </div>
        <div className="dato">
          <label className="interruptor">
            <input
              type="checkbox"
              checked={eleccion.usarCuaderno}
              onChange={(e) => ajustar({ ...eleccion, usarCuaderno: e.target.checked })}
            />
            Que la IA tenga en cuenta mi cuaderno y mis recursos
          </label>
          <p className="nota">
            Con cada pregunta recibe hasta tres cosas parecidas que hayas escrito, reunido o
            preguntado. Puede citar tus apuntes, ensayos, recursos e investigaciones respondidas,
            siempre como tuyos y como complemento del Catecismo.
          </p>
        </div>
        <div className="dato">
          <label className="interruptor">
            <input
              type="checkbox"
              checked={eleccion.usarCuaderno && eleccion.cuadernoEnNube}
              disabled={!eleccion.usarCuaderno}
              onChange={(e) => ajustar({ ...eleccion, cuadernoEnNube: e.target.checked })}
            />
            También cuando la IA es de nube
          </label>
          <p className="nota">
            Esos fragmentos, también los de tus recursos, saldrían de este equipo hacia el proveedor
            que hayas elegido.
          </p>
        </div>
      </div>
    </section>
  );
}
