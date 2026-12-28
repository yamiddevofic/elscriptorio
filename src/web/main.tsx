import '@fontsource-variable/schibsted-grotesk';
import '@fontsource-variable/literata';
import './estilos/componentes.css';
import './estilos/lectura.css';
import './estilos/fuentes.css';
import './estilos/portada.css';
import './estilos/presentacion.css';
import './estilos/hallazgos.css';
import './estilos/estudio.css';
import './estilos/paginas.css';
import './estilos/catecismo.css';
import './estilos/apuntes.css';
import './estilos/biblioteca.css';
import './estilos/scrib.css';
import './estilos/cuentas.css';
import './tema.ts';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { Provider } from 'urql';
import { cliente } from './cliente.ts';
import { Marco } from './componentes/Marco.tsx';
import { abrirCuaderno } from './cuaderno.ts';
import { Acerca } from './paginas/Acerca.tsx';
import { FalloInesperado, NoEncontrada } from './paginas/Avisos.tsx';
import { Biblioteca } from './paginas/Biblioteca.tsx';
import { Catecismo } from './paginas/Catecismo.tsx';
import { Estudio } from './paginas/Estudio.tsx';
import { Ingreso } from './paginas/Ingreso.tsx';
import { Inicio } from './paginas/Inicio.tsx';
import { Lectura } from './paginas/Lectura.tsx';
import { PaginaFuente } from './paginas/PaginaFuente.tsx';
import { PaginaSeccion } from './paginas/PaginaSeccion.tsx';

const apartado = (nombre: keyof typeof import('./paginas/configuracion/index.ts')) => async () => ({
  Component: (await import('./paginas/configuracion/index.ts'))[nombre],
});

const cuaderno = (nombre: keyof typeof import('./paginas/cuaderno/index.ts')) => async () => ({
  Component: (await import('./paginas/cuaderno/index.ts'))[nombre],
});

const enrutador = createBrowserRouter([
  {
    element: <Marco />,
    // Mientras llega el código de la página sigue puesta la pantalla de carga.
    HydrateFallback: () => null,
    children: [
      {
        errorElement: <FalloInesperado />,
        children: [
          { index: true, element: <Inicio /> },
          { path: 'estudio', element: <Estudio /> },
          { path: 'catecismo', element: <Catecismo /> },
          {
            path: 'catecismo/estructura',
            lazy: async () => ({
              Component: (await import('./paginas/EstructuraCatecismo.tsx')).EstructuraCatecismo,
            }),
          },
          { path: 'catecismo/:pasaje', element: <Lectura /> },
          // Dirección anterior del Catecismo, cuando era una sección más.
          { path: 'biblioteca/catecismo', element: <Navigate to="/catecismo" replace /> },
          { path: 'biblioteca', element: <Biblioteca /> },
          { path: 'biblioteca/fuentes/:id', element: <PaginaFuente /> },
          {
            path: 'biblioteca/antiguos/:id/:seccion?',
            lazy: async () => ({
              Component: (await import('./paginas/CatecismoAntiguo.tsx')).CatecismoAntiguo,
            }),
          },
          {
            path: 'biblioteca/recursos',
            lazy: cuaderno('ConCuaderno'),
            children: [{ index: true, lazy: cuaderno('Recursos') }],
          },
          {
            path: 'biblioteca/diccionario',
            lazy: cuaderno('ConCuaderno'),
            children: [{ index: true, lazy: cuaderno('Diccionario') }],
          },
          { path: 'biblioteca/:slug', element: <PaginaSeccion /> },
          { path: 'acerca', element: <Acerca /> },
          { path: 'ingresar', element: <Ingreso /> },
          {
            path: 'preguntas-frecuentes',
            lazy: async () => ({
              Component: (await import('./paginas/PreguntasFrecuentes.tsx')).PreguntasFrecuentes,
            }),
          },
          {
            path: 'contacto',
            lazy: async () => ({ Component: (await import('./paginas/Contacto.tsx')).Contacto }),
          },
          {
            path: 'cuaderno',
            lazy: cuaderno('ConCuaderno'),
            children: [
              {
                lazy: cuaderno('Cuaderno'),
                children: [
                  { index: true, lazy: cuaderno('Apuntes') },
                  { path: 'ensayos', lazy: cuaderno('Ensayos') },
                  { path: 'preguntas', lazy: cuaderno('Preguntas') },
                  { path: 'historial', lazy: cuaderno('Historial') },
                ],
              },
              { path: 'ensayos/:id', lazy: cuaderno('PaginaEnsayo') },
            ],
          },
          {
            path: 'configuracion',
            lazy: apartado('Configuracion'),
            children: [
              { path: 'apariencia', lazy: apartado('Apariencia') },
              {
                lazy: apartado('ConAjustes'),
                children: [
                  { index: true, lazy: apartado('ConexionIA') },
                  { path: 'busqueda', lazy: apartado('Busqueda') },
                  { path: 'cuaderno', lazy: apartado('AjustesCuaderno') },
                ],
              },
            ],
          },
          { path: '*', element: <NoEncontrada /> },
        ],
      },
    ],
  },
]);

abrirCuaderno();

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('Falta el elemento #raiz en index.html.');

createRoot(raiz).render(
  <StrictMode>
    <Provider value={cliente}>
      <RouterProvider router={enrutador} />
    </Provider>
  </StrictMode>,
);
