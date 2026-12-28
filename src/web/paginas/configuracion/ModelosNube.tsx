import { type FormEvent, useState } from 'react';
import { useMutation } from 'urql';
import {
  BORRAR_CLAVE,
  ELEGIR_MODELO_NUBE,
  ELEGIR_PROVEEDOR,
  GUARDAR_CLAVE,
  GUARDAR_URL,
  PROBAR_NUBE,
  type ProveedorVista,
} from '../../consultas-ajustes.ts';
import { useAjustes } from './Configuracion.tsx';
import { useEleccion } from './eleccion.ts';
import { Prueba } from './Prueba.tsx';

/** Proveedor, clave y modelo, en ese orden: cada paso depende del anterior. */
export function ModelosNube() {
  const { proveedor: guardado, proveedores, urlPropia } = useAjustes();
  const [, guardar] = useMutation(ELEGIR_PROVEEDOR);
  const [proveedor, elegir] = useEleccion(guardado, (p) => guardar({ proveedor: p }));
  const actual = proveedores.find((p) => p.id === proveedor);

  return (
    <div className="datos">
      <h3>Proveedor de nube</h3>
      <div className="dato">
        <label htmlFor="proveedor">Proveedor</label>
        <select id="proveedor" value={proveedor} onChange={(e) => elegir(e.target.value)}>
          {proveedores.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
              {p.clave === 'ninguna' ? '' : ' ✓'}
            </option>
          ))}
        </select>
      </div>
      {/* La llave descarta lo escrito y probado al cambiar de proveedor. */}
      {actual && (
        <div key={actual.id} className="datos">
          {actual.id === 'otro' && <Direccion inicial={urlPropia} />}
          <Clave proveedor={actual} />
          <Modelo proveedor={actual} />
        </div>
      )}
    </div>
  );
}

const mensajeDe = (error: { graphQLErrors: { message: string }[] } | undefined) =>
  error && (error.graphQLErrors[0]?.message ?? 'No se pudo guardar.');

function Direccion({ inicial }: { inicial: string }) {
  const [url, setUrl] = useState(inicial);
  const [{ error, fetching }, guardar] = useMutation(GUARDAR_URL);
  return (
    <form
      className="dato"
      onSubmit={(e) => {
        e.preventDefault();
        guardar({ url });
      }}
    >
      <label htmlFor="direccion">Dirección de la API</label>
      <div className="fila">
        <input
          id="direccion"
          type="text"
          inputMode="url"
          value={url}
          placeholder="https://…/v1"
          onChange={(e) => setUrl(e.target.value)}
        />
        <button type="submit" disabled={fetching || !url.trim() || url === inicial}>
          Guardar
        </button>
      </div>
      {error && <p role="alert">{mensajeDe(error)}</p>}
    </form>
  );
}

function Clave({ proveedor: p }: { proveedor: ProveedorVista }) {
  const [clave, setClave] = useState('');
  const [{ error, fetching }, guardar] = useMutation(GUARDAR_CLAVE);
  const [, borrar] = useMutation(BORRAR_CLAVE);

  const alGuardar = async (evento: FormEvent) => {
    evento.preventDefault();
    const { error: fallo } = await guardar({ proveedor: p.id, clave });
    if (!fallo) setClave('');
  };

  return (
    <form className="dato" onSubmit={alGuardar}>
      <label htmlFor="clave">Clave</label>
      <div className="fila">
        <input
          id="clave"
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={clave}
          placeholder={p.clave === 'ninguna' ? 'Pega aquí tu clave' : 'Escribe otra para cambiarla'}
          aria-describedby="clave-estado"
          onChange={(e) => setClave(e.target.value)}
        />
        <button type="submit" disabled={fetching || !clave.trim()}>
          Guardar
        </button>
      </div>
      <p className="nota" id="clave-estado">
        {p.clave === 'guardada' && (
          <>
            Hay una clave guardada en este equipo.{' '}
            <button type="button" className="enlace" onClick={() => borrar({ proveedor: p.id })}>
              Borrarla
            </button>
          </>
        )}
        {p.clave === 'entorno' && `Se usa la clave de ${p.variable}.`}
        {p.clave === 'ninguna' &&
          (p.paginaClaves ? (
            <a href={p.paginaClaves} target="_blank" rel="noreferrer">
              Conseguir una clave
            </a>
          ) : (
            'Déjala vacía si el servicio no la pide.'
          ))}
      </p>
      {error && <p role="alert">{mensajeDe(error)}</p>}
    </form>
  );
}

function Modelo({ proveedor: p }: { proveedor: ProveedorVista }) {
  const [modelo, setModelo] = useState(p.modelo ?? '');
  const [{ error, fetching }, guardar] = useMutation(ELEGIR_MODELO_NUBE);
  const [prueba, probar] = useMutation(PROBAR_NUBE);
  const lista = prueba.data?.prueba.modelos ?? [];

  return (
    <>
      <Prueba
        prueba={prueba.data?.prueba}
        probando={prueba.fetching}
        exito={
          lista.length > 0
            ? `Conectado: ${lista.length} modelos disponibles.`
            : 'Conectado, pero no ofrece una lista de modelos.'
        }
        espera="Preguntando al proveedor. No gasta saldo."
        alProbar={() => probar({ proveedor: p.id })}
      />
      <form
        className="dato"
        onSubmit={(e) => {
          e.preventDefault();
          guardar({ proveedor: p.id, modelo });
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
            {lista.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
          <button type="submit" disabled={fetching || !modelo.trim() || modelo === p.modelo}>
            Guardar
          </button>
        </div>
        <p className="nota">
          {p.modelo ? `En uso: ${p.modelo}. ` : ''}
          {p.id === 'anthropic'
            ? 'El tope de gasto mensual se calcula con los precios de Claude.'
            : 'El tope en dólares no cubre a este proveedor: pon un límite de gasto en tu cuenta.'}
        </p>
        {error && <p role="alert">{mensajeDe(error)}</p>}
      </form>
    </>
  );
}
