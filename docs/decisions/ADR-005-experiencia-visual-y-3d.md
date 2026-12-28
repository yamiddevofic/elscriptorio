# ADR-005: Experiencia visual y movimiento

**Estado:** Revisado a petición del responsable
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

## Decisión

**Interfaz neutra.** Blanco, negro y grises. El color se reserva para distinguir las partes del Catecismo. Los valores están en `estilos/variables.css` y una prueba comprueba su contraste en los dos temas.

**Dos letras.** Schibsted Grotesk en la interfaz y en las respuestas de la IA; Literata solo en el texto del Catecismo. Así se distingue a simple vista lo que dice la fuente de lo que redacta la máquina.

**Tema claro y oscuro.** Sigue al sistema. Se cambia en Configuración, Apariencia, y la elección se guarda en el navegador. `public/tema.js` la aplica antes de pintar, para que no haya un destello.

**Cada cosa en su lugar.** Ninguna página hace el trabajo de otra:

| Página | Para qué |
|---|---|
| Portada | Preguntar o buscar; debajo, qué es El Scriptorio y qué contiene |
| Catecismo | El índice del libro y los seis temas para empezar |
| Biblioteca | Investigar: las investigaciones propias, los documentos de la Santa Sede y las seis colecciones |
| Preguntas frecuentes | Dudas sobre las fuentes, Antonio y los datos |
| Contacto | Correo, WhatsApp y formulario de PQRS |
| Configuración | Conexión con IA, Búsqueda y Apariencia, cada una en su apartado |

**Icono de la aplicación.** Un escritorio con un libro abierto y una pluma, en trazo negro sobre blanco.

**Fondo de la portada.** Un libro abierto con el comienzo del Evangelio de san Juan en latín. Sus letras vuelan a una red de números: son los numerales donde empieza cada capítulo del Catecismo, con el color de su parte. Así se ve lo que hace la aplicación, llevar de la fuente a la relación entre textos. Está en `src/web/escena/`.

- Detrás del título, el eslogan y la barra no se dibuja nada (`DESPEJE`, en `comunes.ts`).
- La red es igual a izquierda y derecha, y el libro queda en el eje.
- Three.js se carga aparte, después de la portada. Sin WebGL la portada funciona igual, sin fondo.
- Se detiene al salir de la vista. Sin tarjeta gráfica baja a 20 cuadros por segundo y menos detalle.

**Al bajar.** La cámara entra en el libro y pasan sus páginas. Las letras caen y componen, en orden, el grabado de Durero; al subir, se deshace. Las tarjetas de «Lo que encontrarás» se posan como hojas. Son siempre cuatro e iguales: donde el cuaderno no está habilitado, la suya lo dice y no enlaza. Todo lo mueve la persona con el desplazamiento: si se detiene, se detiene. Las tarjetas usan animaciones de CSS ligadas al desplazamiento; donde no existen, aparecen quietas. Cuánto avanza cada escena se calcula en `escena/avance.ts`.

**Pie.** Solo en la portada: marca, enlaces, avisos y autoría.

**Contacto.** Los datos están en `src/web/contacto.ts`. El formulario no necesita servidor: redacta el mensaje (`src/web/pqrs.ts`) y lo abre en WhatsApp o en el correo de quien escribe. Así no se guardan datos personales, pero tampoco hay número de radicado ni registro de lo recibido.

**Pausa.** Lo que se mueve más de cinco segundos debe poder detenerse (WCAG 2.2.2). Hay un botón en la portada; la elección detiene todas las animaciones de la aplicación y se recuerda en el navegador.

**Tema oscuro.** Las superficies que se elevan son más claras (`--elevado`), los bordes de los controles llegan a 3:1 y las imágenes bajan un poco de brillo (`--brillo-lamina`).

**Imagen antigua.** «Qué es El Scriptorio» lleva un grabado de Alberto Durero, *San Jerónimo en su gabinete* (1514), recortado y en blanco y negro. En escritorio va a un lado del texto; en el teléfono, centrado y al 95 % del ancho. Es de dominio público según la ficha del Metropolitan Museum of Art, n.º 19.73.68, enlazada al pie. Está en `src/web/imagenes/`, en AVIF: 60 KB, o 183 KB en pantallas de alta densidad, y solo se descarga al acercarse.

**Pantalla de carga.** El icono de la aplicación, animado, con el eslogan. Los estilos están en `estilos/cargando.css`.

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
- La escena de la portada se mueve siempre, despacio, y se aviva un instante al escribir. El botón de pausa la detiene.
- El estante de la Biblioteca entra una vez y luego solo se mueve al señalar un libro o al desplazar la página, que lo deja ver desde más arriba. Repite la lista que tiene debajo, que es la que leen el teclado y los lectores de pantalla.
- Lo que se liga al desplazamiento vuelve atrás al subir y nunca retiene la página.
- Durante la lectura no se mueve nada.
- Con «reducir movimiento» activo, o con las animaciones en pausa, todo queda quieto y completo.

**Desplazamiento suave (26 de diciembre de 2026, a petición del responsable):** [Lenis](https://github.com/darkroomengineering/lenis), en `src/web/desplazamiento.ts`.

- Solo suaviza la rueda del ratón. El dedo, el teclado y la barra usan el desplazamiento del navegador.
- Pide cuadros mientras la página se mueve y después descansa.
- No existe con «reducir movimiento» ni con las animaciones en pausa.
- El chat, los diálogos y lo que tiene su propio desplazamiento lo conservan. Al cambiar de página se frena el impulso.
- El grabado y el estante leen la posición real de la página, así que van a su ritmo.
- Es una dependencia nueva: licencia MIT, sin otras detrás. CSS no puede suavizar la rueda, y hacerlo a mano obligaría a mantener esos mismos casos.

**Límites:** 30 fps o más en este equipo (Intel UHD 620) y hasta 170 KB de JavaScript inicial, comprimido.

## Medición

El 25 de diciembre de 2026, en este equipo y con Chromium sin ventana: portada a 60 fps y 121 KB de JavaScript inicial. Es anterior a la escena actual.

Con la escena, el estante y Lenis (26 de diciembre de 2026): 160 KB de JavaScript inicial y 134 KB más de Three.js, comprimidos, que se cargan aparte. **Los cuadros por segundo no se han medido** ni en este equipo ni en un teléfono real.

## Alternativas

- **Fotografías u obras de arte por tema:** más ricas, pero cada una exige comprobar derechos y dar crédito, no se animan y pesan más. Llegarán con el módulo de arte sacro.
- **Mapa de los 2.865 numerales como puntos:** se construyó y se descartó por petición del responsable.
- **Biblioteca de iconos:** ninguna reúne estos seis motivos con el mismo trazo.
- **Lottie o una biblioteca de animación:** añade peso para algo que CSS resuelve.

## Consecuencias

- El rosetón en Three.js y la dependencia `three` se borraron el 25 de diciembre de 2026, con el visto bueno del responsable. `three` volvió el mismo día, a petición suya, para el fondo de la portada, que es código nuevo.
- La constelación de relaciones queda como propuesta para la Fase 4. Se decidirá entonces si necesita 3D.
- Un tema nuevo necesita un dibujo con el mismo trazo, en `componentes/Dibujos.tsx`.
