import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { usePregunta } from '../../componentes/Acciones.tsx';
import { Borrar } from '../../componentes/Borrar.tsx';
import {
  BORRAR_ENTRADA,
  BORRAR_HISTORIAL,
  clienteCuaderno,
  type EntradaVista,
  HISTORIAL,
} from '../../consultas-cuaderno.ts';
import { aParrafos, empezarDeNuevo, enviar, type Parte, visitaActual } from '../../estudio.ts';
import { horaDe, porDias } from '../../fechas.ts';

const TIPOS = [
  ['', 'Todo'],
  ['pregunta', 'Preguntas'],
  ['consulta', 'Búsquedas'],
  ['numeral', 'Lecturas'],
] as const;

/** Las que trae el servidor de una vez. */
const PAGINA = 30;
const REPOSO = 200;

export function Historial() {
  const [parametros, ponerParametros] = useSearchParams();
  const tipo = parametros.get('tipo') ?? '';
  const contiene = parametros.get('contiene') ?? '';
  const [entradas, setEntradas] = useState<EntradaVista[] | null>(null);
  const [quedan, setQuedan] = useState(false);
  const [fallo, setFallo] = useState(false);

  const traer = useCallback(
    async (ultima?: EntradaVista) => {
      const { data } = await clienteCuaderno
        .query(
          HISTORIAL,
          {
            ...(tipo && { tipo }),
            ...(contiene.trim() && { contiene }),
            ...(ultima && { trasId: ultima.id, trasFecha: ultima.fecha }),
          },
          { requestPolicy: 'network-only' },
        )
        .toPromise();
      return data?.historial ?? null;
    },
    [tipo, contiene],
  );

  useEffect(() => {
    let vigente = true;
    const reloj = setTimeout(async () => {
      const nuevas = await traer();
      if (!vigente) return;
      setFallo(!nuevas);
      setEntradas(nuevas ?? []);
      setQuedan(nuevas?.length === PAGINA);
    }, REPOSO);
    return () => {
      vigente = false;
      clearTimeout(reloj);
    };
  }, [traer]);

  const cambiar = (nombre: string, valor: string) =>
    ponerParametros(
      (previos) => {
        const nuevos = new URLSearchParams(previos);
        if (valor) nuevos.set(nombre, valor);
        else nuevos.delete(nombre);
        return nuevos;
      },
      { replace: true },
    );

  const verMas = async () => {
    const nuevas = await traer(entradas?.at(-1));
    setFallo(!nuevas);
    if (!nuevas) return;
    setEntradas([...(entradas ?? []), ...nuevas]);
    setQuedan(nuevas.length === PAGINA);
  };

  const borrar = async (id: number) => {
    const { error } = await clienteCuaderno.mutation(BORRAR_ENTRADA, { id }).toPromise();
    setFallo(!!error);
    if (!error) setEntradas((e) => e?.filter((x) => x.id !== id) ?? null);
  };
  const borrarTodo = async () => {
    const { error } = await clienteCuaderno.mutation(BORRAR_HISTORIAL, {}).toPromise();
    setFallo(!!error);
    if (error) return;
    setEntradas([]);
    setQuedan(false);
  };

  const filtrado = !!(tipo || contiene.trim());
  return (
    <section aria-labelledby="apartado">
      <title>Historial · El Scriptorio</title>
      <h2 id="apartado">Historial</h2>
      <div className="filtros">
        <fieldset>
          <legend className="solo-lector">Qué mostrar</legend>
          {TIPOS.map(([valor, nombre]) => (
            <label key={valor}>
              <input
                type="radio"
                name="tipo"
                checked={tipo === valor}
                onChange={() => cambiar('tipo', valor)}
              />
              {nombre}
            </label>
          ))}
        </fieldset>
        <input
          type="search"
          value={contiene}
          aria-label="Buscar en el historial"
          placeholder="Buscar en el historial"
          onChange={(e) => cambiar('contiene', e.target.value)}
        />
      </div>
      {fallo && <p role="alert">No hubo respuesta del servidor. Inténtalo de nuevo.</p>}
      {entradas?.length === 0 && !fallo && (
        <p role="status">
          {filtrado
            ? 'Nada coincide con ese filtro.'
            : 'Aquí aparecerá lo que preguntes, busques y leas.'}
        </p>
      )}
      {porDias(entradas ?? [], (e) => e.fecha).map(([dia, suyas]) => (
        <section key={dia} className="dia" aria-label={dia}>
          <h3>{dia}</h3>
          <ul>
            {suyas.map((e) => (
              <Entrada key={e.id} entrada={e} alBorrar={() => borrar(e.id)} />
            ))}
          </ul>
        </section>
      ))}
      {quedan && (
        <button type="button" onClick={verMas}>
          Ver más
        </button>
      )}
      <p className="nota">
        Solo se guarda en este equipo. Puedes{' '}
        <Link to="/configuracion/cuaderno">dejar de guardarlo</Link>
        {!!entradas?.length && !filtrado && (
          <>
            {' o '}
            <Borrar
              texto="borrarlo todo"
              confirmar="sí, borrar todo el historial"
              alBorrar={borrarTodo}
            />
          </>
        )}
        .
      </p>
    </section>
  );
}

function Entrada({ entrada, alBorrar }: { entrada: EntradaVista; alBorrar(): void }) {
  const { tipo, texto, partes, veces, fecha } = entrada;
  const navegar = useNavigate();
  const preparar = usePregunta();
  const buscar = () => {
    empezarDeNuevo();
    enviar(texto, 'consulta');
    navegar('/estudio', { viewTransition: true, state: visitaActual() });
  };

  return (
    <li>
      <div className="entrada-historial">
        {tipo === 'numeral' && <Link to={`/catecismo/${texto}`}>Catecismo {texto}</Link>}
        {tipo === 'consulta' && (
          <button type="button" className="enlace" onClick={buscar}>
            {texto}
          </button>
        )}
        {tipo === 'pregunta' &&
          (partes.length > 0 ? (
            <Respondida texto={texto} partes={partes} alRepetir={() => preparar(texto)} />
          ) : (
            <button type="button" className="enlace" onClick={() => preparar(texto)}>
              {texto}
            </button>
          ))}
      </div>
      <small>
        {veces > 1 && `${veces} veces · `}
        <time dateTime={fecha}>{horaDe(fecha)}</time>
      </small>
      <Borrar texto="Borrar" etiqueta={`Borrar «${texto}» del historial`} alBorrar={alBorrar} />
    </li>
  );
}

interface PropsRespondida {
  texto: string;
  partes: EntradaVista['partes'];
  alRepetir(): void;
}

function Respondida({ texto, partes, alRepetir }: PropsRespondida) {
  const suyas = partes.map(
    (p): Parte =>
      p.numero === null
        ? { tipo: 'texto', texto: p.texto ?? '' }
        : { tipo: 'cita', numero: p.numero },
  );
  return (
    <details>
      <summary>{texto}</summary>
      <div className="redaccion" data-pregunta={texto}>
        {aParrafos(suyas).map((parrafo, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: la respuesta guardada no cambia.
          <p key={i}>
            {parrafo.map((p, j) =>
              p.tipo === 'texto' ? (
                p.texto
              ) : (
                <Link
                  // biome-ignore lint/suspicious/noArrayIndexKey: ídem.
                  key={j}
                  to={`/catecismo/${p.numero}`}
                  className="llamada"
                  data-cita={p.numero}
                >
                  {p.numero}
                </Link>
              ),
            )}
          </p>
        ))}
      </div>
      <p className="nota">
        Redactado por IA.{' '}
        <button type="button" className="enlace" onClick={alRepetir}>
          Volver a preguntar
        </button>
      </p>
    </details>
  );
}
