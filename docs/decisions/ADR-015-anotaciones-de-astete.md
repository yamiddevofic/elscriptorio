# ADR-015: Seleccionar y anotar fragmentos de Astete

**Estado:** Aplicado
**Fecha:** 28 de diciembre de 2026

## Contexto

El lector público de Astete ya reconocía una selección para preguntar, pero no permitía compartir el fragmento ni subrayarlo o comentarlo como un numeral del Catecismo actual. En móviles la barra debe convivir con los controladores nativos de selección y quedar accesible junto al borde inferior seguro de la pantalla.

Los apuntes existentes representan numerales del Catecismo actual. La base exige que una cita pertenezca a un numeral, por lo que no se deben guardar pasajes de Astete con un número del CEC inventado.

## Decisión

- Seleccionar texto de Astete ofrece preguntar, compartir y, cuando el cuaderno está disponible, subrayar o comentar.
- El texto enviado a Antonio incluye la referencia de Astete y el fragmento que eligió la persona. La selección no incorpora automáticamente comentarios personales.
- Compartir conserva la cita, el título, Gaspar Astete, la edición de 1787 y un enlace al bloque de origen cuando la página usa un dominio público alcanzable. En localhost o una IP privada se comparte el texto y su referencia, sin un enlace inútil a ese equipo.
- Las anotaciones se guardan en `anotacion_astete`, separadas de `apunte`. Cada una conserva sección, bloque inicial/final, offsets, cita y comentario.
- En local, las anotaciones pertenecen al cuaderno de ese equipo. En público, cada fila se consulta, modifica y borra dentro del repositorio de la cuenta autenticada. La interfaz lleva a iniciar sesión antes de guardarlas.
- La API privada del cuaderno no usa una caché compartida entre sesiones y la vista vacía sus datos antes de resolver una sesión nueva.
- El servidor admite únicamente secciones conocidas de Astete, límites acotados de bloque y offset, y una cita que coincide con la transcripción local. El cliente no puede enviar un `cuenta_id`.
- La cita se conserva junto a las coordenadas para que pueda recuperarse si cambia el texto. Las coordenadas se basan en los bloques de la transcripción actual.
- En pantalla táctil la barra de selección permanece fija sobre el área segura inferior y usa controles grandes con nombres accesibles.

## Alternativas

- **Usar números del CEC para Astete:** descartado; produciría referencias falsas y mezclaría fuentes distintas.
- **Guardar anotaciones anónimas en el navegador del visitante:** descartado; las notas públicas siguen la regla del cuaderno autenticado de ADR-009.
- **Enviar todos los comentarios guardados a Antonio:** descartado; solo se envía el fragmento que la persona selecciona expresamente al preguntar.

## Consecuencias

- La migración 014 añade una tabla privada por cuenta; no cambia las tablas ni las restricciones de las notas actuales.
- El cuaderno agrupa estas anotaciones con sus citas de Astete y permite editarlas o eliminarlas.
- Las marcas se aplican en lectura con las coordenadas de sección y bloque de la edición de 1787. Si una futura edición reordena bloques, la cita guardada permite localizar lo anotado, pero puede requerir recolocar la marca.
- El texto compartido es de la transcripción pública de Astete; los comentarios permanecen privados y no se publican.
