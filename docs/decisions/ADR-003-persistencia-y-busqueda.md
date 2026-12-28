# ADR-003: Persistencia y búsqueda

**Estado:** Aprobado por el responsable. Búsqueda por significado construida y medida
**Fecha:** 25 de diciembre de 2026

## Contexto

El corpus inicial es pequeño (2.865 numerales y algunas fichas) y no debe requerir un servidor de base de datos. Hay que encontrar tanto términos exactos («purgatorio») como preguntas cotidianas («¿por qué bautizan a los bebés?»).

## Decisión

- **SQLite** en un archivo, mediante `node:sqlite`, con migraciones SQL y consultas encapsuladas en `persistencia/`.
- **Texto oficial.** La estructura (partes, títulos y epígrafes) se lee del PDF impreso y el texto, de [vatican.va](https://www.vatican.va/archive/catechism_sp/index_sp.html). Véase «Fidelidad».
- **Búsqueda por palabras** con FTS5, sin distinguir tildes. FTS5 no conoce el español, así que la aplicación descarta las palabras vacías y busca también por la raíz (`dominio/palabras.ts`). Los aciertos en el título y el epígrafe pesan más que en el texto.
- **Primero todas las palabras, después alguna.** Los numerales que reúnen toda la consulta van delante.
- **Un numeral, un resultado.** La mediana es de 419 caracteres y el mayor tiene 2.685. Solo se dividirán los documentos sin numeración.
- **Búsqueda por significado** con `embeddinggemma` (768 dimensiones) en Ollama, comparación exacta en memoria y fusión con la lista de palabras por posición (*Reciprocal Rank Fusion*). La usan la barra y el asistente.
- **Solo con el índice completo.** A medias favorecería a los primeros numerales, así que hasta entonces se busca por palabras. También si Ollama no responde en ocho segundos.
- **Índice reanudable.** Cada vector guarda la huella del texto del que salió. Se puede pausar, y al volver a cargar el Catecismo solo se recalcula lo que cambió. Se prepara desde Configuración o con `npm run indexar`.

## Fidelidad

`npm run ingerir` une las dos ediciones numeral por numeral y se detiene si falta alguno o si difieren en más de cuarenta. Resultado del 25 de diciembre de 2026:

- Están los 2.865 numerales, sin huecos ni repetidos. El 2267 tiene la redacción de 2018, el último cambio que se encontró.
- Se recuperaron las referencias entre paréntesis y los textos sin número: el Credo, la tabla de los Mandamientos, la definición de las indulgencias y los lemas. Van con el numeral al que anteceden (campo `previo`).
- Las ediciones difieren en 17 numerales: 117, 307, 313, 332, 533, 555, 574, 712, 760, 782, 1011, 1033, 1353, 1863, 2266, 2326 y 2502. Vale siempre la oficial. En el 1033 corrige el sentido: el PDF decía «si no omitimos socorrer».
- `conocimiento/erratas.ts` corrige las erratas evidentes de la página web. Cada corrección exige encontrar la errata exacta: si vatican.va la arregla, la carga se detiene y avisa.
- **Por revisar** por alguien con formación doctrinal: esa lista de erratas; el 1863, donde el PDF trae una frase que la página no tiene; y el 2326, donde la página omite «gravemente».

Las páginas descargadas quedan en `datos/vaticano/`, fuera de Git, con la pausa de dos segundos que pide el sitio. Para actualizar el texto, se borra esa carpeta y se repite la carga.

## Medición

`npm run evaluar` hace 50 preguntas y comprueba si el pasaje esperado sale entre los ocho primeros. No usa la IA.

| Fecha | Método | Aciertos | Puesto medio recíproco |
|---|---|---|---|
| 2026-12-25 | Palabras y raíces, texto del PDF | 43 de 50 (86 %) | 0,78 |
| 2026-12-25 | Palabras y raíces, texto oficial | 45 de 50 (90 %) | 0,80 |
| 2026-12-25 | Palabras y significado, texto oficial | 50 de 50 (100 %) | 0,90 |

La meta es el 85 %. Las preguntas y los rangos los escribió el agente de desarrollo: falta que los revise alguien con formación doctrinal.

Casi todos los fallos por palabras comparten causa: la pregunta no usa las palabras del Catecismo («bebés» por «niños», «se casan» por «celibato», «confesarme» por «confesión»). La búsqueda por significado los resuelve. Que acierte las 50 dice que la prueba se quedó corta, no que la búsqueda sea perfecta: hacen falta preguntas más difíciles.

## Alternativas

- **PostgreSQL con pgvector:** más capacidad, pero añade un servicio que mantener. Es el destino natural si hay despliegue con varios editores.
- **Base vectorial dedicada:** injustificada para este tamaño. Con 20.000 vectores, la comparación exacta en memoria tardó 143 ms.
- **Modelo pequeño dentro de Node (por ejemplo, multilingual-e5-small):** evitaría depender de Ollama. No se ha medido.

## Consecuencias

- Copiar un archivo es una copia de seguridad, siempre que se use la función de respaldo de SQLite.
- La búsqueda no depende de ningún servicio externo. Ollama corre en el mismo equipo y es opcional.
- Las raíces se calculan con reglas simples, que a veces unen palabras distintas. Cualquier cambio en ellas se comprueba con `npm run evaluar`.
- Preparar el índice tarda cerca de una hora en este equipo y se repite al cambiar de modelo. Mientras tanto Ollama está ocupado y las respuestas locales van más lentas.
