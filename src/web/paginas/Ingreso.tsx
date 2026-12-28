import { type FormEvent, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { abrirCuaderno, useCuaderno } from '../cuaderno.ts';
import {
  cerrarSesion,
  ErrorDeCuentaWeb,
  type EstadoCuentaVista,
  estadoCuenta,
  guardarClaveCuenta,
  iniciarSesion,
  registrarCuenta,
} from '../cuentas.ts';

type Modo = 'entrar' | 'crear';

const mensajeDe = (error: unknown) => {
  if (!(error instanceof ErrorDeCuentaWeb))
    return 'No pudimos completar la solicitud. Inténtalo otra vez.';
  switch (error.codigo) {
    case 'correo-no-verificado':
      return 'Verifica primero ese correo con Cloudflare Access y vuelve a entrar.';
    case 'credenciales-invalidas':
      return 'El correo o la contraseña no coinciden.';
    case 'http-404':
      return 'El acceso con cuentas todavía no está activado en este servidor.';
    case 'access-no-configurado':
      return 'El acceso con Cloudflare Access todavía no está configurado.';
    default:
      return 'No pudimos completar la solicitud. Inténtalo otra vez.';
  }
};

export function Ingreso() {
  const navegar = useNavigate();
  const { state } = useLocation();
  const { listo, disponible, requiereCuenta, autenticada, cuenta } = useCuaderno();
  const [modo, setModo] = useState<Modo>('entrar');
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [claveNueva, setClaveNueva] = useState('');
  const [estado, setEstado] = useState<EstadoCuentaVista | null>(null);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    let vigente = true;
    void estadoCuenta()
      .then((resultado) => {
        if (vigente) setEstado(resultado);
      })
      .catch(() => {
        if (vigente) setEstado(null);
      });
    return () => {
      vigente = false;
    };
  }, []);

  if (listo && disponible && requiereCuenta && autenticada)
    return <Navigate to="/cuaderno" replace />;
  if (listo && disponible && !requiereCuenta) return <Navigate to="/cuaderno" replace />;

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setOcupado(true);
    setMensaje('');
    setError('');
    try {
      if (modo === 'crear') {
        await registrarCuenta(correo, clave);
        setMensaje(
          'Cuenta creada. Verifica este mismo correo con Cloudflare Access; después podrás entrar con tu contraseña.',
        );
      } else {
        await iniciarSesion(correo, clave);
        await abrirCuaderno();
        const volver =
          state &&
          typeof state === 'object' &&
          'volver' in state &&
          typeof state.volver === 'string' &&
          state.volver.startsWith('/') &&
          !state.volver.startsWith('//') &&
          !state.volver.includes('\\')
            ? state.volver
            : '/cuaderno';
        const vuelveALaPortada = new URL(volver, window.location.origin).pathname === '/';
        navegar(volver, { viewTransition: !vuelveALaPortada, replace: true });
      }
    } catch (fallo) {
      setError(mensajeDe(fallo));
    } finally {
      setOcupado(false);
    }
  }

  async function salir() {
    setOcupado(true);
    try {
      await cerrarSesion();
      await abrirCuaderno();
      setEstado((anterior) => (anterior ? { ...anterior, cuenta: null } : null));
      setMensaje('Sesión cerrada.');
    } catch (fallo) {
      setError(mensajeDe(fallo));
    } finally {
      setOcupado(false);
    }
  }

  async function guardarClave(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setOcupado(true);
    setMensaje('');
    setError('');
    try {
      await guardarClaveCuenta(claveNueva);
      setClaveNueva('');
      await abrirCuaderno();
      setMensaje(
        'Contraseña de Scriptorio guardada. Ya puedes entrar con cualquiera de los dos métodos.',
      );
    } catch (fallo) {
      setError(mensajeDe(fallo));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <article className="hoja hoja-texto ingreso">
      <title>Tu cuenta · El Scriptorio</title>
      <p className="miga">El Scriptorio · Cuaderno personal</p>
      <h1>{autenticada && cuenta ? 'Tu cuenta' : 'Entra a tu cuaderno'}</h1>
      {autenticada && cuenta ? (
        <section className="ingreso-panel" aria-label="Sesión activa">
          <p>
            Sesión iniciada como <strong>{cuenta.correo}</strong>.
          </p>
          <p className="nota">
            Tus apuntes, ensayos e investigaciones se guardan en este cuaderno privado.
          </p>
          <p>
            <Link to="/cuaderno" viewTransition>
              Ir al cuaderno
            </Link>
          </p>
          {estado?.metodos?.cloudflare && !cuenta.tieneClave && (
            <form className="ingreso-formulario" onSubmit={(evento) => void guardarClave(evento)}>
              <label htmlFor="clave-nueva">Crear contraseña de Scriptorio</label>
              <input
                id="clave-nueva"
                type="password"
                name="new-password"
                autoComplete="new-password"
                minLength={12}
                maxLength={256}
                required
                value={claveNueva}
                onChange={(evento) => setClaveNueva(evento.target.value)}
              />
              <button type="submit" disabled={ocupado}>
                {ocupado ? 'Guardando…' : 'Guardar contraseña'}
              </button>
            </form>
          )}
          <button type="button" disabled={ocupado} onClick={() => void salir()}>
            {ocupado ? 'Cerrando…' : 'Cerrar sesión'}
          </button>
          {error && (
            <p className="ingreso-error" role="alert">
              {error}
            </p>
          )}
          {mensaje && <p role="status">{mensaje}</p>}
        </section>
      ) : (
        <>
          <p className="entrada">
            Cada persona tiene su propio cuaderno. Entra con una cuenta de Scriptorio o verifica tu
            correo con Cloudflare Access.
          </p>
          <fieldset className="ingreso-opciones">
            <legend>Forma de acceso</legend>
            <button
              type="button"
              aria-pressed={modo === 'entrar'}
              onClick={() => {
                setModo('entrar');
                setError('');
                setMensaje('');
              }}
            >
              Ya tengo cuenta
            </button>
            <button
              type="button"
              disabled={!estado?.metodos?.cloudflare}
              aria-pressed={modo === 'crear'}
              onClick={() => {
                setModo('crear');
                setError('');
                setMensaje('');
              }}
            >
              Crear cuenta
            </button>
          </fieldset>
          <form className="ingreso-formulario" onSubmit={(evento) => void enviar(evento)}>
            <label htmlFor="correo-cuenta">Correo electrónico</label>
            <input
              id="correo-cuenta"
              type="email"
              name="email"
              autoComplete="email"
              required
              maxLength={254}
              value={correo}
              onChange={(evento) => setCorreo(evento.target.value)}
            />
            <label htmlFor="clave-cuenta">Contraseña de Scriptorio</label>
            <input
              id="clave-cuenta"
              type="password"
              name="password"
              autoComplete={modo === 'crear' ? 'new-password' : 'current-password'}
              minLength={12}
              maxLength={256}
              required
              value={clave}
              onChange={(evento) => setClave(evento.target.value)}
            />
            {modo === 'crear' && (
              <p className="nota">
                Usa al menos 12 caracteres. Verificaremos el correo antes de permitir el acceso al
                cuaderno.
              </p>
            )}
            <button type="submit" disabled={ocupado}>
              {ocupado ? 'Un momento…' : modo === 'crear' ? 'Crear cuenta' : 'Entrar'}
            </button>
          </form>
          {estado?.metodos?.cloudflare && (
            <div className="ingreso-access">
              <span aria-hidden="true">o</span>
              <a className="boton" href="/auth/cloudflare/sesion">
                Continuar con Cloudflare Access
              </a>
              <p className="nota">
                Cloudflare verifica tu correo con un código. Si ya usas el mismo correo en
                Scriptorio, abrirás el mismo cuaderno.
              </p>
            </div>
          )}
          {listo && disponible && requiereCuenta && !estado && (
            <p className="nota" role="status">
              No se pudo consultar el servicio de cuentas. Vuelve a cargar la página.
            </p>
          )}
          {estado && !estado.metodos?.cloudflare && (
            <p className="nota">
              El acceso por correo y la verificación para crear cuentas aún no están configurados.
            </p>
          )}
          {error && (
            <p className="ingreso-error" role="alert">
              {error}
            </p>
          )}
          {mensaje && (
            <p className="ingreso-mensaje" role="status">
              {mensaje}
            </p>
          )}
        </>
      )}
      {!listo && <p className="nota">Comprobando tu sesión…</p>}
      {listo && !disponible && (
        <p className="nota">
          El cuaderno personal está disponible en la versión pública de Scriptorio.
        </p>
      )}
    </article>
  );
}
