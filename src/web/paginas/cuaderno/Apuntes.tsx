import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { CATECISMOS_ANTIGUOS, rutaAntigua } from '../../../conocimiento/catecismos-antiguos.ts';
import { adjuntar } from '../../../dominio/adjunto.ts';
import { NOMBRE_AGENTE } from '../../../dominio/agente.ts';
import { referencia } from '../../../dominio/cita.ts';
import { llano } from '../../../dominio/palabras.ts';
import { Borrar } from '../../componentes/Borrar.tsx';
import { DeTuCuaderno } from '../../componentes/DeTuCuaderno.tsx';
import { FormularioAnotacionAstete } from '../../componentes/FormularioAnotacionAstete.tsx';
import { FormularioApunte } from '../../componentes/FormularioApunte.tsx';
import { Imagenes } from '../../componentes/Imagenes.tsx';
import type { AnotacionAsteteVista, ApunteVista } from '../../consultas-cuaderno.ts';
import { borrarAnotacionAstete, borrarApunte, useCuaderno } from '../../cuaderno.ts';
import { diaDe } from '../../fechas.ts';
import { compartiendo, preguntando } from '../../pasaje.ts';
import { crearEnsayo } from './ensayos.ts';

/** Subrayados, comentarios y notas sueltas, en una sola lista. */
export function Apuntes() {
  const { apuntes, anotacionesAstete } = useCuaderno();
  const [parametros, ponerParametros] = useSearchParams();
  const navegar = useNavigate();
  const contiene = parametros.get('contiene') ?? '';
  const buscadas = llano(contiene).split(' ').filter(Boolean);
  const visibles = apuntes.filter((a) => {
    const descripciones = a.imagenes.map((i) => i.descripcion).join(' ');
    const suyo = llano(`${a.numero ?? ''} ${a.cita ?? ''} ${a.texto} ${descripciones}`);
    return buscadas.every((p) => suyo.includes(p));
  });
  const secciones = new Map(
    CATECISMOS_ANTIGUOS.find((c) => c.id === 'astete')?.secciones.map((s) => [s.id, s.titulo]) ??
      [],
  );
  const visiblesAstete = anotacionesAstete.filter((a) =>
    buscadas.every((palabra) =>
      llano(`${secciones.get(a.seccion) ?? ''} ${a.cita} ${a.texto}`).includes(palabra),
    ),
  );
  const totalApuntes = apuntes.length + anotacionesAstete.length;

  const escribirEnsayo = async () => {
    const id = await crearEnsayo('Ensayo sin título', visibles.map(comoBloque).join('\n\n'));
    if (id) navegar(`/cuaderno/ensayos/${id}`);
  };

  return (
    <section aria-labelledby="apartado">
      <title>Apuntes · El Scriptorio</title>
      <h2 id="apartado">Apuntes</h2>
      <FormularioApunte rotulo="Nota nueva" guia="Escribe una nota o pega una imagen" />
      {totalApuntes > 0 && (
        <input
          type="search"
          value={contiene}
          aria-label="Buscar en tus apuntes"
          placeholder="Buscar en tus apuntes"
          onChange={(e) =>
            ponerParametros(e.target.value ? { contiene: e.target.value } : {}, { replace: true })
          }
        />
      )}
      {apuntes.length === 0 && anotacionesAstete.length === 0 && (
        <p className="nota">
          Aquí se reúne lo que subrayes y comentes al leer el <Link to="/catecismo">Catecismo</Link>
          , junto con tus notas sueltas.
        </p>
      )}
      {totalApuntes > 0 && visibles.length === 0 && visiblesAstete.length === 0 && (
        <p role="status">Ningún apunte contiene esas palabras.</p>
      )}
      <ul className="fichas">
        {visibles.map((apunte) => (
          <Ficha key={apunte.id} apunte={apunte} />
        ))}
      </ul>
      {visiblesAstete.length > 0 && (
        <section className="apuntes-astete" aria-labelledby="apuntes-astete-titulo">
          <h3 id="apuntes-astete-titulo">Fragmentos de Astete</h3>
          <ul className="fichas">
            {visiblesAstete.map((anotacion) => (
              <FichaAstete
                key={anotacion.id}
                anotacion={anotacion}
                titulo={secciones.get(anotacion.seccion) ?? anotacion.seccion}
              />
            ))}
          </ul>
        </section>
      )}
      {visibles.length > 1 && (
        <button type="button" onClick={escribirEnsayo}>
          Escribir un ensayo con estos {visibles.length} apuntes
        </button>
      )}
      {contiene.trim().length > 3 && visibles.length < 5 && (
        <DeTuCuaderno texto={contiene} titulo="También se parece" />
      )}
    </section>
  );
}

function FichaAstete({ anotacion, titulo }: { anotacion: AnotacionAsteteVista; titulo: string }) {
  const [cambiando, setCambiando] = useState(false);
  const terminar = () => setCambiando(false);
  return (
    <li>
      <p className="ficha-origen">
        <Link to={`${rutaAntigua('astete', anotacion.seccion)}#p-${anotacion.desdeBloque}`}>
          Astete · {titulo}
        </Link>
        <time dateTime={anotacion.actualizado}>{diaDe(anotacion.actualizado)}</time>
      </p>
      <blockquote>{anotacion.cita}</blockquote>
      {cambiando ? (
        <FormularioAnotacionAstete
          rango={anotacion}
          cita={anotacion.cita}
          anotacion={anotacion}
          alTerminar={terminar}
          alCancelar={terminar}
        />
      ) : (
        <>
          {anotacion.texto && <p className="ficha-texto">{anotacion.texto}</p>}
          <p className="ficha-acciones">
            <button type="button" className="enlace" onClick={() => setCambiando(true)}>
              {anotacion.texto ? 'Cambiar comentario' : 'Comentar'}
            </button>
            <Borrar
              texto="Quitar subrayado"
              confirmar="Sí, quitar"
              alBorrar={() => void borrarAnotacionAstete(anotacion.id)}
            />
          </p>
        </>
      )}
    </li>
  );
}

const comoBloque = ({ numero, cita, texto }: ApunteVista) =>
  [
    cita && `${cita.replace(/^/gm, '> ')}${numero ? `\n> (CEC ${numero})` : ''}`,
    texto + (numero && !cita ? ` (CEC ${numero})` : ''),
  ]
    .filter(Boolean)
    .join('\n\n');

function Ficha({ apunte }: { apunte: ApunteVista }) {
  const { id, numero, cita, texto, imagenes, actualizado } = apunte;
  const [cambiando, setCambiando] = useState(false);
  const terminar = () => setCambiando(false);
  const origen = numero ? `Apunte sobre el numeral ${numero} del Catecismo` : 'Nota personal';

  return (
    <li>
      <p className="ficha-origen">
        {numero ? <Link to={`/catecismo/${numero}`}>Catecismo {numero}</Link> : 'Nota'}
        <time dateTime={actualizado}>{diaDe(actualizado)}</time>
      </p>
      {cita && (
        <blockquote
          data-origen={numero ? `Catecismo, numeral ${numero}` : origen}
          data-del-numeral={numero ?? undefined}
        >
          {cita}
        </blockquote>
      )}
      {cambiando ? (
        <FormularioApunte
          apunte={apunte}
          rotulo="Texto del apunte"
          alTerminar={terminar}
          alCancelar={terminar}
        />
      ) : (
        <>
          {texto && (
            <p className="ficha-texto" data-origen={origen} data-del-numeral={numero ?? undefined}>
              {texto}
            </p>
          )}
          <Imagenes imagenes={imagenes} />
          <p className="ficha-acciones">
            <button type="button" className="enlace" onClick={() => setCambiando(true)}>
              {texto ? 'Cambiar' : 'Comentar'}
            </button>
            {(cita || texto) && (
              <button
                type="button"
                className="enlace"
                onClick={() =>
                  preguntando.poner(
                    adjuntar(
                      origen,
                      [cita && `«${cita}»`, texto].filter(Boolean).join('\n'),
                      numero,
                    ),
                  )
                }
              >
                Preguntar a {NOMBRE_AGENTE}
              </button>
            )}
            <button
              type="button"
              className="enlace"
              onClick={() =>
                compartiendo.poner({
                  titulo: numero ? `Catecismo ${numero}` : 'Nota',
                  texto: [cita && `«${cita}»`, texto].filter(Boolean).join('\n\n'),
                  referencia: numero ? referencia(numero) : 'Nota personal',
                  url: null,
                })
              }
            >
              Compartir
            </button>
            <Borrar alBorrar={() => borrarApunte(id)} />
          </p>
        </>
      )}
    </li>
  );
}
