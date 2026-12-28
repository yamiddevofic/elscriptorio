# ADR-010: Instancia local accesible desde la red doméstica

**Estado:** Aprobado por el responsable  
**Fecha:** 25 de diciembre de 2026
**Relacionado:** para entrar desde fuera de casa, [ADR-011](ADR-011-acceso-privado-por-dominio.md)

## Contexto

El servicio público se ejecuta en el PC y permanece en `MODO=publico` detrás de Cloudflare Tunnel. El responsable también quiere consultar la instancia completa desde su teléfono en la misma red doméstica, incluida la configuración de IA y el texto local del Catecismo.

El modo local original solo escuchaba en localhost y sus rutas de configuración rechazan nombres de host no locales. Cambiar la instancia pública a `MODO=local` expondría páginas con texto del Catecismo a través del túnel.

## Decisión

- Mantener la instancia pública en el puerto 4310, `MODO=publico` y con su ruta actual de Cloudflare Tunnel.
- Ejecutar una segunda instancia local en el puerto 4311 y con una base de datos separada.
- Permitir que el modo local escuche en una IPv4 privada (o `0.0.0.0`) solo cuando `CLAVE_RED_LOCAL` tenga al menos 32 caracteres.
- Proteger todas las rutas de esa instancia con autenticación HTTP básica. El usuario es `scriptorio` y la clave solo se conserva en el archivo de entorno del servidor.
- No publicar ni redirigir el puerto 4311 desde el router.
- **Una sola dirección local (28 de diciembre de 2026).** El 4310 no se puede quitar: es el que sirve al dominio. Para no confundirlo con el local, `URL_LOCAL` en la instancia pública hace que abrirla desde el propio equipo lleve a la local. No afecta a quien llega por el dominio ni a `/salud`.

## Consecuencias

- El teléfono debe estar en la misma red y abrir la IP privada del PC en el puerto 4311.
- La instancia pública conserva su modo de solo referencias y enlaces. La instancia local dispone de la configuración y del contenido completo.
- La autenticación básica viaja por HTTP sin cifrado propio. Se limita a una red doméstica de confianza; quien necesite protección frente a dispositivos no confiables en esa red debe añadir TLS o una VPN.
