# ADR-014: El diccionario cita al Catecismo, y lo que redacta una IA espera la revisión de una persona

**Estado:** A petición del responsable, en revisión
**Fecha:** 27 de diciembre de 2026
**Amplía:** [ADR-004](ADR-004-ia-y-rag.md) y [ADR-008](ADR-008-cuaderno-personal.md)

## Contexto

El responsable pidió un diccionario de términos que Antonio use al responder, que se pueda ir completando y que empiece con todas las palabras posibles. Los glosarios que existen tienen derechos de autor, y `AGENTS.md` prohíbe publicar doctrina redactada por una IA sin revisión humana.

## Decisión

**Una definición del Catecismo es una referencia, no una copia.** `src/contenido/diccionario.json` guarda el término, sus otros nombres, el tema y los numerales que lo definen. La frase se lee de la base al mostrarla. Cuando la frase elegida por la regla no es la buena, `desde` guarda sus primeras palabras para señalarla. Así el repositorio sigue sin contener el texto ([ADR-006](ADR-006-derechos-de-las-fuentes.md)).

**Cada término dice de dónde sale lo que se lee:**

| Estado | Qué es | ¿Lo usa Antonio? |
| --- | --- | --- |
| Catecismo | Frase literal de un numeral (580 términos) | Sí: lleva la búsqueda a ese numeral, que es lo que se cita |
| Borrador | Lo escribió una IA porque el Catecismo no lo define: ornamentos, vasos, libros, cargos (290 términos) | No |
| Revisado | Lo aprobó, corrigió o añadió la persona | Sí, citado como suyo |

**Lo propio se guarda aparte.** La tabla `termino` solo tiene lo que la persona aprobó, corrigió o añadió, y se muestra en lugar del original. Al borrarlo vuelve el original. Una versión nueva de la aplicación puede traer más términos sin tocar lo suyo. Cada cuenta tiene el suyo.

**Antonio lo usa de dos maneras:**

- Reconoce los términos en la pregunta, con sinónimos, plurales y sin tildes, y da ventaja a sus numerales en la búsqueda. Si se pide una definición pesan más; si solo se nombran, acompañan.
- Las definiciones revisadas viajan como material del cuaderno, `[N1]`, hasta dos por pregunta. Complementan y no bastan para respaldar una respuesta. Con un proveedor de nube siguen el permiso de **Configuración → Cuaderno**.
- Si no aparece ningún numeral ni documento, un modelo local o compatible no se consulta: se responde al instante con la definición revisada y se dice que el Catecismo no habla de ello.

**Buscar en el Catecismo**, al añadir una palabra, propone los numerales que la definen con reglas, sin IA.

## Alternativas

- **Copiar un glosario existente:** tiene derechos. Se consultaron varios solo para saber qué palabras incluir.
- **Que una IA defina todos los términos:** sería doctrina sin fuente ni revisión.
- **Dejar fuera lo que el Catecismo no define:** faltarían palabras tan comunes como «casulla» o «sagrario».
- **Guardar todo en la base:** cada mejora del diccionario de partida obligaría a distinguir lo de la aplicación de lo cambiado por la persona.

## Consecuencias

- Con las 63 preguntas de `npm run evaluar`, los aciertos no cambian (62) y el pasaje correcto aparece antes: el puesto medio recíproco pasa de 0,86 a 0,91.
- Los 290 borradores no ayudan a Antonio hasta que alguien los apruebe, en **Diccionario → Por revisar**.
- La elección de numerales y frases la hizo una IA y se repasó por encima. La frase siempre es literal, pero puede no ser la mejor.
- En público solo lo ve quien tiene una cuenta con cuaderno, con los numerales pero sin su frase, y Antonio no lo usa: allí responde con Astete ([ADR-013](ADR-013-catecismo-antiguo-e-ia-propia-en-publico.md)).
- El nombre de un término de partida no se cambia: al hacerlo volvería a aparecer el original junto al nuevo. Sí se le añaden otros nombres.
