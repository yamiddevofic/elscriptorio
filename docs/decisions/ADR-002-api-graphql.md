# ADR-002: API GraphQL

**Estado:** Aprobado por el responsable. El esquema administrativo y la lista de consultas conocidas siguen pendientes
**Fecha:** 25 de diciembre de 2026

**Alcance vigente:** el aislamiento de cuentas públicas de `/cuaderno/graphql` se define en [ADR-009](ADR-009-cuentas-y-cuaderno-multiusuario.md); las rutas de Configuración continúan limitadas a `MODO=local`.

## Contexto

El responsable pidió GraphQL. Encaja con el dominio: santos, numerales, símbolos y celebraciones forman un grafo, y cada pantalla necesita una porción distinta de él.

GraphQL no hace la interfaz más interactiva por sí mismo. Permite que la escena de relaciones y las fichas pidan en una sola consulta un elemento y sus vecinos.

## Decisión

- **Servidor:** GraphQL Yoga, con el esquema definido en TypeScript mediante Pothos.
- **Cliente:** urql con su caché básica (9 KB). La caché normalizada se añade solo si aparece un problema concreto.
- **Asistente:** suscripción por SSE. Se probó de extremo a extremo. La pregunta viaja en el cuerpo de la petición, nunca en la URL.
- **Esquemas separados:** `/graphql`, público y de solo lectura; `/ajustes/graphql`, para Configuración; `/cuaderno/graphql`, para los datos personales (ADR-008); y `/admin/graphql`, con sesión, todavía pendiente.
- **Configuración y Cuaderno solo existen con `MODO=local`.** En la instancia pública sus rutas responden 404. La instancia local en una red privada exige autenticación HTTP básica conforme a [ADR-010](ADR-010-instancia-local-en-red.md). Configuración nunca devuelve una clave: solo dice si la hay y de dónde sale.
- **Protección:** límites de profundidad, costo y tamaño. El servidor rechaza peticiones que vengan de otra web y, en modo local sin autenticación LAN, las dirigidas a otro nombre de equipo. Así una página abierta en el navegador no puede leer la biblioteca ni gastar el saldo de IA. Antes de publicar, en producción solo se aceptarán las consultas que la propia aplicación conoce.
- **Fuera de GraphQL:** imágenes, archivos y paquetes sin conexión, que aprovechan mejor la caché HTTP.

## Alternativas

- **REST:** más simple de guardar en caché, pero las relaciones exigirían varias llamadas o rutas a medida.
- **tRPC:** menos configuración, pero no expresa bien un grafo ni sirve a otros clientes.
- **Apollo:** más completo y más pesado de lo que se necesita.

## Consecuencias

- Las relaciones pueden provocar muchas consultas pequeñas a la base. Se agrupan desde el principio y se comprueba en pruebas.
- El Service Worker no guarda bien las peticiones POST. Por eso el modo sin conexión usa paquetes propios.
