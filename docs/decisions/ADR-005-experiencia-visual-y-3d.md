# ADR-005: Experiencia visual y movimiento

**Estado:** Revisado a petición del responsable; la última vez, el 28 de diciembre de 2026
**Fecha:** 25 de diciembre de 2026

## Contexto

La primera versión proponía un manuscrito contemporáneo, con un rosetón en Three.js en la portada. Al verla, el responsable pidió otra dirección:

- Una web más minimalista, sin perder la animación.
- El estudio del Catecismo en el centro, con una barra para preguntar o buscar desde el primer momento.
- Aspecto moderno con tema claro y oscuro, sin estética medieval.
- Icono en blanco y negro, de trazo simple.
- Iconos animados en la portada para elegir por dónde empezar.

Más tarde, ese mismo día, pidió para la portada:

- Un fondo en Three.js relacionado con la aplicación y siempre animado, en lugar de los iconos.
- El eslogan «El Scriptorio: donde la Tradición se encuentra con la inteligencia».
- El título y la barra dentro de una zona en blanco, sin nada animado.
- Debajo, qué es El Scriptorio, qué se encuentra en él y cómo contactar.
- Animaciones ligadas al desplazamiento, para que no se parezca a otras portadas.
- Que no todo esté en la portada: las dudas y el contacto van en sus propias páginas.
- Todo simétrico, un tema oscuro mejor y prioridad al teléfono.

El 27 de diciembre de 2026 pidió que la portada fuera un scriptorio de verdad, interactivo, con el Catecismo abierto sobre la mesa; que buscar y leer se sintiera como estar dentro de ese libro, con sus páginas que se pasan; y que lo de abajo de la portada continuara la misma mesa. Todo sin perder el estilo sobrio.

Al verlo, ese mismo día pidió una estética más medieval, sin perder el estilo ni los detalles, y que la física, la coherencia y la interacción fueran más realistas e inmersivas. Esto sustituye, para la escena y las páginas de lectura, a la indicación del día 25 de evitar la estética medieval. La interfaz sigue siendo neutra.

El 28 de diciembre de 2026 pidió poder acercarse a la mesa y al libro y abrirlo por un capítulo; un fondo de biblioteca con estantes, plantas, antorchas y un letrero de madera; un cuaderno con su pluma en lugar de la navaja; el tema oscuro por defecto; ajustes de lectura; en el teléfono, solo la pregunta y la barra; menos botones a la vista; una Biblioteca que parezca hecha de documentos; que el Catecismo público se recorra como el local; y poder regresar y adelantar en lo consultado.

## Decisión

**Interfaz neutra.** Blanco, negro y grises. El color se reserva para distinguir las partes del Catecismo. Los valores están en `estilos/variables.css` y una prueba comprueba su contraste en los dos temas.

**Dos letras para leer.** Schibsted Grotesk en la interfaz y en las respuestas de la IA; Literata solo en el texto del Catecismo. Así se distingue a simple vista lo que dice la fuente de lo que redacta la máquina. La gótica Pirata One (OFL 1.1, 8 KB) solo talla el letrero de la portada.

**Tema oscuro, claro o el del sistema.** Viene puesto el oscuro. Se cambia en Configuración, Apariencia, y la elección se guarda en el navegador. `public/tema.js` la aplica antes de pintar, para que no haya un destello.

**Ajustes de lectura.** En Apariencia se eligen el tamaño de la letra, el espacio entre renglones y si los textos llevan serifa, con una muestra al lado. Se guardan en el navegador y se aplican antes de pintar, como el tema.

**Regresar y adelantar.** Dos flechas junto a la barra recorren lo consultado: numerales, documentos y búsquedas. Usan el historial de la pestaña, igual que los botones del navegador. Se conservan en memoria los últimos 20 estudios; el historial guarda solo su número, para que lo preguntado no quede en la dirección. Al recargar se pierden.

**Cada cosa en su lugar.** Ninguna página hace el trabajo de otra:

| Página | Para qué |
|---|---|
| Portada | Preguntar o buscar; debajo, qué es El Scriptorio y qué contiene |
| Catecismo | El índice del libro y los seis temas para empezar |
| Biblioteca | Los catecismos y las seis colecciones, cada una con sus documentos; en local, además, el diccionario, las investigaciones y los recursos |
| Preguntas frecuentes | Dudas sobre las fuentes, Antonio y los datos |
| Contacto | Correo, WhatsApp y formulario de PQRS |
| Configuración | Conexión con IA, Búsqueda y Apariencia, cada una en su apartado |

**Icono de la aplicación.** Un escritorio con un libro abierto y una pluma, en trazo negro sobre blanco.

**La portada es la mesa del scriptorio.** Una mesa de roble ante un muro de sillares, con estantes de libros, plantas, antorchas y un letrero de madera que dice «El Scriptorio». De día entra el sol por una ventana; en el tema oscuro alumbra una vela. Está en `src/web/escena/`.

| Qué hay | Qué hace |
|---|---|
| El Catecismo, abierto por su índice | Se hojea arrastrando o con los botones. Al acercar el puntero al borde, la esquina se despega. Tocar un renglón entra en el libro y abre ese capítulo |
| La vela | Cambia entre el tema claro y el oscuro: se enciende, o se apaga y echa humo |
| Los libros apilados | Llevan a la Biblioteca. Al señalarlos se separan un poco |
| Las antorchas | Lo mismo que la vela |
| Los estantes | Lo mismo que los libros |
| El cuaderno con su pluma, donde está habilitado | Lleva al Cuaderno |

- **Acercarse.** Hay tres distancias: la sala, la mesa y el libro. Se avanza tocando la mesa o el libro, o con un solo mando al pie de la portada, que en cada distancia ofrece solo lo que sirve ahí. Escape deshace el camino. Al acercarse, el título se aparta y la barra pasa a la cabecera. Desde la mesa, **Capítulos** abre el índice y el libro se abre por el elegido.
- **En el teléfono** quedan la pregunta, la barra y el scriptorio entero. La primera vez que se toca el libro, se acerca; el globo de Antonio no aparece en la portada, para no taparlo.
- **La luz de los muebles está precalculada** por vértice (`horno.ts`), no con más focos: así los estantes no cuestan cuadros.

- **Entrar en el libro.** Al buscar, preguntar o tocar un capítulo desde la portada, la cámara baja hasta la página y su papel llena la pantalla. Detrás ya está la página de destino, del mismo color. Dura menos de dos segundos y no retrasa la búsqueda, que sale al mismo tiempo.
- **El índice es de verdad.** Sale de `indice.ts` (`pliegos.ts` lo reparte en páginas). En la instalación pública el libro es el de Astete, porque es el que allí se puede leer (ADR-013).
- **Nada solo con el ratón.** Todo lo que hace la escena tiene su enlace o botón fuera de ella. Para el teclado y los lectores de pantalla, el lienzo no existe.
- **Un taller medieval, sin recargar.** El libro es un códice de tapas de cuero, con cantoneras, broches y dos cintas de registro. Sus páginas son de pergamino, con pauta, hiedra en los márgenes y letras rubricadas en rojo y azul. Alrededor hay un cirio en su candelero, libros de tapas gofradas, un tintero de barro, un cuaderno con su pluma y hojas con el prólogo de san Juan en latín. El adorno no lleva texto propio ni copia ningún manuscrito, y el centro del muro queda liso, que es donde se lee.
- **La luz sale de donde se ve.** De día, sombras y relieve del muro obedecen a la misma ventana. De noche, a la llama: si tiembla, tiemblan las sombras. En el teléfono la vela es baja y su luz se sube para que las dos páginas se lean.
- Las sombras dinámicas se conservan también en pantallas táctiles. El mapa usa PCF suave, una cámara acotada a la distancia útil y una textura de contacto de mayor resolución para que papel, metal y mesa no presenten tramado. En móvil se oculta solo la hoja suelta afectada; el libro y el cuaderno permanecen visibles. El lienzo conserva al menos la densidad inicial (hasta 2×); si el equipo no la sostiene, se detiene antes de degradar la imagen.
- **Lo que se mueve tiene peso** (`fisica.ts`, sin Three.js y con sus pruebas):
  - La hoja sigue justo al dedo por donde se la cogió. Soltada, cae al lado al que se inclina; si lleva impulso, sigue. Al levantarla se comba hacia delante y al caer, el aire la retrasa y la frena.
  - Las cintas cuelgan, saltan la repisa del atril y se apoyan en la mesa.
  - La mano y las hojas mueven el aire: se ladea la llama, se balancea la pluma, se levantan las esquinas sueltas y se aparta el polvo. El polvo solo se ve donde le da la luz.
- **Todo se dibuja en el momento:** la piedra, la madera, el pergamino, el cuero y las páginas se generan en el navegador (`piedra.ts`, `materia.ts`, `ornamento.ts`, `imprenta.ts`). No hay fotografías ni modelos que descargar ni derechos que comprobar.
- **Título y barra legibles.** Antes no se dibujaba nada detrás de ellos. Ahora hay piedra o madera, y una prueba de navegador mide el contraste real de cada texto sobre lo dibujado, en los dos temas: 4,5:1 o más. Por eso los enlaces de la cabecera van en tinta en la portada, y no en el gris de las demás páginas: el gris se perdía sobre la piedra.
- **Quieta, es un dibujo.** Con «reducir movimiento» o en pausa, la mesa se dibuja una vez con todo en su sitio. Una prueba comprueba que de noche la luz sale de la vela desde ese primer dibujo.
- **Sin WebGL** queda un fondo liso con la mesa hecha en CSS, y todo funciona igual.
- **Se adapta al equipo:** mide lo que tarda cada cuadro y, si no llega, baja la resolución y el detalle. Se detiene al salir de la vista.

**Al bajar, la misma mesa.** La madera avanza con la página, al mismo paso: Lenis avisa a la escena en el mismo cuadro en que mueve el texto. «Qué es El Scriptorio» es un pliego abierto sobre ella, y «Lo que encontrarás», hojas sueltas. Las letras siguen componiendo el grabado de Durero; al subir, se deshace. Las tarjetas son siempre cuatro e iguales: donde el cuaderno no está habilitado, la suya lo dice y no enlaza. Todo lo mueve la persona con el desplazamiento: si se detiene, se detiene.

**Leer y buscar, dentro del libro** (`componentes/Libro.tsx`, `hojear.ts`, `estilos/libro.css`). El Catecismo, los resultados de una búsqueda y el catecismo antiguo se leen en páginas de pergamino: dos enfrentadas en pantallas anchas, una en el teléfono.

- **Se pasa página** con los botones del pie, tocando el margen, con las flechas del teclado o deslizando el dedo. La hoja se comba y cae con la misma física que la de la portada, en unos 700 ms. Después de la última página viene el capítulo siguiente.
- **Como un libro de horas, pero para leer:** cada pasaje empieza con una letra capital en oro sobre azul y, donde el margen es ancho, lo recorre una hiedra. La piel apenas tiñe el papel: una prueba comprueba el contraste también en su mancha más oscura.
- **El texto es uno solo.** Las páginas son columnas de CSS del mismo documento: se puede seleccionar, buscar con el navegador, copiar e imprimir. Lo que gira es una copia que se retira al terminar.
- **Al enfocar o buscar algo** que está en otra página, el libro se abre por ella.
- **Con poco alto** (un teléfono apaisado) o al imprimir, el texto corre seguido, sin páginas.
- **La interfaz neutra se conserva** fuera del papel. Lo que cambia es el fondo; las letras, los colores de las partes y los controles son los de siempre, y el contraste sobre el papel también se comprueba.

**La Biblioteca, en muebles.** Cada colección es un mueble de madera con sus documentos como pliegos, con el tipo, el título, quién lo firma y el año. Los catecismos son dos tomos encuadernados. Todo es CSS (`estilos/documentos.css`). En público dice qué se lee entero allí y qué lleva al texto oficial.

**El mismo recorrido en los dos catecismos** (`componentes/ExploradorCatecismo.tsx`): por tema o por capítulo. En público es el de Astete, con sus propios temas; donde ese libro no trata un asunto como el actual, no se le pone el nombre de hoy.

**Pie.** Solo en la portada: marca, enlaces, avisos y autoría.

**Contacto.** Los datos están en `src/web/contacto.ts`. El formulario no necesita servidor: redacta el mensaje (`src/web/pqrs.ts`) y lo abre en WhatsApp o en el correo de quien escribe. Así no se guardan datos personales, pero tampoco hay número de radicado ni registro de lo recibido.

**Pausa.** Lo que se mueve más de cinco segundos debe poder detenerse (WCAG 2.2.2). Hay un botón en la portada; la elección detiene todas las animaciones de la aplicación y se recuerda en el navegador.

**Tema oscuro.** Las superficies que se elevan son más claras (`--elevado`), los bordes de los controles llegan a 3:1 y las imágenes bajan un poco de brillo (`--brillo-lamina`).

**Imagen antigua.** «Qué es El Scriptorio» lleva un grabado de Alberto Durero, *San Jerónimo en su gabinete* (1514), recortado y en blanco y negro. En escritorio va a un lado del texto; en el teléfono, centrado y al 95 % del ancho. Es de dominio público según la ficha del Metropolitan Museum of Art, n.º 19.73.68, enlazada al pie. Está en `src/web/imagenes/`, en AVIF: 60 KB, o 183 KB en pantallas de alta densidad, y solo se descarga al acercarse.

**Pantalla de carga.** El icono de la aplicación, animado, con el eslogan. Está en `index.html` y la retira `telon.ts`. En la portada, a petición del responsable, espera a que el scriptorio esté completo, con todas las páginas del libro y el muro de los dos temas, y entonces se funde de una vez. El coste es que la barra tarda unos segundos en verse la primera vez. Si la escena falla o no hay WebGL se levanta enseguida, y a los 15 segundos en todo caso. Al volver a la portada desde otra página ya no aparece. Los estilos están en `estilos/cargando.css`.

**Seis temas con dibujo animado.** Credo, Sacramentos, Mandamientos, Virtudes, Doctrina social y Oración. Cada uno abre su pasaje del Catecismo. Son SVG propios movidos con CSS: no pesan casi nada, se ven nítidos a cualquier tamaño, cambian con el tema y no dependen de derechos de imagen.

| Tema | Numerales | Dibujo |
|---|---|---|
| Credo | 185–197 | Un libro con cruz que pasa la página |
| Sacramentos | 1113–1132 | Un cáliz con la hostia que se eleva |
| Mandamientos | 2052–2071 | Dos tablas que se escriben |
| Virtudes | 1803–1822 | Un corazón que late |
| Doctrina social | 2419–2425 | Una balanza que se equilibra |
| Oración | 2558–2565 | Una vela encendida |

Los dibujos orientan. No se presentan como iconografía oficial.

**Reglas de movimiento:**

- Entre 150 y 250 ms para respuestas a una acción, y hasta 500 ms para cambios de pantalla.
- Se anima posición, escala y opacidad, no propiedades que recalculen la página.
- Los dibujos se mueven por turnos, uno o dos a la vez. Solo la llama de la vela es continua.
- La escena de la portada respira despacio: la llama, el polvo, la luz y una inclinación leve al mover el ratón. El botón de pausa la detiene.
- Pasar una página dura unos 700 ms y entrar en el libro, menos de dos segundos. Son las dos excepciones al límite de 500 ms: las pidió el responsable y solo ocurren cuando la persona lo hace.
- El estante de la Biblioteca entra una vez y luego solo se mueve al señalar un libro o al desplazar la página, que lo deja ver desde más arriba. Repite la lista que tiene debajo, que es la que leen el teclado y los lectores de pantalla.
- Lo que se liga al desplazamiento vuelve atrás al subir y nunca retiene la página.
- Durante la lectura no se mueve nada, salvo la hoja que la persona pasa.
- Con «reducir movimiento» activo, o con las animaciones en pausa, todo queda quieto y completo. Lo que pide el equipo se guarda al cambiar y no se consulta en cada dibujo: en Chrome, leerlo antes de tiempo anulaba el aviso y a veces el desplazamiento suave seguía encendido. El tema claro y oscuro hace lo mismo.

**Desplazamiento suave (26 de diciembre de 2026, a petición del responsable):** [Lenis](https://github.com/darkroomengineering/lenis), en `src/web/desplazamiento.ts`.

- Solo suaviza la rueda del ratón. El dedo, el teclado y la barra usan el desplazamiento del navegador.
- Pide cuadros mientras la página se mueve y después descansa.
- No existe con «reducir movimiento» ni con las animaciones en pausa.
- El chat, los diálogos y lo que tiene su propio desplazamiento lo conservan. Al cambiar de página se frena el impulso.
- La mesa, el grabado y el estante leen la posición real de la página. La mesa además se mueve en el mismo cuadro que ella: si fuera uno detrás, las hojas parecerían resbalar.
- Es una dependencia nueva: licencia MIT, sin otras detrás. CSS no puede suavizar la rueda, y hacerlo a mano obligaría a mantener esos mismos casos.

**Límites:** 30 fps o más en este equipo (Intel UHD 620) y hasta 170 KB de JavaScript inicial, comprimido.

## Medición

El 25 de diciembre de 2026, en este equipo y con Chromium sin ventana: portada a 60 fps y 121 KB de JavaScript inicial. Es anterior a la escena actual.

Con la escena, el estante y Lenis (26 de diciembre de 2026): 160 KB de JavaScript inicial y 134 KB más de Three.js, comprimidos, que se cargan aparte. Es anterior a la mesa.

**Con el scriptorio medieval (27 de diciembre de 2026):**

| Qué | Resultado | Límite |
|---|---|---|
| JavaScript inicial, comprimido | 168,7 KB | 170 KB: queda muy justo |
| Three.js y la escena, aparte | 147 KB y 21 KB | — |
| La hoja que se pasa y su física, aparte | 2,7 KB | — |
| Hasta que aparece la escena | Unos 4 s en desarrollo; mientras, la pantalla de carga | — |

Cuadros por segundo a 1440 × 900 en la Intel UHD 620, con la ventana sin mostrar:

| Momento | Equipo casi libre | Equipo muy ocupado |
|---|---|---|
| Primera hoja, mientras se ajusta la resolución | 23–25 | 18–19 |
| Las siguientes | 41–44 | 17–30 |
| Al bajar | 27–40 | 16–36 |

**Con el fondo de biblioteca y las tres distancias (28 de diciembre de 2026),** compilado, a 1440 × 900, de noche y con el equipo ocupado (carga entre 6 y 7):

| Qué | Resultado |
|---|---|
| JavaScript inicial, comprimido | 168,5 KB de 170 |
| Hasta que aparece la escena | Unos 6 s |
| Pasar una hoja de cerca | 36–40 cuadros por segundo |
| Acercarse a la mesa y al libro | 35 y 43 |
| Al bajar, la primera vez, mientras se ajusta la resolución | 13–18 |
| Al bajar, la segunda | 18–29 |

Falta repetirlo con el equipo libre para compararlo con la tabla anterior.

**La meta de 30 no se cumple siempre:** falla en el primer segundo, en algunos tramos al bajar y cuando otros programas ocupan el equipo. Si no llega, la escena baja su resolución; si aun así va muy lenta, queda como un dibujo quieto. **No se ha medido en un teléfono real.**

## Alternativas

- **Una fotografía o un modelo 3D ya hecho de un scriptorio:** más detalle, pero pesa varios megas, exige comprobar derechos y no cambia con el tema ni con el contenido del libro.
- **Recorrer una habitación en 3D:** más espectacular, pero aleja la barra y convierte la portada en un juego. La mesa deja la pregunta en el centro.
- **Dibujar en 3D también las páginas de lectura:** el texto dejaría de ser texto: ni selección, ni lector de pantalla, ni búsqueda del navegador.
- **Una biblioteca para pasar páginas:** las conocidas parten el contenido en páginas fijas y no se llevan bien con un texto que cambia de tamaño. Las columnas de CSS ya lo resuelven.
- **Fotografías u obras de arte por tema:** más ricas, pero cada una exige comprobar derechos y dar crédito, no se animan y pesan más. Llegarán con el módulo de arte sacro.
- **Mapa de los 2.865 numerales como puntos:** se construyó y se descartó por petición del responsable.
- **Biblioteca de iconos:** ninguna reúne estos seis motivos con el mismo trazo.
- **Lottie o una biblioteca de animación:** añade peso para algo que CSS resuelve.

## Consecuencias

- El rosetón en Three.js y la dependencia `three` se borraron el 25 de diciembre de 2026, con el visto bueno del responsable. `three` volvió el mismo día, a petición suya, para el fondo de la portada, que es código nuevo.
- El libro con letras que volaban a una red de numerales se retiró el 27 de diciembre de 2026, cuando lo sustituyó la mesa.
- La constelación de relaciones queda como propuesta para la Fase 4. Se decidirá entonces si necesita 3D.
- Un tema nuevo necesita un dibujo con el mismo trazo, en `componentes/Dibujos.tsx`.
