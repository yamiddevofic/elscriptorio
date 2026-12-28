# ADR-011: Instancia completa desde el dominio, solo para el responsable

**Estado:** Aprobado por el responsable. Aplicado en el código, pendiente de activar en el servidor
**Fecha:** 25 de diciembre de 2026

## Contexto

El responsable quiere usar el modo local, con el Catecismo completo y sin restricciones, desde cualquier lugar. El sitio público debe seguir igual. [ADR-009](ADR-009-cuentas-y-cuaderno-multiusuario.md) y [ADR-010](ADR-010-instancia-local-en-red.md) descartaban sacar el modo local por el túnel porque nada lo protegía.

## Decisión

- Una segunda instancia en `MODO=local`, en otro puerto y con su propio subdominio. La pública no cambia.
- **Cloudflare Access** pide un código al correo antes de dejar pasar. Su política admite un solo correo.
- **La aplicación lo comprueba otra vez.** Con `CORREO_PRIVADO`, cada petición debe traer el JWT de Access con firma, emisor, audiencia y vigencia válidos, y con ese correo exacto. Sin él responde 403, también si alguien quita la política de Access por error.
- `CORREO_PRIVADO` solo arranca con `MODO=local`, `NODE_ENV=production`, los datos de Access y escuchando en `127.0.0.1`. Si falta algo, el servidor no inicia.
- Las respuestas salen con `Cache-Control: private, no-store`, y las páginas con `noindex`.
- El correo vive solo en `/etc/scriptorio/privado.env`, fuera de Git.

## Alternativas

- **Contraseña propia:** otra clave que guardar y proteger de intentos repetidos. Access ya resuelve las dos cosas.
- **Una VPN:** más cerrada, pero hay que instalarla en cada dispositivo.
- **Un interruptor en el sitio público:** un solo error mostraría el Catecismo a todos.

## Consecuencias

- El PC debe estar encendido.
- Es la copia personal del responsable. Dar acceso a más personas la convertiría en una publicación, con las reglas de [ADR-006](ADR-006-derechos-de-las-fuentes.md).
- Cloudflare transporta y descifra el tráfico, como en el sitio público.
