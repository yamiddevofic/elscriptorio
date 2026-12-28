import '../../estilos/configuracion.css';
import { Link, Navigate, NavLink, Outlet, useMatch, useOutletContext } from 'react-router';
import { Provider, useQuery } from 'urql';
import { Cargando, FalloDeCarga } from '../../componentes/Estados.tsx';
import { AJUSTES, type AjustesVista, clienteAjustes } from '../../consultas-ajustes.ts';
import { useModoLocal } from '../../usos.ts';
import { ConexionPropia } from './ConexionPropia.tsx';

/** Los que cambian el servidor solo existen en modo local (`true`). */
const APARTADOS = [
  ['', 'Conexión con IA', false],
  ['busqueda', 'Búsqueda', true],
  ['cuaderno', 'Cuaderno', true],
  ['apariencia', 'Apariencia', false],
] as const;

export const useAjustes = () => useOutletContext<AjustesVista>();

/** Marco común. Cada apartado decide una sola cosa y vive en su propia página. */
export function Configuracion() {
  const { local } = useModoLocal();
  return (
    <div className="hoja con-lateral configuracion">
      <title>Configuración · El Scriptorio</title>
      <h1>Configuración</h1>
      <nav className="lateral" aria-label="Apartados de configuración">
        {APARTADOS.filter(([, , soloLocal]) => local || !soloLocal).map(([ruta, nombre]) => (
          <NavLink key={ruta} to={ruta ? `/configuracion/${ruta}` : '/configuracion'} end>
            {nombre}
          </NavLink>
        ))}
        <Link to="/acerca">Acerca de</Link>
      </nav>
      <Outlet />
    </div>
  );
}

/** Los apartados de IA leen del servidor; la apariencia no lo necesita. */
export function ConAjustes() {
  const { local, fallo, reintentar } = useModoLocal();
  const enConexion = useMatch('/configuracion');
  if (fallo) return <FalloDeCarga alReintentar={reintentar} />;
  if (local === null) return <Cargando texto="Leyendo la configuración…" />;
  // En el sitio público nadie ajusta el servidor: cada visitante conecta su propia IA.
  if (!local) return enConexion ? <ConexionPropia /> : <Navigate to="/configuracion" replace />;
  return (
    <Provider value={clienteAjustes}>
      <Apartado />
    </Provider>
  );
}

function Apartado() {
  const [{ data, fetching }, leer] = useQuery({ query: AJUSTES });
  if (data) return <Outlet context={data.ajustes} />;
  if (fetching) return <Cargando texto="Leyendo la configuración…" />;
  return <FalloDeCarga alReintentar={() => leer({ requestPolicy: 'network-only' })} />;
}
