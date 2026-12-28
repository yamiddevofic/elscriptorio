# ADR-013: En público se responde con el catecismo de Astete, y cada visitante puede traer su IA

**Estado:** Aprobado por el responsable
**Fecha:** 26 de diciembre de 2026
**Sustituye en parte a:** [ADR-012](ADR-012-antonio-publico.md)

## Contexto

En público, Antonio citaba fragmentos del Catecismo actual y mandaba a vatican.va para leerlo. El responsable quiere que muestre los textos tal cual, sin enlaces a otra parte y sin pedir permiso, y que cualquiera pueda configurar allí la IA. El texto completo del Catecismo actual sigue necesitando permiso ([ADR-006](ADR-006-derechos-de-las-fuentes.md)); el de Astete (Valladolid, 1787) es de dominio público.

## Decisión

**La fuente en público es el catecismo de Astete.**

- La búsqueda, las sugerencias y Antonio usan solo ese libro. Se muestra el pasaje entero, letra por letra, con un enlace a su lugar en el libro. No se lee vatican.va para responder.
- El libro se reparte en pasajes que reúnen preguntas seguidas. Ninguna respuesta se separa de su pregunta.
- La búsqueda es por palabras y entiende las dos ortografías: «mujer» encuentra «muger» y «Jesucristo», «Jesu-Christo». Unas pocas palabras de hoy llevan su equivalente de entonces («robar», «hurtar»).
- Si se pregunta qué o quién es algo y el libro hace esa misma pregunta, su pasaje va primero: «¿Quién es Dios?» lleva a «Quien es Dios nuestro Señor?». Sin esta regla no aparecía, porque las palabras más importantes salen en todo el libro y casi no puntúan.
- **Nunca se presenta como la enseñanza vigente.** Cada respuesta nombra el libro y el año, y avisa de que hay normas y expresiones que ya no rigen, con un enlace al índice del Catecismo actual. Antonio tiene instrucciones propias para esta fuente.
- El Catecismo actual sigue en público como índice de temas hacia la edición oficial, sin su texto.
- Si algún día la fuente pasa a `completo`, el sitio vuelve por sí solo al Catecismo actual.

**La instancia local no cambia:** usa el Catecismo actual, el cuaderno y los documentos.

**Cada visitante puede conectar su propia IA**, en Configuración:

- La clave se guarda en su navegador, hasta cerrar la pestaña o, si lo pide, de forma permanente. Viaja con cada pregunta; el servidor la reenvía al proveedor y no la guarda ni la registra.
- Solo se admiten los proveedores de la lista. Una dirección libre permitiría usar el servidor para llegar a otras máquinas.
- Lo que gasta no cuenta en el consumo del sitio. Hay un límite de 60 preguntas y 20 pruebas de clave por hora y visitante.
- Si la conexión no es válida, la pregunta no se envía: nunca pasa en silencio a otro proveedor.

## Alternativas

- **Seguir con citas breves del Catecismo actual:** no muestra el texto entero y depende de vatican.va.
- **Catecismo Mayor de Pío X:** la transcripción disponible está incompleta.
- **Guardar las claves en el servidor:** obligaría a tener cuentas y a custodiar secretos ajenos.

## Consecuencias

- Astete no trata muchos temas actuales. Cuando no hay pasajes, se dice.
- Contiene afirmaciones que la Iglesia hoy explica de otra manera, como la suerte de los niños que mueren sin bautizar. El aviso de época acompaña siempre a la respuesta, pero no corrige cada caso: conviene una revisión humana de respuestas reales.
- En público no hay búsqueda por significado ni se puede conectar un Ollama propio: el servidor no llega al equipo de quien visita.
- El lector de vatican.va (`src/conocimiento/lector.ts`) y el filtro de copia quedan sin uso en público. Se conservan por si se vuelve a ADR-012.
