# ADR-008: Cuaderno personal

**Estado:** Aplicado a petición del responsable. Ampliado el mismo día: las notas complementan al Catecismo y se pueden citar, y la Biblioteca admite recursos propios
**Fecha:** 25 de diciembre de 2026

**Alcance vigente:** este ADR describe el cuaderno local de una sola persona. El acceso público multiusuario con sesiones y datos aislados se define en [ADR-009](ADR-009-cuentas-y-cuaderno-multiusuario.md).

## Contexto

El responsable pidió subrayar, comentar, tomar notas, escribir ensayos y conservar el historial, y que todo eso ayude a relacionar contenidos y dé contexto a la IA. Son datos personales: hasta ahora la aplicación no guardaba ninguno.

## Decisión

- **Todo queda en este equipo,** en la misma base SQLite: tablas `apunte`, `imagen`, `ensayo`, `historial`, `investigacion` y `recurso`.
- **API propia,** `/cuaderno/graphql`. No tiene contraseña, así que solo existe con `MODO=local`; en modo público responde 404.
- **Un subrayado guarda la cita, además de su posición.** Si una corrección del texto lo desplaza, se busca la aparición más cercana.
- **Un solo historial** para preguntas, búsquedas y numerales abiertos. Repetir algo actualiza su entrada en lugar de crear otra (`UNIQUE (tipo, clave)`; la clave ignora tildes, mayúsculas y signos). Se recorre de 30 en 30 desde la última fecha vista, con índice, así que no se vuelve más lento al crecer.
- **Los ensayos usan marcas sencillas** (`# título`, `> cita`, `CEC 1213`) que se leen a un árbol, nunca a HTML. No hizo falta ninguna dependencia.
- **Relacionar** (`conocimiento/memoria.ts`): apuntes, ensayos, investigaciones, recursos, preguntas y secciones de la Biblioteca se vectorizan con el mismo modelo que el Catecismo. Sin Ollama se comparan por palabras.

### Qué recibe la IA

Hasta tres cosas parecidas a la pregunta. La interfaz enseña cuáles usó. Al principio no se podían citar; el responsable pidió que la Biblioteca y las notas también sirvieran de fuente, con el Catecismo como fuente de verdad. Quedó así:

| Qué | Papel | Etiqueta |
|---|---|---|
| Catecismo | Fuente de verdad: la respuesta se construye sobre sus numerales | El número |
| Documentos de la Santa Sede | Complementan | `[F1]` |
| Apuntes, ensayos e investigaciones respondidas | Complementan, siempre como palabras de la persona | `[N1]` |
| Recursos propios | Complementan, con su nombre y como algo que guardó la persona | `[N1]` |
| Preguntas anteriores | Solo orientan: no se citan | — |

- La regla está en un solo sitio, `ia/precedencia.ts`, y la reciben todos los modelos: si algo no concuerda con el Catecismo, manda el Catecismo y se dice.
- **Una nota no respalda una respuesta.** Si solo cita notas, se avisa igual que si no citara nada. Así una opinión personal no se confunde con enseñanza de la Iglesia.
- **Una investigación cuenta cuando la persona la marca como respondida.** Antes, su texto puede ser un borrador de la IA.
- Al compartir una respuesta se dice «nota personal» o «recurso personal», sin nombrar cuál.
- Que el modelo cumpla la regla no está garantizado: se le pide. Se probó una vez con el modelo local y una nota que contradecía al Catecismo sobre el bautismo de los niños: siguió al Catecismo, citó 1250, 1261 y 1282 y no mencionó la nota. Una pregunta no es una evaluación.

 De las preguntas anteriores solo se usa la pregunta, nunca la respuesta, para que una IA no se apoye en lo que escribió otra.

| Ajuste | De entrada |
|---|---|
| Guardar el historial | Sí |
| Que la IA tenga en cuenta el cuaderno | Sí, con un modelo local |
| También con IA de nube | No |

### Recursos propios

La Biblioteca también es personal: la persona reúne libros, artículos, páginas, videos o audios y los integra en sus investigaciones. Cada recurso guarda título, tipo, autor, enlace, un fragmento o resumen y, si quiere, la investigación a la que pertenece.

- **Nunca se mezclan con las fuentes oficiales.** Tienen su tabla, su página (`/biblioteca/recursos`) y la etiqueta de las notas, no la de los documentos de la Santa Sede. No respaldan una respuesta.
- **La IA solo lee lo que se escribió en el recurso.** La aplicación no abre el enlace ni descarga nada: evita guardar obras ajenas enteras y que una página pueda dar instrucciones al servidor. Sin fragmento ni resumen, el recurso es solo una referencia.
- **Un resumen no es una cita textual.** Se le dice a la IA que puede ser lo uno o lo otro, para que no ponga en boca del autor lo que escribió la persona.
- Solo se aceptan enlaces `http` y `https`.
- Borrar una investigación no borra sus recursos: quedan sueltos.
- Siguen los mismos permisos que el cuaderno: con IA de nube no salen del equipo salvo que la persona lo active. En el servicio público, cada cuenta ve solo los suyos.

Se descartó por ahora subir archivos (PDF) como recursos: exige extraer texto, más espacio y revisar derechos. Las imágenes sí se admiten en los apuntes.

### Imágenes en los apuntes

Pedido el 26 de diciembre de 2026. Una nota o un comentario admite hasta seis imágenes, elegidas del equipo o pegadas, cada una con una descripción opcional.

- **Van en la base** (tabla `imagen`), no en una carpeta: se copian con el resto, se borran con su apunte y el aislamiento entre cuentas es la misma regla. A cambio, la base y sus copias de seguridad crecen.
- **Se reducen en el navegador** antes de enviarse, a 1.600 px de lado mayor y en WebP. Al redibujarlas se pierden también los datos ocultos de la foto, como el lugar donde se tomó.
- El servidor comprueba el contenido, no el nombre: solo WebP, JPEG y PNG de hasta 1,5 MB. No se admite SVG, que puede llevar programas dentro. Con cuentas, cada una dispone de 100 MB.
- Se sirven en `/cuaderno/imagenes/:id`, con las mismas protecciones que el cuaderno. Una imagen ajena responde igual que una que no existe.
- **Antonio no las lee**, tampoco su descripción: sigue usando solo el texto del apunte. Por eso una nota suelta necesita algo de texto; en un pasaje subrayado basta la imagen.
- No se incluyen al compartir un apunte ni al llevarlo a un ensayo.

### Cuándo dos textos se parecen

Medido con `embeddinggemma`, 12 preguntas y 18 numerales frente a apuntes de prueba y las secciones:

| Se compara | Pertinente | Ajeno | Mínimo elegido |
|---|---|---|---|
| Una pregunta con un apunte | 0,36 a 0,62, con dos excepciones (0,15 y 0,27) | hasta 0,29 | 0,33 |
| Un numeral con un apunte o una sección | 0,45 a 0,67 | hasta 0,42 | 0,45 |

Es una muestra pequeña. Se prefirió callar algo relacionado a enseñar algo ajeno.

### Compartir

Se comparte texto con su referencia, un enlace, una imagen o el menú del sistema. WhatsApp, Telegram, X y correo son enlaces normales: nada sale hasta que la persona los abre. Desde este equipo el enlace es el de vatican.va, porque la dirección local no le sirve a nadie más.

## Alternativas

- **Guardarlo en el navegador:** se perdería al borrar sus datos, y la IA y la búsqueda no podrían usarlo sin enviarlo cada vez.
- **Un editor de texto enriquecido:** añade una dependencia grande y un formato propio. Puede reconsiderarse si las marcas resultan incómodas.

## Consecuencias

- `datos/scriptorio.db` ya no se puede regenerar entera: contiene lo que escribe la persona. Hay que incluirla en las copias de seguridad.
- La base no está cifrada. Quien tenga acceso a la cuenta del equipo puede leerla.
- Con cuentas de usuario, si las hay algún día, habrá que separar los cuadernos.
