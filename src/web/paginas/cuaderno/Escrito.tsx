import { Fragment } from 'react';
import { Link } from 'react-router';
import { referencia, tramo } from '../../../dominio/cita.ts';
import { leerEscrito, numeralesCitados, type Trozo } from '../../../dominio/escrito.ts';

function Trozos({ trozos }: { trozos: Trozo[] }) {
  return trozos.map((t, i) => {
    const clave = `${i}`;
    if (t.tipo === 'fuerte') return <strong key={clave}>{t.texto}</strong>;
    if (t.tipo === 'enfasis') return <em key={clave}>{t.texto}</em>;
    if (t.tipo === 'cita') {
      return (
        <Link key={clave} to={`/catecismo/${tramo(t.desde, t.hasta)}`}>
          {t.texto}
        </Link>
      );
    }
    return <Fragment key={clave}>{t.texto}</Fragment>;
  });
}

/** El ensayo como se lee y se imprime, con los numerales que cita al final. */
export function Escrito({ titulo, cuerpo }: { titulo: string; cuerpo: string }) {
  const citados = numeralesCitados(cuerpo);
  return (
    <div className="escrito-final">
      <h1>{titulo || 'Ensayo sin título'}</h1>
      {leerEscrito(cuerpo).map((bloque, i) => {
        const clave = `${i}`;
        if ('partes' in bloque) {
          const Parte = bloque.tipo === 'lista' ? 'li' : 'p';
          const partes = bloque.partes.map((parte, j) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: es solo lectura.
            <Parte key={j}>
              <Trozos trozos={parte} />
            </Parte>
          ));
          return bloque.tipo === 'lista' ? (
            <ul key={clave}>{partes}</ul>
          ) : (
            <blockquote key={clave}>{partes}</blockquote>
          );
        }
        const contenido = <Trozos trozos={bloque.trozos} />;
        if (bloque.tipo === 'titulo') return <h2 key={clave}>{contenido}</h2>;
        return <p key={clave}>{contenido}</p>;
      })}
      {citados.length > 0 && (
        <footer>
          <h2>Numerales citados</h2>
          <p>
            {referencia(citados[0]?.desde ?? 1, citados[0]?.hasta)}
            {citados.slice(1).map((c) => `; ${tramo(c.desde, c.hasta)}`)}. Edición oficial en
            vatican.va.
          </p>
        </footer>
      )}
    </div>
  );
}
