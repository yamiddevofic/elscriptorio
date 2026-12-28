# El Scriptorio: propuesta técnica

**Versión:** 0.2.0
**Fecha:** 25 de diciembre de 2026
**Estado:** Aprobada como base para implementación incremental el 25 de diciembre de 2026. La construcción está en curso: el avance y su evidencia están en `ROADMAP.md` §8.

Este documento cierra lo que `ARCHITECTURE.md` §22 dejó abierto: tecnologías, modelo de datos, estrategia de IA y plan de trabajo. No repite la visión (`PROJECT.md`) ni los principios (`ARCHITECTURE.md`). El detalle y las alternativas de cada decisión están en [`decisions/`](decisions/).

---

## 1. Resumen

El Scriptorio será **una sola aplicación TypeScript**: un proceso Node sirve la interfaz React, la API GraphQL y el asistente, con toda la información en un archivo SQLite.

| Pieza | Propuesta | Decisión |
|---|---|---|
| Interfaz | React + Vite, CSS propio con variables de diseño | [ADR-001](decisions/ADR-001-stack-tecnologico.md) |
| Servidor | Node 24 + Hono, un solo proceso | [ADR-001](decisions/ADR-001-stack-tecnologico.md) |
| API | GraphQL con Yoga y Pothos; cliente urql | [ADR-002](decisions/ADR-002-api-graphql.md) |
| Datos y búsqueda | SQLite: tablas, texto completo (FTS5) y vectores | [ADR-003](decisions/ADR-003-persistencia-y-busqueda.md) |
| Asistente | Modelo local con Ollama o proveedor de nube, a elección | [ADR-004](decisions/ADR-004-ia-y-rag.md) |
| Visual | Interfaz moderna, clara y oscura; dibujos SVG animados con CSS y transiciones nativas | [ADR-005](decisions/ADR-005-experiencia-visual-y-3d.md) |
| Derechos | Cada fuente declara qué se puede mostrar, y el servidor lo aplica | [ADR-006](decisions/ADR-006-derechos-de-las-fuentes.md) |
| Calendario | Cálculo propio con el calendario oficial de Colombia | [ADR-007](decisions/ADR-007-calendario-liturgico.md) |

### Decisiones que necesito de ti

1. **Stack.** Aprobado como base para implementación incremental el 25 de diciembre de 2026.
2. **Texto del Catecismo.** Tiene derechos de la Libreria Editrice Vaticana (LEV). Propongo usarlo completo solo en tu equipo y pedir permiso escrito antes de publicar la aplicación (§6).
3. **Asistente.** Usa IA local por defecto. Si eliges Claude, ¿con qué tope mensual? De momento hay uno provisional de US$ 5. (§5)
4. **Revisión doctrinal.** ¿Quién aprobará los contenidos? Sin esa persona, los módulos pueden construirse, pero no publicarse.

Las tres últimas no detienen la construcción, pero sí la publicación.

---

## 2. Qué se comprobó

Las pruebas se hicieron en este equipo (i5-8350U, 15 GiB de RAM, sin GPU dedicada), en una carpeta temporal fuera del proyecto.

| Comprobación | Resultado | Consecuencia |
|---|---|---|
| Extraer los numerales de los PDF del Catecismo | La edición del Opus Dei (`catecismo2023…pdf`) da los 2.865. En la otra edición completa el método falla por las notas al margen. | Se usa la edición del Opus Dei. `npm run ingerir` falla si falta algún numeral. |
| Búsqueda de texto en SQLite | Menos de 1 ms por consulta. Con raíces de palabras, 43 de 50 preguntas encuentran su pasaje entre los ocho primeros. | Alcanza la meta del 85 % por poco. Falla cuando la pregunta usa otras palabras («bebés» por «niños»). |
| Búsqueda por significado con `embeddinggemma` | La misma pregunta devuelve 1250 y 1252, sobre el bautismo de niños. Tarda unos 330 ms. | Ayudaría con los fallos anteriores. La muestra fue de 40 numerales: falta evaluar el corpus completo. |
| Indexar el Catecismo por significado | 0,93 s por numeral, unos 45 min en total (extrapolado) | Es un proceso único, por lotes y reanudable. |
| Prueba mínima SQLite → GraphQL → navegador | Arranca en 2 s, usa 90 MB, responde en 5 ms y transmite texto progresivamente | El stack cabe en el equipo. |
| Next.js con una página vacía | 97 MB | La memoria **no** es motivo para descartarlo. Las razones están en ADR-001. |
| Peso de Three.js con la escena, comprimido | 141 KB | Casi tanto como el código inicial (145 KB). Se carga aparte y solo en la portada. |
| Calendario de Colombia en `romcal` | No existe | Se construye con la fuente oficial de la CEC. |

**Sin comprobar todavía:** fluidez en un teléfono real y calidad de las respuestas del asistente, porque falta evaluarlas con preguntas reales.

### Otros hallazgos

- La carpeta `app/` ya es un repositorio Git, todavía sin ninguna confirmación (*commit*).
- El proyecto vecino `rosario/` ya resuelve Three.js, modo sin conexión y tipografías. También usa la Biblia de **Torres Amat (1884)** en una transcripción CC0. Se aprovechan el conocimiento y esa fuente; el código no se mezcla.
- `7- sacrementos.pdf` y `Tema 14 Posturas en la Santa Misa.pdf` son imágenes sin texto. `5- ley-de-Dios-mandamientos.pdf`, `9- comunion.pdf` y `9- bautismo.pdf` casi no tienen texto. Necesitarán OCR o transcripción.
- `santos/` contiene cartas de permiso y otros archivos ajenos a la biblioteca. La ingesta usará una lista explícita de archivos, nunca carpetas enteras.

---

## 3. Arquitectura

```mermaid
flowchart LR
    subgraph NAV["Navegador (PWA)"]
        UI["Interfaz React"]
        SW["Service Worker<br/>+ paquetes descargados"]
    end
    subgraph PROC["Un proceso Node"]
        PUB["/graphql<br/>solo lectura y asistente"]
        ADM["/admin/graphql<br/>con sesión"]
        PAQ["/paquetes<br/>contenido sin conexión"]
        DOM["Dominio"]
        BUS["Búsqueda híbrida"]
        ASI["Asistente + verificación de citas"]
    end
    DB[("SQLite")]
    OLL["Ollama<br/>embeddings locales"]
    API["Proveedor de IA"]

    UI --> PUB
    UI --> ADM
    SW --> PAQ
    PUB --> DOM
    PUB --> ASI
    ADM --> DOM
    PAQ --> DOM
    ASI --> BUS
    DOM --> DB
    BUS --> DB
    BUS --> OLL
    ASI --> API
```

La API pública y la administrativa son **dos esquemas distintos**. Una operación de publicación no aparece en la API pública, así que un error de permisos en ella no puede exponerla.

### Estructura del proyecto

```text
app/
├── src/
│   ├── web/            páginas, componentes, estilos
│   ├── servidor/       HTTP, GraphQL público y administrativo
│   ├── dominio/        catecismo, santos, liturgia, arte, cuestionarios
│   ├── conocimiento/   ingesta, búsqueda, embeddings
│   ├── ia/             puerto, adaptadores, asistente, verificación
│   └── persistencia/   migraciones y consultas
├── contenido/          fichas publicadas, versionadas en Git
├── datos/              base y originales, fuera de Git
├── pruebas/            unidad, integración, navegador y evaluación
└── docs/
```

Es un solo paquete. Las carpetas se crean cuando se necesitan. `dominio/` no importa nada de las demás, y una regla de lint lo comprueba.

### Administración

- Una cuenta creada desde la terminal, sin registro web ni contraseña por defecto.
- Contraseña con hash resistente (scrypt o Argon2, incluidos en Node), cookie `HttpOnly` y `SameSite=Strict`, y límite de intentos.
- El servidor escucha solo en `127.0.0.1` hasta que se decida desplegarlo.

### Sin conexión

- El Service Worker guarda la interfaz. Cada paquete (por ejemplo, «Catecismo, segunda parte») es un JSON con versión que el usuario decide descargar.
- Al volver la conexión se comparan versiones y se renuevan los paquetes. No hay datos personales que sincronizar.
- Sin conexión con el servidor, la búsqueda es **textual y sobre lo descargado**. La búsqueda por significado necesita el servidor. Esto precisa `ARCHITECTURE.md` §11.3, que habla de búsqueda sin conexión sin distinguirlas.
- La PWA exige `localhost` o HTTPS. Para instalarla en un teléfono habrá que servirla por HTTPS.

---

## 4. Modelo de datos inicial

Todo lo explorable es una **entidad**, y las conexiones son **relaciones con fuente**. Ese grafo sostendrá los contenidos relacionados y las herramientas del asistente. Hoy existen las fuentes, los numerales, el consumo de IA y las secciones; el resto es diseño para las fases siguientes.

```mermaid
erDiagram
    FUENTE ||--o{ DOCUMENTO : origina
    DOCUMENTO ||--o{ UNIDAD : contiene
    UNIDAD ||--o{ UNIDAD : agrupa
    UNIDAD ||--o{ FRAGMENTO : "se divide en"
    FRAGMENTO ||--o| VECTOR : tiene
    ENTIDAD ||--o{ RELACION : origen
    ENTIDAD ||--o{ RELACION : destino
    ENTIDAD ||--o{ CITA : "se apoya en"
    RELACION ||--o{ CITA : "se apoya en"
    PREGUNTA ||--o{ CITA : "se apoya en"
    CITA }o--|| UNIDAD : señala
    ENTIDAD ||--o{ REVISION : historial
    ENTIDAD ||--o| SANTO : detalle
    ENTIDAD ||--o| CELEBRACION : detalle
    ENTIDAD ||--o| OBRA : detalle
    CUESTIONARIO ||--o{ PREGUNTA : incluye
```

| Tabla | Campos principales |
|---|---|
| `fuente` | institución, **autoridad**, ámbito (universal o Colombia), **derechos**, URL |
| `documento` | título, edición, fecha, idioma, archivo original, huella SHA-256, estado de validación |
| `unidad` | documento, unidad superior, tipo (parte, capítulo, numeral, versículo), número, texto, orden |
| `fragmento` | unidad, texto, posición. Se regenera. |
| `vector` | fragmento, modelo, dimensión, valores. Se regenera. |
| `entidad` | tipo, slug, título, resumen, cuerpo, estado editorial, generado por IA (sí/no) |
| `relacion` | origen, destino, tipo, nota |
| `cita` | unidad señalada, a qué respalda, texto citado |
| `revision` | entidad, contenido anterior, autor, motivo, fecha, aprobación |
| `consumo_ia` | fecha, modelo, tokens, costo, duración. **Sin el texto de la pregunta.** |

- `autoridad`: Escritura, magisterio, norma canónica, norma litúrgica, orientación local, teología, devoción, material catequético. La asigna una persona al registrar la fuente. La IA nunca la deduce.
- `estado`: borrador, en revisión, aprobado, publicado, archivado. Pasar a «publicado» exige una revisión aprobada por una persona, y lo garantiza una restricción de la base, no solo la interfaz.
- La base es la referencia durante la edición. Al publicar, la ficha se exporta a `contenido/`, donde Git conserva el historial. La biblioteca se puede reconstruir desde esa carpeta y los originales.

---

## 5. Asistente

1. Si la pregunta cita un numeral o un pasaje, se busca directamente.
2. Si no, el modelo elige qué palabras buscar en el Catecismo, con un máximo de seis vueltas. Con los modelos locales y los demás proveedores, busca la aplicación y entrega los pasajes.
3. Si no hay evidencia suficiente, el asistente lo dice y **no redacta una respuesta doctrinal**.
4. Si la hay, el modelo responde solo con esos pasajes.
5. El servidor comprueba que cada cita apunte a un pasaje recuperado en ese turno. Las que no, se descartan.
6. La interfaz muestra la respuesta, los pasajes y el tipo de autoridad de cada uno.

Si el proveedor falla o se alcanza el tope de gasto, el asistente pasa a **modo solo fuentes**: muestra los pasajes encontrados sin redacción de IA.

Que una cita exista no prueba que respalde lo que se afirma. Por eso, antes de abrir el asistente habrá una evaluación de unas 60 preguntas con respuestas esperadas, incluidas preguntas trampa y sin respuesta en la biblioteca.

**Las respuestas no son contenido publicado.** La regla de revisión humana no puede aplicarse a una conversación en vivo. Propongo que las respuestas sean efímeras, vayan identificadas como generadas por IA y nunca entren en la biblioteca sin pasar por el flujo editorial.

### Costo estimado

Supone 6.000 tokens de entrada y 1.200 de salida por pregunta. Es una estimación que se corregirá con uso real.

| Modelo | Por pregunta | 600 preguntas al mes |
|---|---|---|
| Claude Opus 5.6 | US$ 0,048 | US$ 28,80 |
| Claude Sonnet 5.6 | US$ 0,024 | US$ 14,40 |
| Claude Haiku 5.5 | US$ 0,0012 | US$ 0,72 |

Solo aplica al elegir Claude. Con un modelo local no hay costo. Distinguir una pregunta de una búsqueda no usa IA. El tope mensual será configurable y detendrá el gasto al alcanzarse.

### Privacidad

La Ley 1581 de 2012 incluye las convicciones religiosas entre los datos sensibles, y una pregunta sobre la fe puede revelarlas. Por eso:

- La barra avisa, antes de enviar, si la pregunta se queda en el equipo o a qué proveedor va.
- El servidor no guarda preguntas ni respuestas. La conversación vive en la pestaña.
- Opus 5.6 exige que el proveedor retenga los datos 30 días. El aviso lo dice.
- Antes de abrir la aplicación al público, el aviso y la autorización necesitan revisión jurídica.

---

## 6. Fuentes y derechos

| Fuente | Situación | Uso propuesto |
|---|---|---|
| Catecismo (edición del Opus Dei) | © Libreria Editrice Vaticana. La LEV exige autorización expresa para reproducir los textos que gestiona. | Completo solo en local. En público, referencia y enlace a vatican.va hasta tener permiso. |
| Biblia Torres Amat (1884) | Transcripción CC0 según `rosario/REFERENCIAS.md` | Completa, con aviso de que es una traducción histórica. |
| Calendario propio de Colombia | [Publicado por la CEC](https://www.cec.org.co/sistema-informativo/mar-adentro-blog/nueva-edicion-del-calendario-liturgico-propio-de-colombia) | Fechas y grados, con cita. Textos litúrgicos, no. |
| PDF de catequesis locales | Autor según metadatos: Vladimir Merchán. Sin licencia conocida. | No se usan hasta tener su permiso. Después, como «material catequético». |
| Arte sacro | Depende de cada obra y fotografía | Solo dominio público o licencia abierta comprobada, con crédito. |

La [oficina de derechos de la LEV](https://www.libreriaeditricevaticana.va/en/content/16-foreign-rights) atiende en `diritti.lev@spc.va`. Conviene escribir pronto: la respuesta no depende de nosotros. Esta tabla no es asesoría legal.

---

## 7. Experiencia visual

Una herramienta de estudio **moderna y sobria**, donde lo primero que aparece es la barra para preguntar o buscar. El detalle está en [ADR-005](decisions/ADR-005-experiencia-visual-y-3d.md).

- **Color:** blanco, negro y grises, en tema claro y oscuro. El color solo distingue las partes del Catecismo y las secciones.
- **Tipografía:** Schibsted Grotesk en la interfaz y en las respuestas de la IA; Literata solo en el texto del Catecismo. Se sirven desde la propia aplicación.
- **Portada:** la pregunta «¿Qué quieres comprender hoy?», el eslogan y la barra, sobre la mesa de un scriptorio en Three.js con el Catecismo abierto. Debajo, sobre la misma mesa, qué es El Scriptorio y qué contiene. Las preguntas frecuentes y el contacto tienen su propia página. Los seis temas con dibujo animado están en Catecismo.

| Momento | Movimiento |
|---|---|
| Portada | Una mesa con el Catecismo abierto, que se puede hojear. Un botón lo detiene |
| Buscar o abrir un capítulo desde la portada | La cámara entra en el libro y aparece la página buscada |
| Bajar por la portada | La mesa continúa bajo las hojas y unas letras componen el grabado; al subir, se deshace |
| Pasar página al leer o buscar | La hoja gira |
| Temas del Catecismo | Cada dibujo se mueve cuando le toca: el libro pasa la página, la balanza se equilibra |
| Enviar una pregunta | La barra viaja desde la portada hasta el pie del estudio |
| Respuesta del asistente | El texto aparece a medida que llega, con sus citas |
| Abrir una cita | El numeral se despliega junto al texto, sin perder la lectura |
| Lectura larga | Sin movimiento, salvo la hoja que se pasa |

**Límites obligatorios:** contraste suficiente en ambos temas, todo manejable con teclado y todo quieto con «reducir movimiento» o con el botón de pausa.

---

## 8. Plan de implementación

Usa la numeración de `ROADMAP.md`, donde esta etapa es la Fase 0 (la «Fase 1» de `AGENTS.md`). Cada fase termina en algo que puedes abrir y probar.

| Fase | Se construye | Se da por terminada cuando |
|---|---|---|
| **1. Fundamentos** | Git, proyecto, base, GraphQL, sistema visual y navegación | Arranca con un comando; la portada va a 30 fps o más en este equipo; se navega solo con teclado |
| **2. Conocimiento** | Ingesta del Catecismo, explorador por partes y numerales, búsqueda híbrida, fuentes y derechos | Están los 2.865 numerales; 50 consultas de prueba encuentran el numeral esperado entre los 8 primeros en al menos el 85 % |
| **3. Asistente** | Adaptador, herramientas, verificación de citas, topes y modo solo fuentes | Ninguna cita inexistente en la evaluación; reconoce las preguntas sin respaldo |
| **4. Módulos** | Calendario, santos, arte y simbología, cuestionarios y relaciones | El calendario coincide con el de la CEC; cada ficha publicada tiene fuentes |
| **5. Administración** | Acceso, edición, revisión, publicación e historial | Es imposible publicar sin aprobación, también llamando directamente a la API |
| **6. PWA** | Instalación, paquetes y estados de conexión | Un paquete descargado se lee con el servidor apagado |
| **7. Entrega** | Seguridad, accesibilidad, rendimiento y documentación | Se cumplen los 12 criterios de `PROJECT.md` §17 |

**Un ajuste al orden:** las reglas editoriales (estados, revisiones, aprobación) se crean en la Fase 2, aunque su pantalla llegue en la 5. Mientras tanto, la aprobación se hace por terminal. Así ningún contenido de las fases 3 y 4 se salta la revisión.

**Contenido inicial:** pocas fichas bien documentadas. Propongo 12 santos, 12 símbolos, 8 obras y 4 cuestionarios. San Luis Beltrán es buen piloto: ya tienes material suyo y figura en el calendario propio de Colombia el 9 de octubre.

### Pruebas

- **Reglas:** calendario, estados editoriales, derechos y verificación de citas.
- **Integración:** ingesta, búsqueda y GraphQL sobre una base temporal.
- **Navegador:** recorridos principales, teclado, movimiento reducido y modo sin conexión.
- **IA:** un proveedor simulado en las pruebas automáticas. La evaluación real se ejecuta aparte, porque cuesta dinero.

---

## 9. Riesgos

| Riesgo | Efecto | Respuesta |
|---|---|---|
| La LEV niega el permiso o tarda | No se puede publicar el texto del Catecismo | La aplicación funciona también con referencias y enlaces; el permiso se cambia en la fuente, no en el código |
| Nadie disponible para revisar doctrina | Biblioteca vacía | Decidirlo antes de la Fase 4; empezar con poco contenido |
| Una cita real que no respalda lo afirmado | Error doctrinal con apariencia de rigor | Evaluación con revisión humana; el pasaje siempre visible junto a la respuesta |
| Las animaciones van lentas en teléfonos modestos | Mala primera impresión | Solo CSS y pocos dibujos a la vez; falta medirlo en un teléfono real |
| Quedan 22 GB de disco (90 % ocupado) | Fallos al instalar o indexar | Menos de 2 GB en derivados; sin contenedores |
| `node:sqlite` es *release candidate* en Node 24 | Posibles cambios | Acceso encapsulado; `better-sqlite3` funciona en este equipo como reemplazo |
| Fuentes del calendario que no coinciden | Fechas o grados erróneos | Prevalece la CEC; las diferencias se registran |

---

## 10. Fuera de esta propuesta

Cuentas de usuario, progreso guardado, varios agentes, IA generativa local, aplicaciones nativas y despliegue remoto. Los puntos e insignias duran lo que dure la sesión, como pide el alcance.
