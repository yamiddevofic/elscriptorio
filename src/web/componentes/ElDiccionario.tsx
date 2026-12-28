import { Link } from 'react-router';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';

/** La entrada al diccionario desde la Biblioteca. */
export function ElDiccionario() {
  return (
    <section className="tus-recursos">
      <header>
        <h2>Diccionario</h2>
        <p className="nota">
          Las palabras de la fe y lo que significan. {NOMBRE_AGENTE} lo consulta al responder.
        </p>
      </header>
      <div>
        <Link to="/biblioteca/diccionario" viewTransition>
          Abrir el diccionario
        </Link>
      </div>
    </section>
  );
}
