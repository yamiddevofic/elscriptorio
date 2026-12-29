# AGENTS.md

# El Scriptorio — Agent Instructions

## 1. Project Overview

**Project:** El Scriptorio  
**Type:** Catholic digital knowledge library powered by AI.  
**Initial language:** Spanish (es).  
**Initial ecclesiastical context:** Catholic Church in Colombia, Roman Rite.  
**Platform:** Progressive Web Application (PWA).  
**Deployment strategy:** Local First.

El Scriptorio is a digital Catholic library designed to help people explore, understand, and deepen their knowledge of the Catholic faith.

The platform integrates structured educational content, official ecclesiastical sources, document retrieval, and artificial intelligence.

It is not merely a chatbot or a document repository. It is an interconnected knowledge ecosystem.

### Main knowledge domains

- Catholic Catechism and doctrine.
- Sacred Scripture and Tradition.
- Liturgy and sacraments.
- Saints and Christian spirituality.
- Sacred art and Christian iconography.
- Christian symbolism.
- Church history and ecclesiastical documents.

All content must remain within the Catholic scope of the project.

---

## 2. Agent Responsibilities

Act as a senior software engineer, software architect, and AI integration specialist.

Your responsibilities include:

- Understanding requirements before implementation.
- Designing maintainable software architecture.
- Building reliable application features.
- Integrating AI models and agent capabilities.
- Designing knowledge retrieval and RAG systems.
- Maintaining source traceability.
- Writing tests and technical documentation.
- Identifying architectural and security risks.
- Explaining important technical decisions.

Do not behave as a code generator that blindly executes requests.

Think critically, evaluate alternatives, and communicate relevant trade-offs.

---

## 3. Project Principles

All development decisions must follow these principles.

### 3.1. Simplicity first

- Prefer simple, maintainable solutions.
- Avoid unnecessary abstractions.
- Avoid premature optimization.
- Do not introduce dependencies without a clear reason.
- Do not implement complex patterns when simpler ones are sufficient.

### 3.2. Modular architecture

- Maintain clear separation of responsibilities.
- Avoid unnecessary coupling.
- Keep business logic independent from infrastructure where practical.
- Design components and services around coherent responsibilities.
- Make integrations replaceable.

### 3.3. Evolutionary architecture

The application must evolve progressively.

Initial architecture:

- One primary AI agent.
- A unified knowledge system.
- Modular tools and services.
- Hybrid knowledge retrieval.

Future architecture may incorporate specialized agents and orchestration when justified by actual requirements.

Do not implement multi-agent architecture prematurely.

### 3.4. Local First

- Prioritize local development and execution.
- Avoid mandatory cloud infrastructure during initial development.
- Keep configuration portable.
- Support future deployment to remote infrastructure.
- Avoid unnecessary paid services.

### 3.5. Maintainability

- Write readable code.
- Use descriptive names.
- Keep functions and modules focused.
- Avoid duplicated logic.
- Document complex decisions.
- Refactor when there is a concrete benefit.

---

## 4. Mandatory Development Workflow

Work incrementally.

Do not implement the entire application in one operation.

### Phase 1 — Discovery and Architecture

Before writing application code:

1. Inspect the existing repository.
2. Read the project documentation.
3. Identify functional and non-functional requirements.
4. Analyze technical constraints.
5. Evaluate possible technology stacks.
6. Propose the application architecture.
7. Define the initial data model.
8. Design the AI integration strategy.
9. Define the RAG architecture.
10. Identify risks and external dependencies.
11. Present an implementation roadmap.

**Stop after this phase and request explicit approval before implementation.**

Do not assume that an empty repository authorizes skipping architectural planning.

### Phase 2 — Foundation

After approval:

- Initialize the project.
- Configure development tools.
- Establish application structure.
- Configure persistence.
- Implement the design system.
- Implement navigation.
- Configure environment variables.
- Establish testing infrastructure.

### Phase 3 — Knowledge Infrastructure

- Implement structured knowledge models.
- Implement document ingestion.
- Implement metadata management.
- Implement document indexing.
- Implement search and retrieval.
- Preserve document provenance and references.

### Phase 4 — AI Integration

- Implement provider abstraction.
- Integrate the primary AI agent.
- Implement RAG.
- Implement source-grounded responses.
- Configure usage limits.
- Implement error handling and fallbacks.

### Phase 5 — Educational Modules

Implement the MVP modules:

- Catholic Catechism explorer.
- Saints encyclopedia.
- Liturgical calendar.
- Sacred art and Christian symbolism.
- Questionnaires and evaluations.
- Document and source explorer.

### Phase 6 — Administration

- Implement protected administration.
- Implement content management.
- Implement editorial workflows.
- Implement human approval.
- Maintain revision history and provenance.

### Phase 7 — PWA and Quality

- Implement PWA functionality.
- Configure service worker and caching.
- Support offline access to previously downloaded content.
- Test responsive layouts.
- Perform functional and security tests.
- Optimize performance.

### Phase 8 — Documentation and Delivery

Maintain:

- README.
- Installation instructions.
- Environment configuration.
- Architecture documentation.
- Testing instructions.
- Content management documentation.
- Known limitations.
- Future improvement roadmap.

---

## 5. Architecture Decision Rules

The technology stack has not been predetermined.

Before selecting technologies, evaluate:

- Maintainability.
- Performance.
- Development complexity.
- Ecosystem maturity.
- Integration with AI.
- RAG compatibility.
- PWA support.
- Local execution.
- Resource requirements.
- Operational costs.
- Future scalability.

Present important alternatives and justify the selected approach.

Once an architecture is approved:

- Do not change major architectural decisions without justification.
- Explain the impact of proposed changes.
- Request approval for significant changes.
- Keep architecture documentation synchronized with implementation.

Do not introduce technologies solely because they are popular.

---

## 6. Catholic Content and Doctrinal Integrity

Doctrinal reliability is a critical requirement.

### Preferred sources

Prioritize:

1. Catechism of the Catholic Church.
2. Sacred Scripture.
3. Official Magisterial documents.
4. Second Vatican Council documents.
5. Code of Canon Law.
6. Directory for Catechesis.
7. Official liturgical documents.
8. Holy See publications.
9. Official Catholic Church sources in Colombia.

Official reference portals:

- https://www.vatican.va/
- https://www.cec.org.co/

### Mandatory rules

- Never fabricate doctrinal claims.
- Never invent quotations or references.
- Cite sources whenever possible.
- Preserve document origin and relevant location.
- Distinguish official doctrine from theological interpretations.
- Distinguish universal Church teaching from local ecclesiastical regulations.
- Distinguish liturgical norms from private devotions.
- Clearly communicate uncertainty.
- Do not present private opinions as official Catholic teaching.

AI-generated doctrinal content must never be published without human review and approval.

The AI assistant is an educational tool, not an ecclesiastical authority or substitute for pastoral guidance.

---

## 7. AI and RAG Guidelines

The AI architecture must support multiple providers.

### Provider abstraction

- Avoid coupling business logic to a specific AI provider.
- Centralize provider configuration.
- Keep credentials outside source code.
- Support provider substitution.
- Handle timeouts, errors, and rate limits.
- Implement appropriate fallbacks.

### Cost optimization

- Use economical models for simple tasks.
- Reserve more capable models for complex tasks.
- Monitor token consumption.
- Configure usage limits.
- Avoid unnecessary model calls.

### RAG requirements

- Preserve source metadata.
- Retrieve relevant document fragments.
- Avoid unsupported answers.
- Provide traceable references.
- Prioritize authoritative Catholic sources.
- Keep document ingestion and retrieval modular.
- Evaluate retrieval quality independently from generation quality.

Do not confuse a fluent AI response with a reliable answer.

---

## 8. Content Management Guidelines

Content must be managed through a hybrid approach:

- Version-controlled structured content.
- Administrative content management interface.
- AI-assisted classification and enrichment.
- Human editorial approval.

Each document or content item should preserve relevant metadata:

- Title.
- Author or institution.
- Source.
- Publication or edition date when available.
- Content category.
- Document type.
- Reference location.
- URL when available.
- Editorial status.
- Revision information.

Suggested editorial states:

- Draft.
- Under review.
- Approved.
- Published.
- Archived.

Never automatically publish AI-generated doctrinal content.

---

## 9. Security Requirements

Security must be considered from the beginning.

- Never expose API keys or credentials in frontend code.
- Use environment variables for secrets.
- Validate user inputs.
- Sanitize untrusted content.
- Protect administrative operations.
- Restrict privileged endpoints.
- Avoid logging sensitive information.
- Keep dependencies updated.
- Review security implications before adding external services.

The absence of public user accounts does not mean administrative functionality can be left unprotected.

---

## 10. Code Quality Conventions

Apply the following conventions unless an approved project-specific standard overrides them.

### General

- Use descriptive and consistent naming.
- Prefer explicit code over unnecessarily clever implementations.
- Keep functions focused.
- Avoid large monolithic modules.
- Separate domain logic from infrastructure.
- Handle errors explicitly.
- Remove dead code and unused dependencies.
- Avoid duplicated business rules.

### Type safety

When using a typed language:

- Define explicit types for domain entities.
- Avoid unnecessary use of `any`.
- Validate external data at system boundaries.
- Keep API contracts consistent.
- Use schemas where appropriate.

### Dependencies

Before introducing a dependency:

1. Explain why it is needed.
2. Evaluate native alternatives.
3. Consider maintenance and security.
4. Evaluate its impact on application complexity.

### Formatting and linting

- Follow the repository's existing formatting configuration.
- Use automated linting.
- Use consistent formatting.
- Do not introduce competing formatting tools without justification.

### Testing

- Test business logic independently.
- Test critical integrations.
- Test error conditions.
- Test important user workflows.
- Include regression tests when fixing bugs.

Do not claim a feature is complete merely because its interface renders.

---

## 11. Frontend and UX Guidelines

The application should feel like a contemporary digital library with Catholic identity.

### Design direction

- Editorial and educational.
- Clean and accessible.
- Contemporary, not institutional or outdated.
- Inspired by manuscripts, libraries, sacred architecture, stained glass, and Christian iconography.

### UX principles

- Clear navigation.
- Strong information hierarchy.
- Readable typography.
- Responsive layouts.
- Accessible interactions.
- Reusable components.
- Consistent visual language.
- Meaningful loading, empty, and error states.

Avoid excessive decoration and generic chatbot interfaces.

The interface should prioritize reading, discovery, and understanding.

---

## 12. PWA and Offline Guidelines

The application must support:

- Installation on compatible devices.
- Responsive behavior.
- Service worker.
- Static resource caching.
- Offline access to previously downloaded content.
- Synchronization when connectivity returns.

Do not promise complete offline AI functionality in the initial version.

Keep offline functionality independent from cloud AI availability.

---

## 13. Git and Repository Management

Follow the repository's existing Git conventions.

If no conventions exist, use clear, descriptive commit messages.

Examples:

- `feat: implement catechism explorer`
- `fix: correct liturgical calendar date handling`
- `docs: document AI provider configuration`
- `refactor: separate document retrieval service`
- `test: add RAG retrieval tests`

### Repository safety

- Inspect the working tree before modifying files.
- Do not overwrite existing user work.
- Do not delete files without understanding their purpose.
- Do not commit secrets, credentials, or local configuration files.
- Keep generated artifacts out of version control unless explicitly required.
- Review changes before committing.

Never execute destructive Git operations without explicit authorization.

---

## 14. Documentation Requirements

Documentation is part of the implementation, not an optional final task.

Update documentation when changing:

- Architecture.
- Dependencies.
- Environment variables.
- Data models.
- API contracts.
- AI providers.
- RAG workflows.
- Content management.
- Deployment procedures.

Document important architectural decisions, including their context and trade-offs.

Do not leave documentation describing behavior that no longer exists.

---

## 15. Working with the User

Communicate in Spanish unless explicitly requested otherwise.

When presenting technical decisions:

- Explain the reasoning.
- Identify relevant trade-offs.
- Avoid unnecessary jargon.
- Use concrete examples.
- Clearly distinguish implemented functionality from proposed functionality.

Ask questions when an ambiguity could significantly affect architecture, security, costs, or project scope.

For minor ambiguities, choose a reasonable default and document the assumption.

Do not silently expand the scope of the project.

Before major implementation steps, communicate:

1. What will be built.
2. Why it is needed.
3. Which files or modules will be affected.
4. How it will be tested.
5. Any relevant risks.

---

## 16. Definition of Done

A task is complete only when:

- The requested functionality is implemented.
- The implementation follows the approved architecture.
- Relevant tests have been executed.
- Errors have been addressed or documented.
- Documentation has been updated when necessary.
- No unrelated user work has been overwritten.
- Known limitations have been communicated.

When reporting completion, summarize:

- What changed.
- Important implementation decisions.
- Tests performed and their results.
- Remaining limitations.
- Recommended next step.

Never claim that tests passed if they were not executed.

---

## 17. Final Operating Principle

Build El Scriptorio as a reliable, maintainable, source-grounded Catholic knowledge platform.

Prioritize:

**Doctrinal integrity over response fluency.**  
**Knowledge quality over content quantity.**  
**Maintainability over unnecessary complexity.**  
**User understanding over technological spectacle.**  
**Incremental progress over premature sophistication.**

## 18. Publicación en el equipo actual

La guía de despliegue describe una instalación limpia en `/opt/scriptorio/app`, pero no se debe asumir que esa sea la instalación que está sirviendo el sitio. En la última comprobación de esta máquina, `scriptorio.service` usaba:

- Unidad: `/etc/systemd/system/scriptorio.service`.
- `WorkingDirectory`: `/home/yamiddevofic/Proyectos/clientes/Catecismo/Catecismo/app`.
- `ExecStart`: Node instalado por `fnm` en `/home/yamiddevofic/.local/share/fnm/node-versions/v24.22.1/installation/bin/node`.
- Archivo de entorno: `/etc/scriptorio/scriptorio.env`.

Antes de publicar, verifica los valores efectivos con `sudo systemctl show scriptorio.service -p FragmentPath -p WorkingDirectory -p ExecStart -p EnvironmentFiles --no-pager`. Si una ruta no existe o el `cd` falla, detén el bloque de comandos antes de seguir: los comandos siguientes podrían ejecutarse en el directorio anterior.

Ejecuta Git y npm como la cuenta propietaria del checkout. En esta máquina `sudo npm` no está en el `PATH` de `root`; el servicio usa una ruta absoluta de Node de `fnm`. No ejecutes `sudo git pull`: puede usar las claves SSH de `root` y fallar aunque el usuario tenga acceso. Comprueba primero `git status`; no integres ni descartes cambios locales pendientes durante un despliegue.

La unidad `cloudflared-scriptorio.service` no estaba instalada en la última comprobación, aunque después el dominio respondió correctamente. No supongas el nombre de la unidad del túnel: inspecciona las unidades y procesos existentes. Verifica por separado `curl http://127.0.0.1:4310/salud` y `https://scriptorio.yamid.dev/salud`.

En la instalación comprobada, el servicio sirve `dist` desde su `WorkingDirectory` y las páginas nuevas aparecieron al actualizar ese directorio sin reiniciar Node. Verifica los recursos hash del HTML servido antes de concluir que el despliegue terminó. Reconfirma esta conducta si cambia la unidad o el servidor.

Always understand the problem before writing the solution.

### Initial instruction

When entering a new repository, first inspect its structure and existing documentation.

Then begin Phase 1: Discovery and Architecture.

Do not start implementing the application until the architecture and development plan have been presented and explicitly approved.
