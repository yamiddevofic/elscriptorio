# ADR-012: Antonio en público, con citas breves

**Estado:** Aprobado por el responsable, mientras llega el permiso de la LEV. Encendido el 26 de diciembre de 2026 con Cloudflare
**Fecha:** 25 de diciembre de 2026
**Sustituido en parte por:** [ADR-013](ADR-013-catecismo-antiguo-e-ia-propia-en-publico.md). Antonio ya no cita el Catecismo actual ni lee vatican.va en público. Siguen vigentes Cloudflare, el respaldo, los límites y el índice sin texto

## Contexto

El sitio público solo daba referencias. El responsable quiere el Catecismo actual, gratis y sin esperar el permiso. [ADR-006](ADR-006-derechos-de-las-fuentes.md) sigue vigente: no se publica el texto completo.

La ley colombiana permite citar pasajes sin permiso si no son tantos que resulten una reproducción simulada, y si llevan autor y fuente ([Ley 23 de 1982, art. 31](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=3431); [Decisión Andina 351, art. 22 a](https://www.wipo.int/wipolex/es/text/583370)). El aviso de la LEV no menciona esa excepción. Esto reduce el riesgo, no lo elimina, y no es asesoría legal.

## Decisión

- **Antonio explica con otras palabras.** Cita hasta cuatro fragmentos de unos 240 caracteres, con numeral, titular y enlace a vatican.va.
- **La copia se impide por código.** Un filtro corta la respuesta si repite más de 30 palabras seguidas del texto, o 90 en total.
- **El servidor público no guarda el texto.** `npm run preparar:publico` crea un índice de búsqueda sin él, con las palabras de cada numeral en orden alfabético. Al responder se leen de vatican.va solo las páginas necesarias, con la pausa de 2 segundos que pide el sitio, y se olvidan en una hora.
- **Cloudflare Workers AI responde primero**, dentro de su [cupo gratuito diario](https://developers.cloudflare.com/workers-ai/platform/pricing/). Si falla o se agota sigue el modelo de Ollama que indique `MODELO_RESPALDO`; sin él se muestran los numerales y sus enlaces.
- **Hay límites** por visitante y por día. El visitante se reconoce por una huella que no se guarda.
- **Nunca usa** cuadernos, notas ni catecismos antiguos.
- **Está apagado** hasta poner `IA_PUBLICA=si`.
- **Los catecismos antiguos** de dominio público sí se leen enteros, en la Biblioteca. El primero es el de Astete (Valladolid, 1787), de la [transcripción de Wikisource](https://es.wikisource.org/wiki/Catecismo_Astete) (CC BY-SA 4.0), corregida y cotejada con el facsímil en los pasajes dudosos.

## Alternativas

- **Publicar el Catecismo completo:** necesita permiso.
- **Responder con catecismos antiguos:** son libres, pero tienen normas que ya no están vigentes.
- **Solo la IA del equipo:** en este PC, sin tarjeta gráfica, un modelo de 3B tardó entre 13 segundos y 2 minutos según la carga; uno mayor no terminó en 3 minutos. Sirve de respaldo, no de opción principal.

## Consecuencias

- Si vatican.va no responde, no hay fragmentos: quedan las referencias.
- Una respuesta que necesita varias páginas puede tardar unos 10 segundos más la primera vez.
- Si la LEV pide retirarlo, basta con quitar `IA_PUBLICA`.
- Con permiso escrito, la fuente pasa a `completo` y se muestra el texto sin cambiar nada más.
- El Astete puede conservar erratas: cada sección enlaza al facsímil. La transcripción del Catecismo Mayor de Pío X está incompleta y por eso no se publica.
