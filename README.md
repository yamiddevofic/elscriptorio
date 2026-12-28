# El Scriptorio

Biblioteca católica para estudiar con ayuda de la inteligencia artificial. Hoy permite estudiar el Catecismo de la Iglesia Católica y leer el catecismo antiguo de Astete. En el Catecismo actual puedes preguntar, buscar, leer cada numeral en su página, subrayarlo, comentarlo, compartirlo y escribir ensayos con sus citas. En Astete puedes seleccionar, preguntar y compartir fragmentos; tus subrayados y comentarios quedan en el cuaderno.

La IA es una ayuda para el estudio. No es una autoridad de la Iglesia ni sustituye a un sacerdote o a un catequista.

## Autoría

El Scriptorio fue concebido y dirigido por **Yamid Horacio Rodríguez** (`@yamiddevofic`). El desarrollo del código contó con asistencia de **Opus 5.6**.

Copyright © 2026 Yamid Horacio Rodríguez.

## Licencia

El código fuente original de El Scriptorio se ofrece bajo la GNU Affero General Public License, versión 3 o posterior (`AGPL-3.0-or-later`). Consulta el archivo [LICENSE](LICENSE).

La licencia aplica al código fuente original de la aplicación. El texto histórico del _Catecismo de la doctrina cristiana_ de Astete de 1787, usado en la instancia pública, es de dominio público y no queda sujeto a esta licencia. El Catecismo de la Iglesia Católica actual, la edición PDF usada para cargarlo, los documentos descargados, las imágenes y otros recursos siguen las condiciones de sus respectivos titulares. `datos/` está excluido del repositorio.

## Requisitos

- Node 24.15 o posterior.
- `pdftohtml` (paquete `poppler-utils`), solo para cargar el Catecismo.
- El PDF del Catecismo en la edición del Opus Dei (`catecismo20231031082545127124.pdf`), en la carpeta que contiene a `app/`. No se incluye porque tiene derechos de autor.

## Instalación

```bash
npm install
```

```bash
cp .env.example .env
```

```bash
npm run ingerir
```

```bash
npm run dev
```

La aplicación queda en <http://127.0.0.1:4310>. Si en el mismo equipo ya corre la instancia pública en ese puerto, pon `PUERTO=4311` en `.env` y abre <http://127.0.0.1:4311>: la conexión con IA, la búsqueda y el cuaderno solo se configuran en la instancia local. `npm run ingerir` toma del PDF la estructura y de vatican.va el texto oficial, comprueba que estén los 2.865 numerales y los guarda en `datos/`. La primera vez necesita internet y tarda unos cuatro minutos, por la pausa que pide el sitio. Los apuntes, los ensayos y el historial no se tocan.

## Asistente

**Antonio** es el asistente de estudio, nombrado en honor a san Antonio de Padua. Su botón con forma de monje franciscano abre el chat desde cualquier página y permanece visible mientras el panel está abierto. La barra principal también permite preguntar a Antonio, buscar palabras o abrir un numeral. El chat conserva la conversación al navegar dentro de la pestaña. Mientras lees el Catecismo está despierto y a ratos saca una lupa; solo se duerme en la portada y en la biblioteca, tras tres minutos sin actividad. Cada respuesta se puede compartir entera, con **Compartir la respuesta**, o solo una parte: selecciona el texto y elige **Compartir fragmento**. Lo compartido dice siempre que lo redactó una IA e incluye los numerales que cita. Las preguntas pueden guardarse en el historial del cuaderno cuando está habilitado.

Para **preguntar sobre un texto**, selecciónalo y elige **Preguntar**. Vale en el Catecismo, el catecismo antiguo, tus notas, tus recursos y tus ensayos. En Astete también puedes compartir la selección, subrayarla o comentarla desde la barra de lectura. El chat se abre allí mismo con el fragmento: escribe tu duda, o envía sin escribir para que lo explique. También responde a cómo estudiar mejor el Catecismo, con consejos prácticos que no son doctrina.

Antonio puede consultar documentos oficiales complementarios sobre liturgia, signos, historia, santos y oración. Para preparar el catálogo local y sus embeddings ejecuta

```bash
npm run preparar:fuentes
npm run indexar:fuentes
npm run evaluar:fuentes
```

El primer comando descarga diez documentos de la Santa Sede a `datos/fuentes/`. Requiere conexión a internet. El segundo usa el modelo de embeddings elegido en Configuración y Ollama en este equipo. Puede interrumpirse y continuar donde quedó. El tercero compara la búsqueda híbrida y por palabras con preguntas de prueba, sin generar respuestas con IA. Reinicia el servidor si ya estaba abierto al preparar los documentos. El servidor completa en segundo plano los vectores pendientes y puede buscar por palabras mientras tanto. Evita ejecutar el indexador manual mientras el servidor ya está indexando.

Los textos complementarios se usan con un modelo de IA local. Con un proveedor de nube solo se ofrecen enlaces de lectura relacionados. Los documentos descargados y sus vectores permanecen fuera de Git. Revisa los derechos de cada fuente antes de distribuirla o habilitar otros usos.

Buscar y leer funciona sin IA. Para que las preguntas se respondan, elige en **Configuración → Conexión con IA** quién lo hace:

- **Local**, con [Ollama](https://ollama.com). Es lo inicial. No cuesta dinero y las preguntas no salen del equipo. Se detecta solo; hace falta al menos un modelo que redacte, por ejemplo `ollama pull llama3.2:3b`. Sin tarjeta gráfica, cada respuesta suele pasar de un minuto. Si el equipo está ocupado, espera y sigue solo; si no va a poder, corta enseguida. En ambos casos dice la causa y qué hacer: memoria, batería, ahorro de energía, Ollama cerrado u otro modelo cargado.
- **Nube**, con la clave de uno de quince proveedores: Anthropic, OpenAI, Google, Mistral, DeepSeek, xAI, Groq, Cohere y otros, o cualquiera compatible con OpenAI. La pregunta y los numerales se envían a ese proveedor.

El botón «Probar conexión» comprueba cualquiera de los dos. Las claves se guardan sin cifrar en `datos/claves.json`, que Git ignora y solo puede leer tu usuario. Nunca llegan al navegador. También valen las variables de entorno habituales, como `OPENAI_API_KEY`, y para Claude:

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

El tope mensual en dólares **solo se aplica a Claude**: con otro proveedor, pon un límite de gasto en tu cuenta.

## Búsqueda por significado

Encuentra pasajes aunque la pregunta use otras palabras. Todo ocurre en este equipo, con `ollama pull embeddinggemma`. Hay que preparar el Catecismo una vez, cerca de una hora, desde **Configuración → Búsqueda** o con:

```bash
npm run indexar
```

Se puede interrumpir y continuar. Hasta que termine, se busca por palabras.

## Cuaderno

En **Cuaderno → Preguntas** puedes guardar dudas para investigarlas después, anotar fuentes y escribir tu propia respuesta. Cada pregunta tiene un estado pendiente, investigando o respondida. También puedes guardarla desde la barra de búsqueda con **Guardar como pregunta**. La ayuda de Antonio es opcional y su borrador solo se incorpora cuando lo decides. Todas se ven en la **Biblioteca**, con sus fuentes y tu conclusión. En **Biblioteca → Tus recursos** guardas libros, artículos, páginas, videos o audios, sueltos o dentro de una investigación. Antonio no abre los enlaces: solo lee el fragmento o resumen que escribas. Estas preguntas se conservan en el equipo aunque desactives el historial automático.

La lupa realiza una búsqueda. En las páginas interiores la barra está en la cabecera y propone secciones y numerales mientras escribes. Para solicitar una respuesta de IA, elige **Preguntar a Antonio**.

Reúne tus subrayados, comentarios, notas, ensayos e historial. Los fragmentos anotados de Astete aparecen en **Apuntes** con su sección y enlace de vuelta al texto. En `MODO=local` se guarda en `datos/scriptorio.db`, sin cifrar y solo para quien administra ese equipo. En el servicio público, el cuaderno requiere una cuenta verificada y cada persona ve solo sus propios datos; la selección, la pregunta y el compartir de Astete siguen disponibles sin cuenta. **Protege las copias de seguridad de la base como datos personales.**

En un apunte puedes poner hasta seis **imágenes**: elígelas con **Añadir imágenes** o pégalas en el texto. Se reducen en el navegador, se guardan en la misma base y no se envían a otro servicio. Antonio no las lee.

En **Biblioteca → Diccionario** hay 870 palabras de la fe. En 580 lees la frase literal del Catecismo que las define, con su numeral. Las otras 290 son borradores escritos por una IA, porque el Catecismo no las define: Antonio no los usa hasta que los apruebes en **Por revisar**. Puedes corregir cualquiera, volver a la original y añadir las que falten; **Buscar en el Catecismo** propone el numeral sin usar IA. Lo tuyo se guarda en la misma base ([ADR-014](docs/decisions/ADR-014-diccionario-de-terminos.md)).

La IA recibe con cada pregunta hasta tres cosas parecidas de tu cuaderno. Puede citar tus apuntes, ensayos, recursos, investigaciones respondidas y definiciones revisadas, marcados como `[N1]` y siempre como tuyos: complementan al Catecismo, que es la fuente de verdad, y no bastan para respaldar una respuesta. Con un proveedor de nube no se envían salvo que lo actives en **Configuración → Cuaderno**, donde también puedes dejar de guardar el historial.

## Portada

La portada es un scriptorio medieval en 3D (`src/web/escena/scriptorio.ts`): una biblioteca de piedra con estantes, plantas y antorchas y, sobre la mesa de roble, el Catecismo abierto por su índice. Puedes acercarte a la mesa y al libro, hojearlo arrastrando la página y abrirlo por un capítulo; tocar un renglón o buscar algo entra en él. La vela y las antorchas cambian el tema; los libros llevan a la Biblioteca, y el cuaderno, al Cuaderno. Todo tiene también su enlace o su botón, Escape da un paso atrás y sin WebGL la portada funciona igual.

Las hojas, las cintas, la llama y el polvo se mueven con peso y con el aire que levanta la mano. Esa física está en `src/web/escena/fisica.ts`, sin Three.js, y tiene sus propias pruebas. Lo que decide cada parte de la escena está en [ADR-005](docs/decisions/ADR-005-experiencia-visual-y-3d.md).

El botón de pausa detiene la escena, las demás animaciones y el desplazamiento suave, y se recuerda en el navegador. Con «reducir movimiento» en el sistema, todo aparece quieto.

Al bajar, la mesa continúa bajo las hojas de la presentación, al mismo paso que la página, y unas letras componen el grabado. El desplazamiento mueve la animación en los dos sentidos.

## Apariencia y lectura

Viene puesto el tema oscuro. En **Configuración → Apariencia** eliges el tema, el tamaño de la letra, el espacio entre renglones y la letra de los textos. Se guarda en ese navegador.

Las flechas junto a la barra regresan a lo que consultaste antes, sea un numeral, un documento o una búsqueda, y vuelven a adelantar. Las búsquedas se conservan mientras no recargues la página.

## Leer en el libro

El Catecismo, los resultados de búsqueda y el catecismo antiguo se leen en páginas: dos enfrentadas en el computador y una en el teléfono. Se pasan con los botones, las flechas del teclado, tocando el margen o deslizando el dedo; al acabar el capítulo sigue el siguiente. Con poco alto o al imprimir, el texto corre seguido.

Mientras escribes en la barra, si un texto responde por sí solo, aparece ahí mismo. Primero solo dice dónde podría estar; cuando es casi seguro, muestra sus palabras. Las preguntas que piden explicar o comparar van a Antonio ([ADR-004](docs/decisions/ADR-004-ia-y-rag.md)).

El **estante de la Biblioteca** (`src/web/escena/estante.ts`) dibuja en 3D las mismas obras de la lista. Al señalar una, su libro sale; en el teléfono, el primer toque lo saca y el segundo lo abre. Solo gasta mientras algo se mueve, y sin WebGL queda la lista.

Los datos de **Contacto** y la autoría del pie están en `src/web/contacto.ts`. Son públicos: pon solo los que quieras mostrar. El formulario de PQRS abre WhatsApp o el correo con el mensaje escrito; la aplicación no lo guarda ni lo envía por su cuenta. Las **preguntas frecuentes** se editan en `src/web/paginas/PreguntasFrecuentes.tsx`.

El **catecismo de Astete** está en `src/contenido/astete-1787.json` y su ficha en `src/conocimiento/catecismos-antiguos.ts`. El texto viene de Wikisource (CC BY-SA 4.0): conserva la atribución si lo reutilizas.

El grabado de _San Jerónimo_ es de dominio público; su origen está en [ADR-005](docs/decisions/ADR-005-experiencia-visual-y-3d.md).

## Variables

Todas las variables son opcionales y se leen de `.env`.

| Variable              | Por defecto              | Para qué sirve                                                                                                                                                             |
| --------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MODO`                | `publico`                | `local` muestra el texto del Catecismo y permite usar la IA en localhost o en una LAN protegida. `publico` busca y responde con el de Astete. `.env.example` trae `local`. |
| `ANFITRION`, `PUERTO` | `127.0.0.1`, `4310`      | Dirección y puerto. Para la LAN usa una IPv4 privada y un puerto que no use la instancia pública.                                                                          |
| `CLAVE_RED_LOCAL`     | —                        | Clave de al menos 32 caracteres. Obligatoria al enlazar el modo local a una IP privada o a `0.0.0.0`; protege toda la aplicación con autenticación HTTP básica.            |
| `URL_PUBLICA`         | —                        | Dirección pública, si la hay. Activa las direcciones absolutas, la vista previa con imagen y `sitemap.xml`                                                                 |
| `URL_LOCAL`           | —                        | En la instancia pública: dirección de la local en el mismo equipo. Al abrir la pública desde localhost, lleva a ella                                                       |
| `RUTA_BASE`           | `datos/scriptorio.db`    | Archivo de la base                                                                                                                                                         |
| `NIVEL_REGISTRO`      | `info`                   | `error`, `aviso`, `info` o `detalle`                                                                                                                                       |
| `OLLAMA_URL`          | `http://127.0.0.1:11434` | Dirección de Ollama                                                                                                                                                        |
| `MODELO_IA`           | `claude-opus-5-6`        | Modelo de Claude mientras no elijas otro en Configuración                                                                                                                  |
| `TOPE_MENSUAL_USD`    | `5`                      | Gasto máximo aproximado al mes con Claude                                                                                                                                  |
| `PREGUNTAS_POR_HORA`  | `30`                     | Límite por hora con IA de nube                                                                                                                                             |

Las variables de Antonio en público (`IA_PUBLICA`, `CLOUDFLARE_*`, `MODELO_PUBLICO`, `MODELO_RESPALDO` y sus límites) y las del acceso privado (`CORREO_PRIVADO`, `ACCESS_*`) están explicadas en `.env.example`.

No abras `MODO=local` a otras personas: el texto del Catecismo pertenece a la Libreria Editrice Vaticana y hace falta su permiso. Desde un dominio solo arranca protegido y para un único correo ([ADR-011](docs/decisions/ADR-011-acceso-privado-por-dominio.md)).

## Abrir la instancia local en el teléfono

Mantén la instancia pública en modo `publico`. Para usar la instancia completa desde el teléfono, ejecuta una segunda instancia en modo `local`, con otro puerto y una base de datos propia. Configura `ANFITRION` con la IP privada del PC, `PUERTO=4311` y `CLAVE_RED_LOCAL` con una clave larga. El teléfono y el PC deben estar en la misma red Wi-Fi; en el teléfono abre `http://IP-PRIVADA-DEL-PC:4311` e inicia sesión con el usuario `scriptorio` y la clave configurada.

La autenticación también protege las API, las páginas y la configuración. No abras el puerto 4311 en el router hacia Internet. La instancia pública y la local deben usar bases de datos distintas.

## Pruebas

| Comando                      | Qué comprueba                                                                                                                                                                                                                                                                                                           |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run verificar`          | Estilo, tipos, reglas e integración                                                                                                                                                                                                                                                                                     |
| `npm run test:e2e`           | La aplicación en un navegador, en escritorio y móvil. Usa el Chromium o Chrome del sistema; si no hay, instálalo con `npx playwright install chromium`. La duración depende de la carga del equipo; si aparecen timeouts, repite con `npx playwright test --workers=1`. Con `TRAZA=1` guarda cada paso de lo que falle. |
| `npm run evaluar`            | Si la búsqueda encuentra el pasaje correcto en 63 preguntas, entre los cinco primeros, por palabras y por significado. Necesita el Catecismo cargado.                                                                                                                                                                   |
| `npm run evaluar:directas`   | Si la barra acierta al enseñar un texto como respuesta, y si calla cuando debe. Necesita el Catecismo cargado y su índice por significado.                                                                                                                                                                              |
| `npm run evaluar:respuestas` | Hace preguntas reales, incluidas las delicadas, al modelo local y muestra cada respuesta para que la juzgue una persona. Con `-- publico` usa el catecismo de Astete. Que cite el numeral previsto es un acierto mecánico: no dice si la respuesta es fiel. Tarda varios minutos y no gasta saldo.                      |

Ninguna prueba automática llama a la IA real ni gasta saldo.

## Producción en este equipo

```bash
npm run build
```

```bash
npm start
```

## Publicación en `scriptorio.yamid.dev`

La aplicación incluye aislamiento del cuaderno por cuenta y un acceso opcional con verificación de correo de Cloudflare Access. La guía de [publicación con Cloudflare Tunnel](docs/despliegue-publico-cloudflared.md) prepara los servicios systemd, el DNS y las rutas de Access.

| Modo                     | Quién entra         | Qué ve                                                                                                                                                                                                                                      |
| ------------------------ | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Público                  | Cualquiera          | El catecismo de Astete (1787) entero, con búsqueda y, si lo enciendes, Antonio; el índice del actual con enlaces a vatican.va, y su propia IA si la conecta ([ADR-013](docs/decisions/ADR-013-catecismo-antiguo-e-ia-propia-en-publico.md)) |
| Privado desde el dominio | Solo tu correo      | Todo, igual que en tu equipo ([ADR-011](docs/decisions/ADR-011-acceso-privado-por-dominio.md))                                                                                                                                              |
| Local                    | Quien usa tu equipo | Todo                                                                                                                                                                                                                                        |

## Límites conocidos

- **Ninguna respuesta redactada por la IA tiene aprobación doctrinal.** `llama3.2:3b` cita un numeral previsto en los siete casos de `npm run evaluar:respuestas`, pero eso es un acierto mecánico. Los fallos de doctrina, matiz, premisa, cita literal y abstención que se observaron ya no los redacta la IA: se copian las frases del Catecismo. Los demás temas pueden tener errores parecidos.
- **La selección de esas frases está pendiente de revisión** por alguien con formación doctrinal, igual que sus dos aclaraciones y el mensaje de auxilio (`src/dominio/delicados.ts`, `src/ia/literal.ts`). La lista de lo que hay que mirar está en [ADR-004](docs/decisions/ADR-004-ia-y-rag.md).
- En `npm run evaluar`, el 27 de diciembre de 2026: por palabras, 51/63; con significado, 63/63; con significado y diccionario, 63/63 (puesto medio recíproco 0,93). Son aciertos mecánicos: que aparezca el pasaje previsto.
- Al escribir en la barra (`npm run evaluar:directas`, el mismo día): de 63 preguntas de ajuste muestra 49 y acierta 48; de 30 apartadas, muestra 24 y acierta las 24. También son aciertos mecánicos.
- La escena de la portada no siempre llega a 30 cuadros por segundo en un equipo modesto y no se ha probado en un teléfono real. Las medidas están en [ADR-005](docs/decisions/ADR-005-experiencia-visual-y-3d.md).
- De los proveedores de nube se ha comprobado que su dirección responde, no una conversación real: no había claves para hacerlo.
- El texto oficial corrige unas treinta erratas de la página web y tiene dos variantes por revisar (ADR-003).
- No funciona sin conexión con el servidor. Se puede añadir a la pantalla de inicio, pero falta el Service Worker.
- No hay panel de administración ni contenidos de las otras seis secciones.

## Documentación

- [Hoja de ruta y avance](docs/ROADMAP.md)
- [Propuesta técnica](docs/PROPUESTA-TECNICA.md)
- [Arquitectura](docs/ARCHITECTURE.md)
- [Decisiones](docs/decisions/)
- [Visión del producto](docs/PROJECT.md)
