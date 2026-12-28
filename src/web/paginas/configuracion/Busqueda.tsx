import { useEffect } from 'react';
import { useMutation, useQuery } from 'urql';
import { AJUSTAR_BUSQUEDA, INDICE, OLLAMA, PREPARAR_INDICE } from '../../consultas-ajustes.ts';
import { useAjustes } from './Configuracion.tsx';
import { useEleccion } from './eleccion.ts';

const CADA = 4000;

/** Búsqueda por significado: si se usa, con qué modelo y cuánto falta para que esté lista. */
export function Busqueda() {
  const ajustes = useAjustes();
  const [{ data }] = useQuery({ query: OLLAMA });
  const [{ data: datos }, releer] = useQuery({ query: INDICE, requestPolicy: 'network-only' });
  const [, guardar] = useMutation(AJUSTAR_BUSQUEDA);
  const [{ activa, modelo }, ajustar] = useEleccion(
    { activa: ajustes.busquedaPorSignificado, modelo: ajustes.modeloEmbeddings },
    guardar,
  );
  const [, preparar] = useMutation(PREPARAR_INDICE);
  const indice = datos?.indice;
  const modelos = data?.ollama.modelos.filter((m) => m.vectoriza) ?? [];
  const nombres = [...new Set([modelo, ...modelos.map((m) => m.nombre.replace(/:latest$/, ''))])];
  const instalado = modelos.some((m) => m.nombre.replace(/:latest$/, '') === modelo);

  useEffect(() => {
    if (!indice?.enMarcha) return;
    const reloj = setInterval(() => releer({ requestPolicy: 'network-only' }), CADA);
    return () => clearInterval(reloj);
  }, [indice?.enMarcha, releer]);

  const marcha = async (enMarcha: boolean) => {
    await preparar({ enMarcha });
    releer({ requestPolicy: 'network-only' });
  };
  const listo = indice && indice.total > 0 && indice.hechos === indice.total;
  const faltan = indice ? indice.total - indice.hechos : 0;

  return (
    <section aria-labelledby="titulo">
      <h2 id="titulo">Búsqueda por significado</h2>
      <p>
        Encuentra pasajes aunque uses otras palabras: «bebés» llega a los numerales sobre el
        bautismo de niños. Todo se calcula en este equipo.
      </p>
      <label className="interruptor">
        <input
          type="checkbox"
          checked={activa}
          onChange={(e) => ajustar({ activa: e.target.checked, modelo })}
        />
        Usar la búsqueda por significado
      </label>

      {activa && (
        <div className="datos">
          <div className="dato">
            <label htmlFor="embeddings">Modelo de embeddings</label>
            <select
              id="embeddings"
              value={modelo}
              onChange={async (e) => {
                await ajustar({ activa, modelo: e.target.value });
                releer({ requestPolicy: 'network-only' });
              }}
            >
              {nombres.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            {data && !instalado && (
              <p className="nota">
                No está instalado en Ollama. Añádelo con <code>ollama pull {modelo}</code>.
              </p>
            )}
          </div>
          {indice && (
            <div className="dato">
              <label htmlFor="indice">Preparación del Catecismo</label>
              <progress id="indice" value={indice.hechos} max={indice.total || 1} />
              <p className="nota">
                {listo
                  ? 'Listo: todos los numerales se pueden buscar por significado.'
                  : `${indice.hechos.toLocaleString('es-CO')} de ${indice.total.toLocaleString('es-CO')} numerales. ${
                      indice.enMarcha
                        ? `Quedan unos ${Math.max(1, Math.round(faltan / 60))} minutos; puedes seguir usando la aplicación.`
                        : 'Mientras tanto se busca por palabras.'
                    }`}
              </p>
              {indice.fallo && !indice.enMarcha && (
                <p role="alert">
                  Se interrumpió. Comprueba que Ollama esté en marcha; seguirá donde quedó.
                </p>
              )}
              {!listo && (
                <button type="button" onClick={() => marcha(!indice.enMarcha)}>
                  {indice.enMarcha ? 'Pausar' : indice.hechos > 0 ? 'Continuar' : 'Preparar'}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
