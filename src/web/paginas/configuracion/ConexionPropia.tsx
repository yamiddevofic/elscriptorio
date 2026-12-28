import { useState } from 'react';
import { useQuery } from 'urql';
import { NOMBRE_AGENTE } from '../../../dominio/agente.ts';
import { cliente } from '../../cliente.ts';
import { Cargando, FalloDeCarga } from '../../componentes/Estados.tsx';
import { PROBAR_CONEXION, PROVEEDORES, type PruebaVista } from '../../consultas.ts';
import { cambiarIaPropia, useIaPropia } from '../../ia-propia.ts';
import { Prueba } from './Prueba.tsx';

/** Conexión con IA en el sitio público: la elección y la clave son de este navegador. */
export function ConexionPropia() {
  const ia = useIaPropia();
  const [{ data, fetching }, leer] = useQuery({ query: PROVEEDORES });
  if (!data)
    return fetching ? (
      <Cargando texto="Leyendo la configuración…" />
    ) : (
      <FalloDeCarga alReintentar={() => leer({ requestPolicy: 'network-only' })} />
    );
  if (data.proveedores.length === 0)
    return (
      <section aria-labelledby="titulo">
        <h2 id="titulo">Conexión con IA</h2>
        <p>
          Por ahora aquí no responde la IA. Puedes buscar y leer con normalidad en toda la
          biblioteca.
        </p>
      </section>
    );

  const opciones = [
    [false, 'La del sitio', 'Gratis y sin configurar nada. Tiene un límite de preguntas.'],
    [true, 'Tu propia IA', 'Con tu clave y el modelo que prefieras. Lo que gaste va a tu cuenta.'],
  ] as const;
  const elegir = (activa: boolean) => {
    const primero = data.proveedores[0];
    cambiarIaPropia({
      activa,
      ...(!ia.proveedor && primero && { proveedor: primero.id, nombre: primero.nombre }),
    });
  };

  return (
    <section aria-labelledby="titulo">
      <h2 id="titulo">Conexión con IA</h2>
      <div className="origenes" role="radiogroup" aria-labelledby="titulo">
        {opciones.map(([valor, nombre, explica]) => (
          <label key={nombre}>
            <input
              type="radio"
              name="origen"
              aria-labelledby={`nombre-${valor}`}
              aria-describedby={`explica-${valor}`}
              checked={ia.activa === valor}
              onChange={() => elegir(valor)}
            />
            <strong id={`nombre-${valor}`}>{nombre}</strong>
            <span id={`explica-${valor}`}>{explica}</span>
          </label>
        ))}
      </div>
      {ia.activa && (
        <div className="datos">
          <div className="dato">
            <label htmlFor="proveedor">Proveedor</label>
            <select
              id="proveedor"
              value={ia.proveedor}
              onChange={(e) => {
                const p = data.proveedores.find((uno) => uno.id === e.target.value);
                // La clave se dio para el proveedor anterior: no se envía a otro.
                if (p)
                  cambiarIaPropia({ proveedor: p.id, nombre: p.nombre, clave: '', modelo: '' });
              }}
            >
              {data.proveedores.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </div>
          {/* La llave descarta lo escrito y probado al cambiar de proveedor. */}
          <ClaveYModelo
            key={ia.proveedor}
            paginaClaves={data.proveedores.find((p) => p.id === ia.proveedor)?.paginaClaves ?? null}
          />
        </div>
      )}
      <p className="nota">
        Con cualquier IA, aquí {NOMBRE_AGENTE} responde con un catecismo antiguo de dominio público
        y muestra su texto tal cual.
      </p>
    </section>
  );
}

function ClaveYModelo({ paginaClaves }: { paginaClaves: string | null }) {
  const ia = useIaPropia();
  const [clave, setClave] = useState('');
  const [modelo, setModelo] = useState(ia.modelo);
  const [prueba, setPrueba] = useState<PruebaVista>();
  const [probando, setProbando] = useState(false);
  const modelos = prueba?.modelos ?? [];

  const probar = async () => {
    setProbando(true);
    const { data } = await cliente
      .query(
        PROBAR_CONEXION,
        { proveedor: ia.proveedor, clave: ia.clave },
        { requestPolicy: 'network-only' },
      )
      .toPromise();
    setPrueba(data?.probarConexion ?? { bien: false, motivo: 'sin-conexion', modelos: [], ms: 0 });
    setProbando(false);
  };

  return (
    <>
      <form
        className="dato"
        onSubmit={(e) => {
          e.preventDefault();
          cambiarIaPropia({ clave: clave.trim() });
          setClave('');
          setPrueba(undefined);
        }}
      >
        <label htmlFor="clave">Clave</label>
        <div className="fila">
          <input
            id="clave"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={clave}
            placeholder={ia.clave ? 'Escribe otra para cambiarla' : 'Pega aquí tu clave'}
            aria-describedby="clave-estado clave-privacidad"
            onChange={(e) => setClave(e.target.value)}
          />
          <button type="submit" disabled={!clave.trim()}>
            Guardar
          </button>
        </div>
        <p className="nota" id="clave-estado">
          {ia.clave ? (
            <>
              Hay una clave guardada en este navegador.{' '}
              <button
                type="button"
                className="enlace"
                onClick={() => {
                  cambiarIaPropia({ clave: '' });
                  setPrueba(undefined);
                }}
              >
                Borrarla
              </button>
            </>
          ) : (
            paginaClaves && (
              <a href={paginaClaves} target="_blank" rel="noreferrer">
                Conseguir una clave
              </a>
            )
          )}
        </p>
        <label className="interruptor">
          <input
            type="checkbox"
            checked={ia.recordar}
            onChange={(e) => cambiarIaPropia({ recordar: e.target.checked })}
          />
          Recordarla en este navegador
        </label>
        <p className="nota" id="clave-privacidad">
          Si no, se olvida al cerrar la pestaña. No la recuerdes en un equipo compartido. Tu clave
          pasa por nuestro servidor con cada pregunta, solo para llevarla al proveedor, y allí no se
          guarda. Usa una clave con límite de gasto.
        </p>
      </form>
      <Prueba
        prueba={prueba}
        probando={probando}
        desactivado={!ia.clave}
        exito={
          modelos.length > 0
            ? `Conectado: ${modelos.length} modelos disponibles.`
            : 'Conectado, pero no ofrece una lista de modelos.'
        }
        espera="Preguntando al proveedor. No gasta saldo."
        alProbar={probar}
      />
      <form
        className="dato"
        onSubmit={(e) => {
          e.preventDefault();
          cambiarIaPropia({ modelo: modelo.trim() });
        }}
      >
        <label htmlFor="modelo">Modelo</label>
        <div className="fila">
          <input
            id="modelo"
            type="text"
            list="modelos"
            autoComplete="off"
            spellCheck={false}
            value={modelo}
            placeholder="Prueba la conexión para ver la lista"
            onChange={(e) => setModelo(e.target.value)}
          />
          <datalist id="modelos">
            {modelos.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
          <button type="submit" disabled={!modelo.trim() || modelo.trim() === ia.modelo}>
            Guardar
          </button>
        </div>
        <p className="nota" role="status">
          {ia.clave && ia.modelo
            ? `En uso: ${ia.modelo}.`
            : 'Mientras falte la clave o el modelo, responde la IA del sitio.'}
        </p>
      </form>
    </>
  );
}
