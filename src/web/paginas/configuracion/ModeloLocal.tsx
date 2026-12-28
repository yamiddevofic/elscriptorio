import { useEffect } from 'react';
import { useMutation, useQuery } from 'urql';
import { ListaDeAvisos } from '../../componentes/AvisosDelEquipo.tsx';
import { ELEGIR_MODELO_LOCAL, EQUIPO, OLLAMA, PROBAR_LOCAL } from '../../consultas-ajustes.ts';
import { useAjustes } from './Configuracion.tsx';
import { useEleccion } from './eleccion.ts';
import { Prueba } from './Prueba.tsx';

const REVISION = 15_000;

/** Detecta Ollama, deja elegir entre lo instalado y comprueba que responda. */
export function ModeloLocal() {
  const { modeloLocal } = useAjustes();
  const [{ data, fetching }, detectar] = useQuery({ query: OLLAMA });
  const [, guardar] = useMutation(ELEGIR_MODELO_LOCAL);
  const [prueba, probar] = useMutation(PROBAR_LOCAL);
  const ollama = data?.ollama;
  const modelos = ollama?.modelos.filter((m) => m.redacta) ?? [];
  const [actual, elegir] = useEleccion(modeloLocal ?? modelos[0]?.nombre, (modelo) =>
    modelo ? guardar({ modelo }) : undefined,
  );
  const [{ data: equipo }, revisar] = useQuery({
    query: EQUIPO,
    variables: { modelo: actual ?? null },
    requestPolicy: 'cache-and-network',
    pause: !ollama?.disponible,
  });
  // Al conectar el cargador o cerrar programas, el aviso se va solo.
  useEffect(() => {
    if (!ollama?.disponible) return;
    const reloj = setInterval(() => {
      if (!document.hidden) revisar({ requestPolicy: 'network-only' });
    }, REVISION);
    return () => clearInterval(reloj);
  }, [ollama?.disponible, revisar]);

  return (
    <div className="datos">
      <h3>Ollama en este equipo</h3>
      <p role="status">
        {fetching
          ? 'Buscando Ollama…'
          : ollama?.disponible
            ? `Detectado: versión ${ollama.version}, en ${ollama.url}.`
            : `No responde en ${ollama?.url ?? 'este equipo'}. Ábrelo o instálalo desde ollama.com.`}{' '}
        <button
          type="button"
          className="enlace"
          onClick={() => {
            detectar({ requestPolicy: 'network-only' });
            revisar({ requestPolicy: 'network-only' });
          }}
        >
          Volver a detectar
        </button>
      </p>

      {ollama?.disponible && modelos.length === 0 && (
        <p>
          No hay ningún modelo que redacte. Instala uno desde la terminal, por ejemplo con{' '}
          <code>ollama pull llama3.2:3b</code>.
        </p>
      )}
      {modelos.length > 0 && (
        <>
          <fieldset className="lista">
            <legend>Modelo que redacta</legend>
            {modelos.map((m) => (
              <label key={m.nombre}>
                <input
                  type="radio"
                  name="modelo"
                  checked={actual === m.nombre}
                  onChange={() => elegir(m.nombre)}
                />
                <strong>{m.nombre}</strong>
                <span>
                  {m.gigas.toLocaleString('es-CO')} GB{m.parametros && ` · ${m.parametros}`}
                </span>
              </label>
            ))}
          </fieldset>
          <p className="nota">
            Un modelo más grande redacta mejor, pero necesita más memoria y tarda más. Sin tarjeta
            gráfica, cada respuesta suele pasar de un minuto, y en modo de ahorro de energía tarda
            varias veces más.
          </p>
          <ListaDeAvisos avisos={equipo?.equipo ?? []} titulo="Antes de usarlo en este equipo" />
          <Prueba
            prueba={prueba.data?.prueba}
            probando={prueba.fetching}
            exito="El modelo respondió."
            espera="Cargando el modelo en memoria. La primera vez tarda más."
            alProbar={() => actual && probar({ modelo: actual })}
          />
        </>
      )}
    </div>
  );
}
