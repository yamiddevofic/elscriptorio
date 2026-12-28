import { Link } from 'react-router';

export function NoEncontrada() {
  return (
    <article className="hoja hoja-texto">
      <title>Página no encontrada · El Scriptorio</title>
      <h1>Esta página no existe</h1>
      <p>Puede que la dirección tenga un error o que el contenido haya cambiado de lugar.</p>
      <p>
        <Link to="/" viewTransition>
          Volver al escritorio
        </Link>
      </p>
    </article>
  );
}

export function FalloInesperado() {
  return (
    <article className="hoja hoja-texto" role="alert">
      <title>Algo falló · El Scriptorio</title>
      <h1>Algo falló al mostrar esta página</h1>
      <p>
        <a href="/">Recargar El Scriptorio</a>
      </p>
    </article>
  );
}
