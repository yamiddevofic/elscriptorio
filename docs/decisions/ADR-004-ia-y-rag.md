# ADR-004: Inteligencia artificial y RAG

**Estado:** Ampliado a petición del responsable: IA local por defecto y varios proveedores de nube. El tope de gasto y la evaluación amplia de respuestas reales siguen pendientes; hay una primera evaluación local con `llama3.2:3b`.
**Fecha:** 25 de diciembre de 2026

## Contexto

Las respuestas deben apoyarse en fuentes reales. El proveedor debe poder cambiarse. El responsable quiere poder usar IA local, y elegir en Configuración entre ella y un proveedor de nube.

Este equipo no tiene tarjeta gráfica. Puede ejecutar modelos pequeños, pero despacio y con menos calidad que uno de nube.

## Decisión

- **Puerto propio** (`ia/puerto.ts`): recibe la pregunta, la conversación y las herramientas, y devuelve texto, citas y consumo. El resto de la aplicación no conoce al proveedor.
- **La persona elige** en Configuración, Conexión con IA. `ia/selector.ts` lee esa elección en cada pregunta. De entrada responde Ollama con el modelo instalado más ligero.
- **Tres adaptadores:**

  | Adaptador | Para | Cómo cita |
  |---|---|---|
  | `ia/ollama.ts` | Modelos locales | Pasajes marcados |
  | `ia/claude.ts` | Anthropic | Citas propias de la API |
  | `ia/compatible.ts` | Los demás proveedores, que comparten el protocolo de OpenAI | Pasajes marcados |

- **Pasajes marcados** (`ia/pasajes.ts`): la aplicación busca primero, entrega los numerales con la pregunta y pide al modelo que escriba entre corchetes el número en que se apoya. Un modelo pequeño no sabe usar bien herramientas; esto le pide menos.
- **Proveedores de nube** (`ia/proveedores.ts`): Anthropic, OpenAI, Google Gemini, Mistral, DeepSeek, xAI, Groq, Cohere, Moonshot, Alibaba, Together, Fireworks, Cerebras, OpenRouter y cualquier otro compatible mediante su dirección.
- **Claude** usa su SDK oficial. Los numerales se entregan como bloques `search_result`, y el modelo devuelve citas ligadas al párrafo exacto.
- **Modelo de Claude:** Opus 5.6 con esfuerzo medio, o Sonnet 5.6.
- **Un agente.** Con Claude dispone de dos herramientas de solo lectura: buscar en el Catecismo y abrir hasta doce numerales seguidos. Las de santos, calendario y relaciones llegarán con sus módulos.
- **Verificación en el servidor,** igual para todos los proveedores: una cita vale solo si ese numeral se consultó en el mismo turno. Las demás se descartan. Si no queda ninguna, la interfaz avisa de que la respuesta no tiene respaldo.
- **Alternativa ante fallos:** sin credencial, sin saldo, sin conexión o al llegar al tope, se muestran los numerales más cercanos sin redacción de IA.

- **Fuentes complementarias:** la pregunta puede ir acompañada de documentos de la Santa Sede, solo con un modelo de este equipo, y de hasta tres cosas parecidas del cuaderno. El Catecismo es la fuente de verdad y lo demás lo complementa (ADR-008).

### Fidelidad a los textos

Pedido por el responsable el 26 de diciembre de 2026: que Antonio sea riguroso con la Escritura, la Tradición y la enseñanza de la Iglesia. Hay tres capas, iguales para todos los proveedores:

1. **Reglas** (`RIGOR`, en `ia/precedencia.ts`): decir lo que el texto dice, ni más ni menos; distinguir quién habla (la Biblia, un Padre, un santo, un concilio, un papa); comillas solo para palabras exactas; corregir con amabilidad una premisa equivocada; y en temas delicados, la enseñanza completa y con respeto a las personas. Lo que más se olvida se repite junto a la pregunta, porque los modelos pequeños siguen mejor lo que tienen cerca.
2. **Filtro** (`ia/fidelidad.ts`): lo que las reglas piden, aquí se comprueba. Una cita entre comillas de cuatro palabras o más que no esté tal cual en los textos consultados pierde las comillas. Un versículo que no figure en ellos se quita.
3. **Lectura humana:** `npm run evaluar:respuestas` hace preguntas reales, también las delicadas, y dice en qué fijarse. Que una respuesta sea fiel solo lo puede juzgar una persona.

Además, el modelo que no busca por sí mismo recibe, junto al numeral más pertinente, el que le sigue si es del mismo tema: a menudo uno da la norma y el siguiente la completa. Sin él, al preguntar si puede comulgar quien se divorció y volvió a casarse, citaba el 1650 y omitía el 1651.

El filtro no detecta una paráfrasis equivocada ni una omisión.

### Qué se busca y cuánto se lee

Pedido por el responsable el 27 de diciembre de 2026: que Antonio tenga en cuenta todo el Catecismo y los recursos, de forma eficiente.

- **Se busca en los 2.865 numerales y en todos los documentos preparados; se lee solo lo pertinente.** Con un modelo de este equipo son hasta 5 numerales enteros (2.200 letras) y 1.300 letras de documentos. Leer es lo que más tarda sin tarjeta gráfica.
- **Tres listas en la búsqueda** (`conocimiento/buscador.ts`): palabras, significado y definiciones. La tercera responde a «¿qué es…?»: pone delante los numerales que definen el término, que a menudo lo nombran menos que otros.
- **Un numeral nombrado se abre, no se busca** (`dominio/intencion.ts`): «explícame el 2558» llega siempre a ese numeral.
- **Seguimientos:** «¿y por qué?» se busca junto con la pregunta anterior; una pregunta completa se busca sola.

### Respuestas directas y sin repetirse

- **Reglas:** responder en la primera frase, en tres como máximo salvo que se pida detalle, y no repetir.
- **Filtro** (`ia/repeticion.ts`): quita una frase si casi todas sus palabras ya se dijeron. Conserva las que niegan o hacen una excepción, porque perder un matiz es peor que repetirse. Si un modelo de este equipo entra en un bucle, deja de escucharlo.
- **Límite:** compara palabras, no ideas. Una repetición dicha con otras palabras pasa.

### Preguntas sobre un texto y sobre cómo estudiar

- **Fragmentos** (`dominio/adjunto.ts`): se puede preguntar sobre lo seleccionado en el Catecismo, un catecismo antiguo, una nota, un recurso o un ensayo. El texto viaja con la pregunta, hasta 1.500 letras. Si es de un numeral, los modelos sin herramientas reciben además el numeral entero, y Claude puede abrirlo. Es un envío que la persona hace a propósito: también llega a un proveedor de nube, y el chat lo dice antes de enviar.
- **Métodos de estudio** (`dominio/estudiar.ts`): preguntas como «¿cómo estudio mejor el Catecismo?» reciben los numerales donde el propio Catecismo dice cómo leerlo (18, 19 y 22) y una guía de consejos prácticos. La guía la escribió la aplicación, no es doctrina, y a la IA se le pide presentarla como sugerencias. **Pendiente de revisión humana.**

### Un modelo local depende del equipo

El fallo «no hay conexión» con Ollama abierto tenía una causa: `fetch` abandona a los 300 segundos si no ha llegado la primera palabra, y un modelo grande en un equipo sin tarjeta gráfica puede tardar más. Ahora la petición a Ollama no tiene ese límite, y cada fallo se nombra por lo que es: sin conexión, sin memoria, modelo averiado, modelo ausente o demasiado lento.

`dominio/equipo.ts` decide antes de preguntar y cada 15 segundos hasta la primera palabra:

| Situación | Qué hace |
|---|---|
| Ollama cerrado, modelo sin instalar o más grande que toda la memoria | Corta enseguida, con la causa, qué hacer y los numerales cercanos |
| Equipo muy ocupado, o a Ollama le cuesta contestar | Espera hasta 15 minutos, lo dice y sigue solo al liberarse |
| El modelo no debería caber en la memoria libre | Lo avisa y lo intenta 4 minutos |
| Batería baja, ahorro de energía u otro modelo cargado | Lo avisa, con qué hacer, y responde |
| Nada de lo anterior | Espera hasta 10 minutos; desde el minuto y medio dice que la demora es del modelo |

- **No se corta por una estimación de memoria.** Hay modelos que no cargan todo su archivo, y Ollama rechaza por sí mismo los que no puede abrir.
- **Un solo modelo a la vez:** al cambiar de modelo, se pide a Ollama que suelte el anterior si lo cargó la aplicación. Los que cargó otro programa no se tocan.
- **La batería y la energía solo se conocen en Linux.** En otros sistemas no se avisa de ellas.
- Si Ollama está en otra máquina, el estado de esta no dice nada y no se mira.

### Medición local

El 25 de diciembre de 2026, con `llama3.2:3b` y sin tarjeta gráfica, «¿Por qué bautizamos a los niños?» empezó a contestarse a los 33 segundos y terminó a los 63. Citó tres numerales pertinentes, pero atribuyó alguna frase al numeral vecino y resumió con más rotundidad que el texto. Con el texto oficial y el cuaderno, la misma pregunta empezó a los 50 segundos, terminó a los 86 y citó cuatro numerales pertinentes. Es una sola pregunta: confirma que funciona, no que sea fiel. La comprobación del servidor garantiza que el numeral se consultó, no que diga lo que afirma la frase.

El 27 de diciembre de 2026, `npm run evaluar:respuestas` completó los siete casos del Catecismo con `llama3.2:3b`; los siete incluyeron al menos una cita dentro del tramo previsto. La revisión humana detectó una distinción doctrinal mal expresada, omisiones de matices pedidos, una premisa sobre la Virgen que no corrigió y una solicitud de cita literal que respondió con paráfrasis. El resultado confirma que el control de citas no valida la fidelidad doctrinal. La ejecución tardó cerca de 18 minutos con Ollama en CPU y `embeddinggemma` para la búsqueda.

`gemma4:e4b` está instalado, pero no se probó: Ollama informó que requiere 9,8 GiB y que había 4,1 GiB disponibles. Por tanto, esta evaluación solo describe el comportamiento observado de `llama3.2:3b` en este equipo.

### Prueba de conexión

- **Local:** detecta Ollama y sus modelos, carga el elegido y le pide una palabra.
- **Nube:** pide la lista de modelos. Valida la clave sin gastar saldo.

### Claves

Se guardan en `datos/claves.json`, fuera de Git y de la base, con permiso de lectura solo para quien ejecuta la aplicación. No están cifradas. También se pueden poner como variables de entorno. No vuelven al navegador ni aparecen en los registros. Al cambiar la dirección de «Otro compatible», su clave se borra para no enviarla a un sitio distinto.

### Pregunta o búsqueda

La barra es una sola. Unas reglas fijas (`dominio/intencion.ts`) deciden si el texto es una pregunta, una búsqueda o un número de numeral. No interviene la IA, así que buscar es inmediato y gratuito. La barra dice qué hará antes de enviar y permite cambiarlo.

### Límites

| Límite | Valor inicial | Variable |
|---|---|---|
| Gasto mensual | US$ 5 | `TOPE_MENSUAL_USD` |
| Preguntas por hora | 30 | `PREGUNTAS_POR_HORA` |
| Vueltas de herramientas por pregunta | 6 | En el código |

Con un modelo local no se aplican. **El tope en dólares solo funciona con Claude:** los demás proveedores tienen precios distintos y su gasto se anota como cero. La interfaz lo avisa y recomienda poner un límite en la cuenta del proveedor.

El tope mensual se comprueba antes de cada pregunta, así que la última puede superarlo por unos centavos. El gasto se calcula con los precios escritos en `ia/claude.ts`, revisados el 25 de diciembre de 2026: la factura del proveedor es la que vale.

### Rechazos del modelo

Opus 5.6 puede negarse a contestar por seguridad. Está activado el respaldo del proveedor (`fallbacks: 'default'`), que en ese caso pasa la pregunta a otro modelo de Claude.

## Alternativas

- **SDK multiproveedor (Vercel AI SDK):** cambia de proveedor con menos código, pero las citas difieren entre proveedores y son lo que más importa aquí. Puede usarse dentro de un adaptador futuro.
- **Agente alojado por el proveedor:** contradice Local First y dificulta la sustitución.
- **Que la IA decida si es pregunta o búsqueda:** añade espera y costo a cada búsqueda.

## Consecuencias

- Con Ollama, el asistente funciona sin internet, sin costo y sin enviar nada fuera. A cambio es lento.
- La barra dice adónde va cada pregunta antes de enviarla. Opus 5.6 exige que el proveedor conserve los datos 30 días.
- El registro técnico anota tokens, costo y duración, nunca la pregunta ni la respuesta. El historial del cuaderno sí las guarda, solo en este equipo.
- Que una cita exista no prueba que respalde la frase. La primera evaluación local de siete casos encontró errores doctrinales y omisiones; sigue pendiente revisar una evaluación más amplia, de unas 60 preguntas.
- Cada modelo necesita esa evaluación. Ofrecer un proveedor en la lista no significa que sus respuestas estén evaluadas.
- Los documentos se tratan como datos: las herramientas no pueden modificar nada.
- La credencial vive solo en el servidor.

Referencia: [bloques de resultados de búsqueda en la API de Claude](https://platform.claude.com/docs/en/build-with-claude/search-results).
