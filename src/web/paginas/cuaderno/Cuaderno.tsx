import '../../estilos/cuaderno.css';
import { Navigate, NavLink, Outlet } from 'react-router';
import { Provider } from 'urql';
import { Cargando } from '../../componentes/Estados.tsx';
import { clienteCuaderno } from '../../consultas-cuaderno.ts';
import { useCuaderno } from '../../cuaderno.ts';

const APARTADOS = [
  ['/cuaderno', 'Apuntes'],
  ['/cuaderno/ensayos', 'Ensayos'],
  ['/cuaderno/preguntas', 'Preguntas'],
  ['/cuaderno/historial', 'Historial'],
] as const;

export function ConCuaderno() {
  const { listo, disponible, requiereCuenta, autenticada } = useCuaderno();
  if (!listo) return <Cargando texto="Abriendo tu cuaderno…" />;
  if (disponible && requiereCuenta && !autenticada) return <Navigate to="/ingresar" replace />;
  if (!disponible) {
    return (
      <p className="aviso" role="alert">
        El cuaderno personal no está habilitado en esta instalación.
      </p>
    );
  }
  return (
    <Provider value={clienteCuaderno}>
      <Outlet />
    </Provider>
  );
}

export function Cuaderno() {
  return (
    <div className="hoja con-lateral cuaderno">
      <h1>Cuaderno</h1>
      <nav className="lateral" aria-label="Apartados del cuaderno">
        {APARTADOS.map(([ruta, nombre]) => (
          <NavLink key={ruta} to={ruta} end>
            {nombre}
          </NavLink>
        ))}
      </nav>
      <div className="apartado">
        <Outlet />
      </div>
    </div>
  );
}
