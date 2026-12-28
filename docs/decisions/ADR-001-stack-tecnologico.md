# ADR-001: Stack tecnológico

**Estado:** Aprobado por el responsable
**Fecha:** 25 de diciembre de 2026

## Contexto

Una persona mantiene el proyecto en un equipo sin GPU dedicada y con poca memoria y disco libres. La aplicación necesita lectura cómoda, escenas 3D, GraphQL, modo sin conexión y un asistente con respuesta progresiva.

## Decisión

TypeScript en todo el proyecto. React con Vite en la interfaz y Hono sobre Node 24 en el servidor, en un solo proceso. CSS propio con variables de diseño. Vitest y Playwright para las pruebas.

## Alternativas

| Opción | A favor | Por qué no |
|---|---|---|
| Next.js | Páginas generadas en el servidor, buen posicionamiento en buscadores | Trae su propia forma de cargar datos, que competiría con GraphQL. Su consumo es parecido (97 MB medidos), así que la memoria no es el motivo. |
| Astro | Excelente para lectura | El asistente, el panel y las escenas comparten estado entre páginas, y ahí pierde su ventaja. |
| SvelteKit | Menos código enviado | Menos componentes accesibles ya probados y menos experiencia previa en el proyecto. |
| Python en el servidor | Más herramientas de documentos e IA | Dos lenguajes y dos procesos. La extracción necesaria ya funciona con `pdftotext`. |

## Consecuencias

- Un comando para arrancar, un lenguaje y tipos compartidos.
- Sin páginas generadas en el servidor, los buscadores indexan peor. No importa en local. Si se publica, se pueden generar páginas estáticas de las fichas sin cambiar el resto.
- React Router, Motion y las demás dependencias se añaden al necesitarlas, con versiones fijadas.
