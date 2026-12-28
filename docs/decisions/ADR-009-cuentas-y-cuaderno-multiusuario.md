# ADR-009: Cuentas, IA pública y cuadernos privados

**Estado:** Aprobado por el responsable; implementación incremental  
**Fecha:** 25 de diciembre de 2026
**Modificado por:** [ADR-011](ADR-011-acceso-privado-por-dominio.md) (instancia privada) y [ADR-012](ADR-012-antonio-publico.md) (uso público del Catecismo con citas breves)

## Contexto

El Scriptorio se publicará en `scriptorio.yamid.dev`. Cualquier visitante podrá preguntar a la IA y cada persona tendrá un cuaderno propio. Para entrar al cuaderno podrá elegir una cuenta de Scriptorio o un código enviado por Cloudflare Access.

La aplicación actual tiene un modo público sin redacción de IA y un cuaderno de una sola persona sin autenticación propia. Las tablas del cuaderno no tienen propietario. No se puede exponer el modo local ni compartir su base entre visitantes.

## Decisión

- **El sitio y la pregunta pública no exigen cuenta.** Las respuestas se generan en el servidor. El navegador nunca recibe las claves del proveedor.
- **La IA pública solo recibe fuentes autorizadas para ese uso.** El Catecismo permanece `privado` hasta que exista permiso escrito. Los textos de otras fuentes no se habilitan por el mero hecho de estar en un catálogo local: cada fuente debe tener derechos revisados. Si no se encuentra respaldo autorizado, la respuesta ofrece referencias o indica que no puede responder con seguridad.
- **Los cuadernos requieren una cuenta verificada.** La persona puede entrar con contraseña de Scriptorio o con el código de un solo uso de Cloudflare Access. Los dos métodos se vinculan a una misma cuenta solo por un correo verificado.
- **Access autentica, la aplicación autoriza.** El servidor valida firma, emisor y audiencia del JWT de Access antes de asociar la identidad. Después usa una sesión propia, con cookie `HttpOnly`, `Secure` y `SameSite`, para ambas formas de inicio de sesión.
- **La interfaz pregunta si hay cuentas en `/auth/estado`.** Donde no las hay (modo local o acceso sin configurar) responde `metodos: null`, no un error; así el cuaderno local se abre igual.
- **Todos los datos personales llevan propietario.** Apuntes, ensayos, preguntas, historial, preferencias y vectores se consultan y escriben con el identificador de la cuenta autenticada. El cliente no puede elegir ese identificador.
- **La IA pública nunca recibe cuadernos.** Una respuesta autenticada solo puede incluir notas de esa cuenta, después de que la persona active expresamente el uso del cuaderno con IA de nube.
- **El consumo tiene límites por persona y globales.** Se mantienen cuotas de preguntas y tope mensual. Los límites no dependen de una lista en memoria que se borra al reiniciar.
- **Las notas anteriores no se asignan a la primera cuenta que se registre.** Se conservan aisladas hasta que el responsable las reclame con una identidad verificada.

## Alternativas

- **Exponer `MODO=local` detrás del túnel público:** descartado; puede mostrar el Catecismo privado y permitir configuración privada. Para la red doméstica se mantiene una instancia aparte con autenticación (ADR-010).
- **Usar Cloudflare Access como único inicio de sesión:** descartado; el responsable pidió que cada persona pueda elegir entre Access y una cuenta de Scriptorio.
- **Dejar que la IA pública consulte el Catecismo privado:** descartado mientras no exista permiso escrito que cubra el uso público.

## Consecuencias

- La autenticación debe existir antes de abrir cualquier ruta del cuaderno.
- El catálogo necesita derechos explícitos antes de pasar fragmentos a una IA pública.
- La cuenta de Scriptorio no enviará correos por sí sola: Cloudflare OTP se usará para verificar el correo y permitir recuperar el acceso. No se guardan contraseñas en claro.
- El proveedor público se elige en el servidor. La clave y el límite de gasto se configuran fuera de Git.
- La base SQLite sigue siendo local y no está cifrada por la aplicación. Las copias de seguridad deben protegerse como los cuadernos que contienen.
