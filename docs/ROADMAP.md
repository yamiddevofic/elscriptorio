# ROADMAP.md

**Proyecto:** El Scriptorio  
**Descriptor:** Una biblioteca católica inteligente  
**Versión:** 0.3.0  
**Estado:** Base técnica aprobada el 2026-12-25; estudio y diccionario probados en local; respuestas reales de Antonio probadas de forma preliminar, con revisión doctrinal pendiente
**Idioma principal:** Español  
**Contexto inicial:** Iglesia católica en Colombia, rito romano.  
**Baseline local:** sin GPU, 15 GiB RAM (~6–7 GiB útiles), ~22 GB de disco libre (`ARCHITECTURE.md` §2.2).

---

## 1. Propósito

Este documento define la hoja de ruta para construir El Scriptorio, desde la validación de su arquitectura hasta la entrega de una primera versión funcional.

Su propósito es organizar el desarrollo en fases progresivas, establecer entregables verificables, identificar dependencias y definir criterios de finalización.

El roadmap debe evolucionar junto con el proyecto. No es una planificación rígida ni una autorización para implementar todas las funcionalidades de inmediato.

### Documentos relacionados

| Documento | Responsabilidad |
|---|---|
| `AGENTS.md` | Instrucciones y metodología de trabajo del agente de desarrollo. |
| `PROJECT.md` | Visión, objetivos, alcance y requisitos del producto. |
| `ARCHITECTURE.md` | Propuesta de arquitectura y organización técnica. |
| `ROADMAP.md` | Fases, entregables, dependencias y progreso. |
| `PROPUESTA-TECNICA.md` | Stack, modelo de datos, plan y decisiones pendientes de aprobación. |
| `decisions/` | Decisiones arquitectónicas (ADR). |

En caso de contradicción, se deben identificar los documentos afectados y solicitar la decisión correspondiente antes de asumir cambios de alcance.

---

## 2. Principios de ejecución

1. **Construcción progresiva:** desarrollar primero los fundamentos y después las funcionalidades.
2. **Validación antes de implementación:** las decisiones arquitectónicas deben justificarse y aprobarse.
3. **Simplicidad:** evitar complejidad técnica que no aporte valor al producto.
4. **Local First:** priorizar una ejecución inicial en el equipo local, sin depender obligatoriamente de infraestructura cloud.
5. **Fidelidad doctrinal:** toda información religiosa debe tener fuentes verificables y trazabilidad.
6. **Revisión humana:** el contenido doctrinal generado por IA no se publica automáticamente.
7. **Independencia de proveedores:** evitar acoplar el sistema a un único proveedor de modelos de IA.
8. **Experiencia educativa:** la tecnología debe facilitar el aprendizaje, no convertirse en el centro de la experiencia.
9. **Privacidad por diseño:** no implementar cuentas ni seguimiento individual en el MVP.
10. **Documentación continua:** mantener actualizados los documentos técnicos y las decisiones del proyecto.
11. **Viabilidad local:** toda decisión técnica debe respetar el baseline de recursos locales definido en `ARCHITECTURE.md` §2.2.

---

## 3. Estado general

Los estados permitidos son:

- `NOT_STARTED`: pendiente de comenzar.
- `IN_PROGRESS`: en desarrollo.
- `BLOCKED`: bloqueado por una dependencia o decisión.
- `IN_REVIEW`: pendiente de revisión.
- `COMPLETED`: finalizado y validado.
- `DEFERRED`: aplazado deliberadamente.

### Resumen de fases

| Fase | Nombre | Estado |
|---|---|---|
| 0 | Descubrimiento y validación arquitectónica | COMPLETED |
| 1 | Fundamentos del proyecto | IN_PROGRESS |
| 2 | Núcleo de conocimiento y fuentes | IN_PROGRESS |
| 3 | Infraestructura de inteligencia artificial | IN_PROGRESS |
| 4 | Módulos educativos del MVP | IN_PROGRESS |
| 5 | Administración y gestión editorial | NOT_STARTED |
| 6 | PWA y experiencia offline | IN_PROGRESS |
| 7 | Validación, seguridad y lanzamiento | NOT_STARTED |

La evidencia de cada estado está en el registro de avance (§8). Las fases 1 a 4 y 6 avanzan a la vez porque el responsable pidió empezar por el estudio del Catecismo con ayuda de la IA, de principio a fin, antes que por los demás módulos.

---

# 4. Fases de desarrollo

## Fase 0 — Descubrimiento y validación arquitectónica

**Objetivo:** transformar la propuesta conceptual en un plan técnico viable y aprobado.

Esta fase debe realizarse antes de implementar funcionalidades.

### Actividades

- [x] Inspeccionar el repositorio y su estado actual.
- [x] Revisar `AGENTS.md`, `PROJECT.md` y `ARCHITECTURE.md`.
- [x] Identificar requisitos funcionales y no funcionales.
- [x] Documentar el baseline de recursos locales y sus consecuencias arquitectónicas (`ARCHITECTURE.md` §2.2–2.3).
- [x] Evaluar las alternativas tecnológicas.
- [x] Definir frontend y backend.
- [x] Evaluar alternativas de base de datos embebida.
- [x] Definir estrategia de almacenamiento documental y presupuesto de disco (< 2 GB en derivados).
- [x] Evaluar búsqueda híbrida (FTS + embeddings locales en CPU) y recuperación documental.
- [x] Comparar proveedores cloud de IA; la generación local queda como adapter opcional, no como ruta por defecto.
- [x] Definir estrategia de ejecución Local First en un solo host, sin contenedores.
- [x] Evaluar seguridad, costos y limitaciones del hardware sobre el baseline documentado.
- [x] Identificar riesgos técnicos.
- [x] Proponer estructura inicial del repositorio.
- [x] Elaborar las decisiones arquitectónicas necesarias (ADRs).

### Entregables

- Informe de descubrimiento.
- Baseline de recursos locales documentado.
- Propuesta de stack tecnológico compatible con el baseline.
- Arquitectura técnica validada.
- Modelo de datos inicial.
- Estrategia de IA y RAG (generación cloud, embeddings locales en CPU, búsqueda híbrida).
- Estructura inicial del proyecto.
- ADRs (Architecture Decision Records).

### Criterios de salida

- Las decisiones tecnológicas están justificadas.
- La arquitectura conceptual ha sido revisada.
- Los riesgos principales están identificados.
- El alcance inicial es viable.
- El responsable del proyecto aprueba la propuesta técnica.

**Regla:** el agente debe detenerse al terminar esta fase y esperar aprobación explícita antes de iniciar la implementación.

---

## Fase 1 — Fundamentos del proyecto

**Objetivo:** construir una base técnica estable sobre la que puedan desarrollarse los módulos.

### Actividades

- [x] Inicializar el proyecto según el stack aprobado.
- [x] Configurar herramientas de desarrollo.
- [x] Establecer estructura de carpetas y módulos.
- [x] Configurar variables de entorno.
- [x] Implementar configuración centralizada.
- [x] Establecer manejo de errores.
- [x] Implementar logging básico.
- [x] Configurar validación de datos.
- [x] Configurar pruebas automatizadas con concurrencia limitada (equipo sin GPU y con poca RAM libre).
- [x] Establecer convenciones de código.
- [ ] Configurar Git y documentación técnica.
- [ ] Configurar persistencia local embebida (datos estructurados, búsqueda textual y vectores).
- [ ] Establecer presupuesto de disco: derivados regenerables y objetivo total < 2 GB.
- [x] Crear una interfaz inicial navegable.
- [x] Implementar una primera navegación entre secciones.

### Entregables

- Aplicación ejecutable localmente.
- Estructura modular inicial.
- Configuración de desarrollo.
- Sistema básico de errores y registros.
- Pruebas iniciales.
- Documentación para ejecutar el proyecto.

### Criterios de salida

- El proyecto puede ejecutarse siguiendo las instrucciones documentadas.
- La estructura permite agregar módulos sin acoplamiento innecesario.
- Las pruebas iniciales se ejecutan correctamente.
- No existen secretos ni credenciales expuestos en el repositorio.

---

## Fase 2 — Núcleo de conocimiento y fuentes

**Objetivo:** construir la base documental que permitirá a la aplicación consultar, organizar y relacionar el conocimiento católico.

Esta fase es fundamental: la IA necesita una biblioteca confiable sobre la cual trabajar.

### Actividades

- [ ] Diseñar el modelo de conocimiento.
- [ ] Definir entidades documentales.
- [ ] Definir categorías y dominios temáticos.
- [ ] Diseñar relaciones entre documentos, conceptos y referencias.
- [x] Establecer metadatos y procedencia de las fuentes.
- [ ] Definir un sistema de clasificación documental.
- [ ] Incorporar fuentes oficiales prioritarias.
- [x] Implementar ingestión documental.
- [x] Implementar extracción y normalización de contenido.
- [ ] Definir estrategia de fragmentación documental y regeneración de derivados.
- [x] Implementar búsqueda textual con índice de texto completo en la base embebida.
- [x] Implementar búsqueda semántica con un modelo local pequeño de embeddings en CPU.
- [ ] Implementar búsqueda híbrida (textual + semántica; construida) con filtros de metadatos; sin reranker cross-encoder en el MVP.
- [x] Implementar recuperación de fragmentos relevantes.
- [x] Implementar referencias y trazabilidad documental.

### Fuentes iniciales

- Catecismo de la Iglesia Católica.
- Sagrada Escritura.
- Documentos del Concilio Vaticano II.
- Documentos oficiales del Magisterio.
- Código de Derecho Canónico.
- Directorio para la Catequesis.
- Documentos litúrgicos oficiales.
- Documentación de la Conferencia Episcopal de Colombia.

**Nota sobre el repositorio:** ya existen PDFs del Catecismo y de materiales catequéticos en el proyecto. Antes de indexarlos se debe verificar edición, procedencia y condiciones de uso; no se deben incorporar como fuentes oficiales sin esa validación.

### Entregables

- Modelo de conocimiento.
- Repositorio documental inicial.
- Pipeline de ingestión.
- Sistema de búsqueda.
- Sistema de recuperación documental.
- Mecanismo de referencias y citas.

### Criterios de salida

- Los documentos pueden incorporarse y consultarse.
- Cada documento conserva su procedencia.
- Los fragmentos recuperados pueden vincularse con su fuente.
- Las referencias son verificables.
- El sistema distingue fuentes oficiales de materiales complementarios.
- No se generan referencias documentales inexistentes.

---

## Fase 3 — Infraestructura de inteligencia artificial

**Objetivo:** implementar el núcleo inteligente que conectará el conocimiento documental con la experiencia educativa.

### Actividades

- [x] Definir la interfaz común para proveedores de modelos.
- [x] Implementar integración con un primer proveedor cloud para generación.
- [x] Integrar en el flujo RAG la búsqueda híbrida con embeddings locales en CPU definida en la Fase 2.
- [x] Implementar un adapter de generación local con Ollama. Por decisión del responsable, es la opción por defecto.
- [x] Permitir elegir entre local y varios proveedores de nube, con prueba de conexión.
- [x] Implementar el agente principal.
- [ ] Definir su personalidad pedagógica.
- [ ] Integrar recuperación documental (RAG).
- [ ] Implementar generación de respuestas fundamentadas.
- [x] Implementar citas y referencias en las respuestas.
- [x] Definir herramientas disponibles para el agente.
- [x] Implementar manejo de errores y respuestas de contingencia.
- [x] Establecer límites de consumo y costos.
- [x] Implementar registro técnico de interacciones sin crear perfiles personales.
- [ ] Evaluar calidad y fidelidad de las respuestas.

### Comportamiento esperado

El asistente debe:

- Explicar la doctrina católica de forma progresiva.
- Utilizar lenguaje accesible.
- Definir términos teológicos.
- Relacionar conceptos y documentos.
- Proporcionar referencias verificables.
- Diferenciar doctrina, disciplina, devoción y opinión teológica.
- Reconocer incertidumbre.
- Evitar inventar citas o interpretaciones.
- Recomendar orientación pastoral cuando corresponda.

### Entregables

- Agente principal funcional.
- Integración con modelos de IA.
- Integración con RAG.
- Herramientas de consulta documental.
- Sistema de referencias.
- Mecanismos de control de costos y errores.
- Pruebas de calidad de respuestas.

### Criterios de salida

- El asistente responde preguntas utilizando el conocimiento documental.
- Las referencias corresponden a fuentes recuperadas.
- Puede reconocer cuando no dispone de información suficiente.
- No presenta sus respuestas como autoridad eclesiástica.
- Es posible cambiar o incorporar proveedores sin reescribir la lógica central.

**Nota:** la arquitectura multiagente queda aplazada hasta que exista una necesidad funcional y técnica demostrable.

---

## Fase 4 — Módulos educativos del MVP

**Objetivo:** convertir el núcleo documental y de IA en una experiencia de aprendizaje católico.

Todos los módulos se implementarán inicialmente en una versión básica, priorizando su utilidad y consistencia.

### 4.1 Asistente católico inteligente

- [x] Crear interfaz conversacional.
- [x] Integrar el agente principal.
- [x] Mostrar referencias documentales.
- [x] Permitir explorar las fuentes citadas.
- [x] Manejar preguntas sin respaldo suficiente.

### 4.2 Explorador del Catecismo

- [x] Organizar las partes y secciones del Catecismo.
- [x] Navegar por numerales, cada uno con su dirección.
- [x] Cotejar el texto con la edición oficial de vatican.va.
- [x] Subrayar, comentar y compartir pasajes.
- [x] Relacionar numerales entre sí, con el cuaderno y con las secciones.
- [ ] Consultar explicaciones.
- [ ] Relacionar numerales con otros documentos.
- [x] Integrar búsqueda.
- [x] Permitir preguntas sobre el contenido.

### Cuaderno personal

Pedido por el responsable el 25 de diciembre de 2026 (ADR-008).

- [x] Apuntes: subrayados, comentarios y notas.
- [x] Ensayos con citas, guardado automático, descarga e impresión.
- [x] Historial de preguntas, búsquedas y lecturas.
- [x] Contexto del cuaderno para la IA, con control de lo que sale a la nube.
- [x] Citar apuntes, ensayos e investigaciones respondidas como complemento del Catecismo.
- [x] Ver las investigaciones en la Biblioteca, con sus fuentes y su conclusión.
- [x] Añadir recursos propios a la Biblioteca y enlazarlos con las investigaciones (ADR-008).
- [x] Poner imágenes en los apuntes (ADR-008).
- [ ] Subir archivos como recursos propios. Pendiente de decidir formatos, espacio y derechos.
- [ ] Revisar los mínimos de parecido con apuntes reales.

### 4.3 Enciclopedia de santos

- [ ] Definir modelo de información de santos.
- [ ] Incorporar biografías verificadas.
- [ ] Organizar por nombre y festividad.
- [ ] Incorporar atributos y referencias.
- [ ] Relacionar santos con épocas y tradiciones.
- [ ] Integrar búsqueda.

### 4.4 Calendario y tiempos litúrgicos

- [ ] Diseñar el modelo del calendario litúrgico.
- [ ] Implementar cálculo de fechas móviles.
- [ ] Incorporar solemnidades y fiestas.
- [ ] Incorporar tiempos litúrgicos.
- [ ] Considerar particularidades de Colombia.
- [ ] Mostrar información del día.
- [ ] Incorporar fuentes de validación.

**Requisito especial:** las fechas y categorías litúrgicas deben provenir de reglas y datos validados. No deben quedar a criterio de una respuesta generada por un modelo de lenguaje.

### 4.5 Arte sacro y simbología cristiana

- [ ] Definir categorías de arte sacro.
- [ ] Crear fichas de obras y elementos iconográficos.
- [ ] Incorporar descripciones documentadas.
- [ ] Relacionar símbolos con sus contextos históricos y cristianos.
- [ ] Distinguir interpretación histórica, tradición y especulación.
- [ ] Incorporar fuentes y referencias.

### 4.6 Cuestionarios y evaluaciones

- [ ] Diseñar un sistema de preguntas.
- [ ] Incorporar preguntas de selección múltiple.
- [ ] Crear cuestionarios por temática.
- [ ] Mostrar resultados y explicaciones.
- [ ] Vincular las respuestas con fuentes.
- [ ] Mantener los resultados únicamente durante la sesión.

### 4.7 Consulta de fuentes

- [ ] Crear un explorador documental.
- [ ] Permitir consultar documentos originales.
- [ ] Mostrar metadatos y procedencia.
- [ ] Permitir navegar por referencias.
- [ ] Integrar la consulta documental con el asistente.

### Entregables

- Los siete módulos educativos disponibles.
- Navegación integrada.
- Contenido inicial verificable.
- Experiencia visual coherente.
- Integración con el núcleo de conocimiento.

### Criterios de salida

- Cada módulo tiene una funcionalidad básica operativa.
- La información relevante dispone de fuentes.
- La navegación entre módulos funciona.
- Los cuestionarios no requieren cuentas.
- No existe seguimiento individual persistente.
- El calendario ha sido validado con fuentes eclesiales pertinentes.

---

## Fase 5 — Administración y gestión editorial

**Objetivo:** permitir gestionar el conocimiento de la biblioteca de forma controlada, segura y trazable.

### Actividades

- [ ] Diseñar el panel administrativo.
- [ ] Implementar autenticación administrativa.
- [ ] Definir roles y permisos mínimos.
- [ ] Implementar gestión documental.
- [ ] Implementar clasificación y etiquetado.
- [ ] Implementar estados editoriales.
- [ ] Permitir crear y editar borradores.
- [ ] Integrar asistencia de IA para clasificación y extracción.
- [ ] Implementar revisión y aprobación humana.
- [ ] Registrar cambios y versiones.
- [ ] Implementar publicación controlada.
- [ ] Incorporar mecanismos de auditoría.

### Flujo editorial

1. Incorporación de una fuente.
2. Extracción y procesamiento.
3. Clasificación y asignación de metadatos.
4. Generación asistida de contenido, cuando corresponda.
5. Revisión documental y doctrinal.
6. Aprobación humana.
7. Publicación.
8. Seguimiento de versiones y correcciones.

### Entregables

- Panel administrativo.
- Gestión de documentos y contenidos.
- Flujo editorial.
- Control de acceso.
- Historial de modificaciones.
- Sistema de publicación.

### Criterios de salida

- Solo usuarios autorizados pueden acceder a la administración.
- Los cambios editoriales son trazables.
- Los borradores no se publican automáticamente.
- La IA no puede aprobar por sí sola contenido doctrinal.
- Es posible corregir y actualizar contenido publicado.

---

## Fase 6 — PWA y experiencia offline

**Objetivo:** mejorar la disponibilidad y accesibilidad de la biblioteca en diferentes dispositivos y condiciones de conectividad.

### Actividades

- [x] Implementar diseño responsive.
- [x] Configurar manifiesto de aplicación.
- [ ] Implementar Service Worker.
- [ ] Configurar estrategias de caché.
- [ ] Permitir instalación como PWA.
- [ ] Habilitar consulta offline de contenidos seleccionados.
- [ ] Evaluar descarga de documentos.
- [ ] Implementar renovación de contenido en caché al recuperar la conexión (sin sincronización de progreso personal, porque el MVP no tiene cuentas).
- [ ] Definir estados visuales de conectividad.
- [ ] Optimizar carga y consumo de recursos.

### Entregables

- Aplicación instalable.
- Interfaz adaptable.
- Contenido documental disponible offline.
- Estrategia de renovación de contenido en caché al recuperar la conexión (sin sincronización de progreso personal).
- Experiencia de conectividad clara.

### Criterios de salida

- La aplicación puede instalarse en dispositivos compatibles.
- Las secciones esenciales funcionan correctamente en diferentes tamaños de pantalla.
- El contenido previamente almacenado puede consultarse sin conexión.
- La aplicación informa cuando una funcionalidad necesita internet.

**Restricción:** el funcionamiento offline de la biblioteca no implica que los modelos de IA o el asistente puedan operar sin conexión. Esa capacidad se evaluará por separado.

---

## Fase 7 — Validación, seguridad y lanzamiento

**Objetivo:** asegurar que la primera versión sea estable, segura, útil y coherente con la identidad del proyecto.

### Actividades

- [ ] Ejecutar pruebas unitarias.
- [ ] Ejecutar pruebas de integración.
- [ ] Ejecutar pruebas funcionales.
- [ ] Validar navegación y accesibilidad.
- [ ] Evaluar rendimiento.
- [ ] Revisar seguridad.
- [ ] Revisar gestión de credenciales.
- [ ] Evaluar protección contra instrucciones maliciosas en documentos y consultas.
- [ ] Validar citas y referencias.
- [ ] Revisar contenido doctrinal.
- [ ] Validar calendario litúrgico.
- [ ] Revisar costos de IA.
- [ ] Corregir errores identificados.
- [ ] Preparar documentación de instalación y uso.
- [ ] Definir estrategia de respaldo y recuperación.
- [ ] Preparar despliegue inicial.

### Entregables

- Versión candidata del MVP.
- Informe de pruebas.
- Informe de seguridad.
- Revisión de contenido y referencias.
- Documentación de instalación.
- Versión inicial publicada o ejecutable según el entorno aprobado.

### Criterios de salida

- Las pruebas críticas se encuentran aprobadas.
- No existen vulnerabilidades críticas conocidas sin tratamiento.
- Los contenidos doctrinales publicados han pasado revisión.
- Las fuentes y citas son verificables.
- La aplicación puede instalarse y ejecutarse siguiendo la documentación.
- El responsable del proyecto aprueba el lanzamiento.

---

# 5. Dependencias entre fases

Las fases no tienen que desarrollarse como compartimentos completamente aislados. Algunas actividades pueden solaparse si sus dependencias están resueltas.

Sin embargo, el orden lógico recomendado es:

```mermaid
flowchart TD
    A["Fase 0: Descubrimiento y arquitectura"] --> B["Fase 1: Fundamentos"]
    B --> C["Fase 2: Conocimiento y fuentes"]
    C --> D["Fase 3: Inteligencia artificial"]
    D --> E["Fase 4: Módulos educativos"]
    C --> F["Fase 5: Administración editorial"]
    D --> F
    E --> G["Fase 6: PWA y offline"]
    F --> G
    G --> H["Fase 7: Validación y lanzamiento"]
```

La administración puede comenzar a diseñarse durante la fase de conocimiento, pero su implementación dependerá del modelo documental y editorial aprobado. La asistencia de IA en el flujo editorial (clasificación, extracción) depende además de la Fase 3.

La PWA puede prepararse desde las primeras fases, pero su validación completa depende de que existan funcionalidades y contenidos reales.

---

# 6. Fuera del alcance del MVP

Las siguientes capacidades no deben introducirse como requisitos obligatorios de la primera versión:

- Registro de usuarios generales.
- Perfiles personales.
- Historial personal permanente.
- Seguimiento individual de aprendizaje.
- Sincronización de progreso entre dispositivos.
- Recomendaciones personalizadas basadas en perfiles.
- Arquitectura multiagente compleja.
- Aplicaciones móviles nativas.
- IA generativa completamente offline (la búsqueda y consulta sobre el índice local sí funcionan sin conexión).
- Funcionalidades sociales y comunidades.
- Sistemas de gamificación avanzados.
- Publicación doctrinal completamente automatizada.

Podrán evaluarse en futuras versiones si aportan valor y existe una justificación clara.

---

# 7. Evolución posterior al MVP

Una vez validada la primera versión, el proyecto podrá evolucionar en las siguientes direcciones.

### Versión 1.1 — Profundización del conocimiento

- Ampliación del repositorio documental.
- Más relaciones entre conceptos y documentos.
- Exploración avanzada del Catecismo.
- Más contenido histórico y patrimonial.
- Mejoras en búsqueda semántica.
- Mayor cobertura de fuentes eclesiales colombianas.

### Versión 1.2 — Experiencia educativa avanzada

- Rutas temáticas de aprendizaje.
- Cuestionarios más elaborados.
- Comparación de documentos y conceptos.
- Mapas conceptuales.
- Herramientas de estudio y consulta.

### Versión 2.0 — Inteligencia especializada

- Herramientas especializadas para distintos dominios.
- Agentes especializados cuando sean necesarios.
- Coordinación de tareas entre agentes.
- Mejor evaluación de respuestas.
- Automatización editorial supervisada.
- Nuevas capacidades de análisis documental.

### Versión 2.1 — Ecosistema y expansión

- Internacionalización.
- Adaptación a otros contextos eclesiales.
- Nuevos idiomas.
- Ampliación de fuentes oficiales.
- Mejoras en distribución y despliegue.
- Evaluación de nuevas plataformas.

Estas versiones representan posibilidades de evolución, no compromisos de implementación.

---

# 8. Gestión del progreso

El agente debe mantener este documento actualizado durante el desarrollo.

Para cada tarea:

- Identificar la fase a la que pertenece.
- Verificar sus dependencias.
- Definir el resultado esperado.
- Implementar únicamente el alcance aprobado.
- Ejecutar las pruebas correspondientes.
- Documentar decisiones y cambios.
- Actualizar el estado con evidencia verificable.

### Registro de avance

| Fecha | Fase | Actividad | Estado | Evidencia / observaciones |
|---|---|---|---|---|
| 2026-12-25 | 0 | Inspección del repositorio y revisión documental | COMPLETED | `AGENTS.md`, `PROJECT.md`, `ARCHITECTURE.md`, `ROADMAP.md` revisados; PDFs existentes identificados. |
| 2026-12-25 | 0 | Baseline de recursos locales y ajuste de arquitectura | COMPLETED | `ARCHITECTURE.md` v0.2.0 §2.2–2.3, §6.3, §7.3.1, §11.3, §15, §16.1, §19. |
| 2026-12-25 | 0 | Validación del ROADMAP contra la arquitectura | COMPLETED | `ROADMAP.md` v0.2.0 revisado frente a `ARCHITECTURE.md` v0.2.0; `PROJECT.md` §2.2, §12.1, §13 y §18 alineados con generación cloud por defecto y modelos locales opcionales. La propuesta técnica y el stack quedaron aprobados. |
| 2026-12-25 | 0 | Propuesta técnica, modelo de datos y ADR-001 a ADR-007 | COMPLETED | `PROPUESTA-TECNICA.md` v0.1.0 aprobada como base para implementación incremental. Siguen abiertas las decisiones sobre derechos de publicación, tope de gasto de IA y responsable editorial. |
| 2026-12-25 | 0/7 | Inventario del prototipo y cobertura de pruebas | IN_REVIEW | Hay interfaz, servidor y pruebas en `src/` y `pruebas/`. Playwright contempla escritorio y móvil, temas claro/oscuro, accesibilidad y desbordamiento; se añadieron comprobaciones aisladas para la barra sticky de Estudio en escritorio y el dibujo de Mandamientos en móvil. No se ejecutaron: el shell no tiene Node CLI y el Node REPL bloquea la importación `node:process` que requiere Vitest; `node_modules/` sí existe. |
| 2026-12-25 | 1/7 | Ejecución de las pruebas pendientes | COMPLETED | Con Node 24.22: 144 de unidad e integración y 50 de navegador, incluidas las dos añadidas para la barra y el dibujo de Mandamientos. De paso se corrigieron el tamaño de ese dibujo en móvil, el foco al abrir una página en desarrollo y los turnos de los dibujos. |
| 2026-12-25 | 2 | Ingesta del Catecismo | COMPLETED | `npm run ingerir`: 2.865 numerales con parte, título y epígrafe. |
| 2026-12-25 | 2 | Búsqueda por palabras y raíces | COMPLETED | `npm run evaluar`: 43 de 50 (86 %) entre los ocho primeros; meta, 85 %. Preguntas sin revisar por una persona. |
| 2026-12-25 | 3 | Asistente con citas verificadas, topes y modo solo fuentes | IN_REVIEW | Probado con un proveedor simulado. **Sin probar con respuestas reales:** falta la credencial. |
| 2026-12-25 | 4 | Barra única, estudio, seis temas y nueva dirección visual | COMPLETED | ADR-005: moderno, claro y oscuro, icono en blanco y negro, dibujos animados. 60 fps en este equipo; accesibilidad comprobada en ambos temas. |
| 2026-12-25 | 6 | Icono, manifiesto y diseño adaptable | IN_PROGRESS | Sin Service Worker: todavía no funciona sin conexión. |
| 2026-12-25 | 4 | Retirada del rosetón 3D | COMPLETED | Borrados su código, sus estilos y la dependencia `three`, con aprobación del responsable (ADR-005). |
| 2026-12-25 | 2 | Texto oficial del Catecismo | IN_REVIEW | 2.865 numerales cotejados con vatican.va; el texto cargado es el oficial, con referencias y los 20 textos sin número. Falta que alguien con formación doctrinal revise las erratas corregidas, el 1863 y el 2326 (ADR-003). |
| 2026-12-25 | 2 | Búsqueda por palabras y significado | COMPLETED | `npm run evaluar`: palabras, 45 de 50; con significado, 50 de 50. |
| 2026-12-25 | 4 | Lectura por numeral, cuaderno, contexto para la IA y compartir | COMPLETED | ADR-008. Pruebas de reglas, API y navegador, más una pregunta real al modelo local con un apunte como contexto. |
| 2026-12-25 | 7 | Páginas para buscadores y vistas previas | IN_REVIEW | Título, descripción y datos por página, `robots.txt` y `sitemap.xml`. Solo actúan al publicar con `URL_PUBLICA`: no se han probado en un sitio público. |
| 2026-12-25 | 4/7 | Portada con fondo en Three.js, eslogan, presentación, pantalla de carga y tema oscuro | IN_REVIEW | A petición del responsable (ADR-005); `three` vuelve como dependencia. PENDIENTE_PRUEBAS Sin medir los cuadros por segundo ni probar en un teléfono real. |
| 2026-12-25 | 4 | Animaciones ligadas al desplazamiento, pie, contacto con formulario de PQRS y preguntas frecuentes | IN_REVIEW | ADR-005. El formulario abre WhatsApp o el correo y no guarda nada. PENDIENTE_PRUEBAS Sin probar en un teléfono real. |
| 2026-12-25 | 4 | Biblioteca y notas como fuentes que complementan al Catecismo | IN_REVIEW | ADR-008. Pruebas de reglas, API y navegador con una IA simulada, y una pregunta al modelo local. Falta evaluar con más respuestas reales si el modelo respeta la regla. |
| 2026-12-25 | 4 | Compartir respuestas de Antonio, enteras o por fragmentos | COMPLETED | Desde el estudio y el chat, con la pregunta, los numerales citados y el aviso de IA. Pruebas de reglas y de navegador. |
| 2026-12-26 | 7 | Instancia completa desde el dominio, solo para el responsable | IN_REVIEW | ADR-011. Pruebas de integración con identidades simuladas. Falta activarla en el servidor. |
| 2026-12-26 | 4/7 | Antonio en público con citas breves e índice sin el texto | IN_REVIEW | ADR-012. Encendido en `scriptorio.yamid.dev`: tres preguntas reales con Cloudflare, entre 4 y 8 segundos; las dos sobre la fe, con citas verificadas. Falta una revisión humana de más respuestas. |
| 2026-12-26 | 5 | Catecismo de Astete (1787), completo | IN_REVIEW | Texto de Wikisource corregido. Los pasajes dudosos se cotejaron con el facsímil; falta una revisión humana. |
| 2026-12-26 | 4/7 | En público, búsqueda y respuestas con el catecismo de Astete, e IA propia de cada visitante | IN_REVIEW | ADR-013. Pruebas de reglas, API y navegador con una IA simulada. Falta publicarlo y revisar respuestas reales. |
| 2026-12-26 | 4 | Estante 3D en la Biblioteca y lectura del Catecismo agrupada por temas | IN_REVIEW | A petición del responsable (ADR-005). Pruebas de reglas y de navegador. PENDIENTE_PRUEBAS Sin probar en un teléfono real. |
| 2026-12-26 | 4 | Desplazamiento suave con Lenis | IN_REVIEW | A petición del responsable (ADR-005). Pruebas de navegador. PENDIENTE_PRUEBAS Sin probar con un panel táctil ni en un teléfono real. |
| 2026-12-26 | 4 | Imágenes en los apuntes, elegidas o pegadas | IN_REVIEW | A petición del responsable (ADR-008). Pruebas de reglas, API, aislamiento entre cuentas y navegador. PENDIENTE_PRUEBAS Sin probar con la cámara de un teléfono real. |
| 2026-12-27 | 4 | Antonio: respuestas directas, preguntas sobre fragmentos y notas, métodos de estudio, y avisos del equipo con modelos locales | IN_REVIEW | A petición del responsable (ADR-004). Corregido el falso «no hay conexión». Pruebas de reglas, API y navegador. PENDIENTE_PRUEBAS Falta revisar la guía de estudio y más respuestas reales. |
| 2026-12-27 | 4/5 | Diccionario de 870 términos que se puede completar y que Antonio consulta | IN_REVIEW | A petición del responsable (ADR-014). 580 citan al Catecismo; 290 son borradores de IA por revisar. `npm run verificar`: lint, tipos y 538 pruebas pasan. E2E del diccionario: 3/3 en serie. `npm run evaluar`: palabras 51/63, significado 62/63 y significado con diccionario 62/63; puesto medio recíproco 0,91. Persiste el caso sobre el celibato sacerdotal. |
| 2026-12-27 | 3/4/5/7 | Verificación de la suite y respuestas locales reales | IN_REVIEW | `npm run test:e2e` con cinco workers: 173 pasaron, 14 agotaron el tiempo, 11 se omitieron y 15 no se ejecutaron; al repetir los flujos afectados con un worker, pasaron 18/18. `npm run evaluar:respuestas` con `llama3.2:3b`: 7/7 terminaron y citaron un numeral previsto, pero la revisión detectó errores de contenido y matices; no se aprueba el modelo para respuestas doctrinales. `gemma4:e4b` no se probó porque supera la memoria disponible. |
| 2026-12-27 | 3/4 | Celibato sacerdotal encontrado, y barra que muestra el texto cuando es casi seguro que responde | IN_REVIEW | A petición del responsable (ADR-004). `npm run evaluar`: palabras 51/63, significado 63/63 y con diccionario 63/63 (0,93). `npm run evaluar:directas`: muestra 49 de 63 y acierta 48; de 30 apartadas, 24 y 24; de 20 para Antonio, ninguna; se abstiene en 8 de 8 temas ajenos. Son aciertos mecánicos. |
| 2026-12-27 | 4 | Antonio deja de redactar en siete temas delicados, en citas literales y cuando el libro no trata el tema | IN_REVIEW | PENDIENTE DE REVISIÓN DOCTRINAL. A petición del responsable (ADR-004). Copia las frases del Catecismo. Pruebas de reglas y de API. Falta que alguien con formación apruebe qué frases se eligieron, dos aclaraciones y el mensaje de auxilio. |
| 2026-12-27 | 4/7 | Portada como scriptorio en 3D, lectura y búsqueda en páginas de libro, y presentación sobre la misma mesa | IN_REVIEW | A petición del responsable (ADR-005). E2E en una copia: 204 pasaron y 12 fallaron; corregidos, al repetir los flujos afectados 148 pasaron y 1 falló, corregido después. PENDIENTE_PRUEBAS Sin probar en un teléfono real. |
| 2026-12-27 | 4/7 | Scriptorio medieval: muro de piedra con arcos, códice iluminado, vela que alumbra de verdad, física de hojas, cintas, llama y polvo, y lectura en pergamino | IN_REVIEW | A petición del responsable (ADR-005). `npm run verificar`: lint, tipos y 644 pruebas en 52 archivos pasan. E2E en una copia: en la batería completa, 215 pasaron, 2 fallaron, 15 se omitieron y 5 no se ejecutaron. Uno de los fallos era real y ya existía: a veces no se atendía el aviso de «reducir movimiento». Corregido, al repetir portada, desplazamiento y configuración: 52 pasaron, 6 omitidas, 0 fallos. La meta de 30 cuadros por segundo no se cumple siempre. PENDIENTE_PRUEBAS Sin probar en un teléfono real. |
| 2026-12-28 | 4/7 | Scriptorio al que uno se acerca, con fondo de biblioteca; Biblioteca hecha de documentos; Catecismo público con el mismo recorrido que el local; tema oscuro por defecto, ajustes de lectura, regresar y adelantar, y una sola dirección local | IN_REVIEW | A petición del responsable (ADR-005 y ADR-010). Lint, tipos y 657 pruebas en 52 archivos pasan. E2E en una copia: 232 pasaron, 3 fallaron, 16 se omitieron y 2 no se ejecutaron. Dos fallos eran de las pruebas y uno era real (al desplazarse mientras se escribía en la portada se perdía el texto). Corregidos, al repetir cuaderno y portada: 46 pasaron, 8 omitidas, 0 fallos. Al bajar no se llega a 30 cuadros por segundo con el equipo ocupado. PENDIENTE_PRUEBAS Sin probar en un teléfono real. |

El registro debe ampliarse conforme se completen actividades relevantes. No se deben inventar fechas, porcentajes ni resultados.

---

# 9. Reglas para el agente de desarrollo

1. Consultar este roadmap antes de iniciar una nueva fase.
2. Respetar las instrucciones de `AGENTS.md`.
3. No saltar fases sin justificar las dependencias.
4. No implementar funcionalidades fuera del alcance aprobado.
5. No marcar tareas como completadas sin evidencia.
6. No considerar una funcionalidad terminada solo porque compila.
7. Mantener pruebas y documentación actualizadas.
8. Registrar decisiones arquitectónicas relevantes en ADRs.
9. Informar bloqueos y decisiones que requieran intervención humana.
10. Proponer ajustes al roadmap cuando aparezcan nuevos hallazgos.
11. Solicitar aprobación antes de ampliar significativamente el alcance.
12. No confundir una propuesta técnica con una decisión aprobada.

---

# 10. Definición de terminado (Definition of Done)

Una tarea puede considerarse terminada cuando:

- Cumple el objetivo y los criterios de aceptación.
- Está integrada correctamente con la arquitectura.
- Tiene pruebas acordes con su complejidad.
- No introduce errores conocidos sin documentar.
- Respeta los principios de seguridad.
- Tiene documentación cuando corresponde.
- Se han revisado sus dependencias.
- Su estado y evidencia están registrados.

Para funcionalidades relacionadas con doctrina, fuentes o contenido religioso, también se requiere:

- Procedencia identificable.
- Referencias verificables.
- Revisión editorial cuando corresponda.
- Distinción clara entre contenido oficial y contenido explicativo.

---

# 11. Estado actual y siguiente paso

**Estado del proyecto:** se puede estudiar el Catecismo en local: preguntar, buscar, abrir numerales y recorrerlo por temas o por capítulos. La IA puede ser local o de nube. Las demás secciones de la biblioteca están en preparación.

**Siguiente objetivo:** que una persona con formación doctrinal revise la selección de frases de los temas delicados y una muestra de respuestas del asistente, local y de nube. Los aciertos mecánicos ya se miden solos.

**Decisión resuelta:** la propuesta técnica y el stack quedaron aprobados el 2026-12-25. `PROJECT.md` está alineado con `ARCHITECTURE.md` v0.2.0 (§2.2, §12.1, §13 y §18): embeddings locales pequeños en CPU y proveedores intercambiables. Ese mismo día el responsable pidió que la generación local sea la opción por defecto (ADR-004).

**Decisiones pendientes del responsable:**

- Tope mensual de gasto en IA (provisional: US$ 5).
- Quién revisará la doctrina. Ya hay material esperando: las frases de `src/dominio/delicados.ts`, los 290 borradores del diccionario, la guía de estudio y las respuestas de la evaluación.
- Solicitud de permiso a la Libreria Editrice Vaticana, necesaria antes de publicar el texto completo.

**No iniciar todavía:** publicación del texto completo del Catecismo sin permiso, ni de contenidos doctrinales sin revisión.

La primera decisión importante no es qué funcionalidad programar, sino qué fundamentos permitirán construirla de manera sostenible.

---

## Principio rector

El Scriptorio debe crecer como una biblioteca bien organizada: primero se construyen sus cimientos, después se catalogan sus fuentes, luego se habilitan los instrumentos de consulta y finalmente se amplía su capacidad de aprendizaje.

La inteligencia artificial debe ayudar a descubrir, comprender y relacionar el conocimiento; las fuentes deben sostener las respuestas y la revisión humana debe proteger la fidelidad del contenido.

**La tecnología está al servicio del conocimiento, y el conocimiento al servicio de la formación y la fe.**
