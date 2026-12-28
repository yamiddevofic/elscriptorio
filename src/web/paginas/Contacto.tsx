import '../estilos/contacto.css';
import { FormularioPqrs } from '../componentes/FormularioPqrs.tsx';
import { CANALES } from '../contacto.ts';

/** Cómo escribir a quien mantiene la aplicación. */
export function Contacto() {
  return (
    <div className="hoja contacto">
      <title>Contacto · El Scriptorio</title>
      <h1>Contacto</h1>
      <div className="contacto-canales">
        <p className="destacado">¿Se te ocurrió algo o necesitas una mano?</p>
        <p>
          Cuéntanos con confianza: una duda, un error que viste, una idea para mejorar o un
          comentario. Todo nos sirve.
        </p>
        <ul>
          {CANALES.map((canal) => (
            <li key={canal.url}>
              <span>{canal.nombre}</span>
              <a href={canal.url}>{canal.valor}</a>
            </li>
          ))}
        </ul>
      </div>
      <FormularioPqrs />
    </div>
  );
}
