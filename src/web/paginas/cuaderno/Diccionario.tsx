import '../../estilos/cuaderno.css';
import '../../estilos/recursos.css';
import '../../estilos/diccionario.css';
import { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { NOMBRE_AGENTE } from '../../../dominio/agente.ts';
import { Cargando, FalloDeCarga } from '../../componentes/Estados.tsx';
import { FormularioTermino } from '../../componentes/FormularioTermino.tsx';
import {
  aprobarTermino,
  borrarTermino,
  buscarTerminos,
  delGrupo,
  GRUPOS,
  type Grupo,
  inicialDe,
  useDiccionario,
} from '../../diccionario.ts';
import { FichaTermino } from './FichaTermino.tsx';

/** Con más resultados conviene afinar la búsqueda. */
const A_LA_VISTA = 40;

/** Las palabras de la fe: buscarlas, corregirlas y añadir las que falten. */
export function Diccionario() {
  const { terminos, fallo, reintentar } = useDiccionario();
  const [filtro, setFiltro] = useSearchParams();
  const [aviso, setAviso] = useState('');
  const nuevo = useRef<HTMLDetailsElement>(null);
  const busca = filtro.get('busca') ?? '';
  const grupo = (GRUPOS.find(([g]) => g === filtro.get('grupo'))?.[0] ?? 'todos') as Grupo;

  const cambiar = (cambios: Record<string, string>) =>
    setFiltro(
      (previo) => {
        for (const [clave, valor] of Object.entries(cambios))
          if (valor) previo.set(clave, valor);
          else previo.delete(clave);
        return previo;
      },
      { replace: true, preventScrollReset: true },
    );

  const delTema = useMemo(() => delGrupo(terminos ?? [], grupo), [terminos, grupo]);
  const letras = useMemo(() => [...new Set(delTema.map((t) => inicialDe(t.termino)))], [delTema]);
  const pedida = filtro.get('letra') ?? '';
  const letra = letras.includes(pedida) ? pedida : (letras[0] ?? '');
  const hallados = useMemo(
    () =>
      busca.trim()
        ? buscarTerminos(delTema, busca)
        : delTema.filter((t) => inicialDe(t.termino) === letra),
    [delTema, busca, letra],
  );
  const visibles = busca.trim() ? hallados.slice(0, A_LA_VISTA) : hallados;
  const porRevisar = terminos?.filter((t) => t.estado === 'borrador').length ?? 0;

  return (
    <div className="hoja recursos diccionario">
      <title>Diccionario · El Scriptorio</title>
      <p className="miga">
        <Link to="/biblioteca" viewTransition>
          Biblioteca
        </Link>
      </p>
      <h1>Diccionario</h1>
      <p className="entrada">
        Las palabras de la fe, con la frase del Catecismo que las define. Corrige lo que quieras y
        añade las que falten: {NOMBRE_AGENTE} lo consulta al responder.
      </p>
      <div className="filtros">
        <input
          type="search"
          value={busca}
          aria-label="Buscar en el diccionario"
          placeholder="Buscar una palabra"
          onChange={(e) => cambiar({ busca: e.target.value })}
        />
        <fieldset>
          <legend className="solo-lector">Qué mostrar</legend>
          {GRUPOS.map(([valor, nombre]) => (
            <label key={valor}>
              <input
                type="radio"
                name="grupo"
                checked={grupo === valor}
                onChange={() => cambiar({ grupo: valor === 'todos' ? '' : valor, letra: '' })}
              />
              {valor === 'borrador' && terminos ? `${nombre} (${porRevisar})` : nombre}
            </label>
          ))}
        </fieldset>
      </div>
      <details className="recurso recurso-nuevo" ref={nuevo}>
        <summary>Añadir una palabra</summary>
        <FormularioTermino
          alGuardar={(nombre) => {
            if (nuevo.current) nuevo.current.open = false;
            setAviso(`«${nombre}» ya está en el diccionario.`);
            void reintentar();
            cambiar({ busca: nombre, grupo: '', letra: '' });
          }}
        />
      </details>
      <p role="status" className="nota">
        {aviso}
      </p>
      {fallo && <FalloDeCarga alReintentar={reintentar} />}
      {!terminos && !fallo && <Cargando texto="Abriendo el diccionario…" />}
      {terminos && !busca.trim() && letras.length > 1 && (
        <nav className="letras" aria-label="Letras">
          {letras.map((l) => (
            <button
              type="button"
              key={l}
              aria-current={l === letra || undefined}
              onClick={() => cambiar({ letra: l })}
            >
              {l}
            </button>
          ))}
        </nav>
      )}
      {terminos && (
        <h2 className="diccionario-titulo">
          {busca.trim()
            ? hallados.length === 1
              ? '1 resultado'
              : `${hallados.length} resultados`
            : letra || 'Nada por aquí'}
        </h2>
      )}
      {terminos && busca.trim() && hallados.length === 0 && (
        <p>«{busca.trim()}» todavía no está. Puedes añadirla arriba.</p>
      )}
      {terminos && !busca.trim() && delTema.length === 0 && (
        <p>
          {grupo === 'revisado'
            ? 'Aquí verás las palabras que añadas, corrijas o apruebes.'
            : 'No queda ninguna por revisar.'}
        </p>
      )}
      <ul className="terminos">
        {visibles.map((t) => (
          <FichaTermino
            key={t.clave}
            termino={t}
            alGuardar={(nombre) => {
              setAviso(`Guardaste «${nombre}».`);
              void reintentar();
            }}
            alAprobar={async () => {
              const guardado = await aprobarTermino(t.clave);
              if (guardado) void reintentar();
              setAviso(
                guardado
                  ? `Aprobaste «${t.termino}». ${NOMBRE_AGENTE} ya puede usarlo.`
                  : 'No se pudo aprobar.',
              );
            }}
            alBorrar={async () => {
              const guardado = await borrarTermino(t.clave);
              if (guardado) void reintentar();
              setAviso(
                guardado
                  ? t.dePartida
                    ? `«${t.termino}» volvió a su definición original.`
                    : `Borraste «${t.termino}».`
                  : 'No se pudo borrar.',
              );
            }}
          />
        ))}
      </ul>
      {hallados.length > visibles.length && (
        <p className="nota">
          Se ven los primeros {A_LA_VISTA}. Escribe algo más para afinar la búsqueda.
        </p>
      )}
    </div>
  );
}
