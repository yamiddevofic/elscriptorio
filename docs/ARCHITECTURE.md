# ARCHITECTURE.md

# El Scriptorio — Architecture Document

**Project:** El Scriptorio  
**Document type:** Software Architecture  
**Version:** 0.2.0  
**Status:** Approved as the incremental implementation baseline on 2026-12-25
**Resource baseline:** Development host without discrete GPU, 15 GiB RAM, ~22 GB free disk (see §2.2)  
**Architecture strategy:** Modular, evolutionary and Local First  
**Application type:** Progressive Web Application (PWA)  
**Initial language:** Spanish

---

## Complementary sources for Antonio

Antonio uses the same primary assistant as the study page. A local catalog lists official Holy See documents. An explicit preparation command downloads their text to the ignored `datos/fuentes/` directory. The server reads that local snapshot and never downloads documents while answering.

The library index stores document embeddings in `vector_biblioteca`, separate from the private notebook index. It reuses the configured local embedding model, fingerprints content, saves batches incrementally, and combines lexical and semantic rankings. Query embeddings are shared with the Catechism search cache. When embeddings are unavailable, lexical retrieval remains usable. Public section routes provide a bounded navigation hint.

Complementary text is sent only to a local model when Ollama is configured on the local host. Cloud models receive no complementary text and the interface offers related official links. Responses identify complementary citations with linked labels and preserve source references in the notebook history and shared answers. Local source files require a server restart after preparation. Source rights follow ADR-006.

# 1. Architectural Vision

## 1.1. Purpose

This document defines the initial logical architecture of El Scriptorio.

Its purpose is to establish the system's architectural boundaries, responsibilities, communication patterns, data organization, AI integration strategy, and evolution principles.

The architecture must support a Catholic digital knowledge library that integrates:

- Structured educational content.
- Ecclesiastical documents.
- Document retrieval.
- Artificial intelligence.
- Conversational interaction.
- Educational modules.
- Content administration.
- Offline access.

The architecture must remain maintainable, modular, testable, and capable of evolving without requiring unnecessary rewrites.

## 1.2. Architectural principles

The following principles guide all architectural decisions:

1. **Modularity:** separate responsibilities into coherent components.
2. **Low coupling:** minimize unnecessary dependencies between modules.
3. **High cohesion:** keep related functionality together.
4. **Local First:** prioritize local development and execution.
5. **Provider independence:** avoid coupling the application to a specific AI provider.
6. **Source traceability:** preserve the origin of all knowledge used by the AI.
7. **Human oversight:** require editorial approval for doctrinal content.
8. **Evolutionary design:** introduce complexity only when justified.
9. **Offline resilience:** allow previously stored content to remain accessible.
10. **Security by design:** protect credentials, administrative operations, and data.

---

# 2. High-Level Architecture

The system should initially follow a modular architecture with clearly defined boundaries.

Its logical organization consists of six main areas:

1. Presentation Layer.
2. Application Layer.
3. Domain Layer.
4. Infrastructure Layer.
5. Knowledge and Retrieval Layer.
6. AI Orchestration Layer.

## 2.1. Logical architecture diagram

```mermaid
flowchart TB
    USER[User]
    ADMIN[Administrator]

    subgraph CLIENT["Presentation Layer"]
        PWA[Progressive Web App]
        LIB[Digital Library]
        CHAT[AI Assistant]
        LEARN[Learning Modules]
        PANEL[Admin Panel]
    end

    subgraph APP["Application Layer"]
        API[Application API]
        AUTH[Administrative Access]
        CONTENT[Content Services]
        SEARCH[Search Services]
        QUIZ[Assessment Services]
    end

    subgraph DOMAIN["Domain Layer"]
        CATECHISM[Catechism]
        SCRIPTURE[Scripture]
        SAINTS[Saints]
        LITURGY[Liturgy]
        ART[Sacred Art]
        SYMBOLS[Christian Symbols]
        DOCUMENTS[Documents]
    end

    subgraph AI["AI Orchestration Layer"]
        AGENT[Primary AI Agent]
        TOOLS[Agent Tools]
        RAG[RAG Pipeline]
        PROVIDER[AI Provider Adapter]
    end

    subgraph KNOWLEDGE["Knowledge Layer"]
        STRUCTURED[Structured Knowledge]
        DOCS[Document Repository]
        INDEX[Search and Vector Index]
        REFERENCES[Source References]
    end

    subgraph INFRA["Infrastructure Layer"]
        DB[(Database)]
        STORAGE[(Document Storage)]
        MODELS[Local or Cloud Models]
        CACHE[Cache and Offline Storage]
    end

    USER --> PWA
    ADMIN --> PANEL

    PWA --> LIB
    PWA --> CHAT
    PWA --> LEARN
    PANEL --> API

    LIB --> API
    CHAT --> API
    LEARN --> API

    API --> CONTENT
    API --> SEARCH
    API --> QUIZ
    API --> AGENT
    API --> AUTH

    CONTENT --> DOMAIN
    SEARCH --> KNOWLEDGE
    QUIZ --> DOMAIN

    AGENT --> TOOLS
    TOOLS --> RAG
    TOOLS --> SEARCH
    RAG --> DOCS
    RAG --> INDEX
    RAG --> REFERENCES
    AGENT --> PROVIDER

    DOMAIN --> STRUCTURED
    STRUCTURED --> DB
    DOCS --> STORAGE
    INDEX --> DB
    REFERENCES --> DB

    PROVIDER --> MODELS
    PWA --> CACHE
```

This diagram represents logical responsibilities, not a mandatory deployment topology.

The implementation may combine several logical components within the same application process during the MVP.

## 2.2. Local resource constraints

The architecture is constrained by the actual development and local execution environment:

| Resource | Observed value | Architectural consequence |
|---|---|---|
| CPU | Intel Core i5-8350U, 4 cores / 8 threads, AVX2 | CPU-only workloads must stay lightweight; no parallel heavy pipelines |
| GPU | None | No viable local LLM inference with usable quality/latency |
| RAM | 15 GiB total, ~6–7 GiB realistically available | One model or one heavy process at a time; services must share memory |
| Disk | ~22 GB free (90% used) | No container stacks, no duplicated corpora, no multi-model vector stores |

These constraints are treated as design requirements, not temporary limitations.

## 2.3. Design consequences of the local baseline

1. **No local LLM inference in the MVP.** Generation is performed by cloud AI providers through the provider abstraction. Local model adapters remain implementable later but are not the default path.
2. **Local embeddings only.** Small multilingual CPU embedding models (hundreds of millions of parameters or less) are acceptable; large embedding models and cross-encoder rerankers are not used interactively.
3. **Single-process local deployment.** The MVP runs as a local application with an embedded database. No container orchestration, message brokers, or external search/vector services.
4. **Embedded search and vector storage.** Full-text search and vector similarity live inside the same embedded database rather than in separate services.
5. **Storage discipline.** Original documents are preserved; derived artifacts (extracted text, chunks, embeddings) must be regenerable and kept within a bounded disk budget (target < 2 GB total).
6. **Low-memory development tooling.** Test runners and E2E browsers run with limited concurrency; no heavy observability or monitoring stacks locally.

---

# 3. Architectural Layers

## 3.1. Presentation Layer

Responsible for all user-facing interactions.

Main components:

- Public library interface.
- AI assistant interface.
- Catechism explorer.
- Saints encyclopedia.
- Liturgical calendar.
- Sacred art gallery.
- Christian symbolism explorer.
- Questionnaires and assessments.
- Administrative interface.

Responsibilities:

- Render content.
- Handle user interactions.
- Manage temporary interface state.
- Provide navigation.
- Communicate with application services.
- Display loading, empty, and error states.
- Support responsive and offline experiences.

The presentation layer must not contain doctrinal business rules or direct AI provider integrations.

## 3.2. Application Layer

Coordinates application use cases.

Responsibilities:

- Receive and validate requests.
- Execute application workflows.
- Coordinate domain services.
- Invoke infrastructure adapters.
- Manage permissions.
- Coordinate AI interactions.
- Return structured responses.

Example use cases:

- SearchCatechism.
- GetSaintDetails.
- GetLiturgicalCelebration.
- AskCatholicAssistant.
- SearchDocuments.
- SubmitQuestionnaire.
- CreateContentDraft.
- ApproveContent.
- PublishContent.

Application services should coordinate operations without becoming repositories for unrelated business logic.

## 3.3. Domain Layer

Contains the core business concepts and rules.

Initial domains:

| Domain | Responsibility |
|---|---|
| Catechism | Catechism structure and doctrinal concepts |
| Scripture | Biblical references and related content |
| Saints | Biographical and spiritual information |
| Liturgy | Liturgical celebrations and calendar |
| Sacred Art | Artistic works and religious heritage |
| Christian Symbols | Symbolic meanings and historical contexts |
| Documents | Ecclesiastical documents and references |
| Education | Lessons, courses and assessments |

Domain models should remain independent of specific databases, frameworks, and AI providers.

## 3.4. Infrastructure Layer

Provides technical implementations of application requirements.

Responsibilities:

- Database access.
- Document storage.
- Search indexing.
- Vector retrieval.
- AI provider connections.
- Authentication.
- Logging.
- Caching.
- External integrations.
- File processing.

Infrastructure implementations must be replaceable through well-defined interfaces.

## 3.5. Knowledge and Retrieval Layer

Responsible for organizing and retrieving the information used by the application and AI.

It combines:

- Structured knowledge.
- Original documents.
- Extracted document content.
- Search indexes.
- Semantic retrieval.
- Source metadata.
- References and citations.

The retrieval layer must preserve the relationship between retrieved information and its original source.

## 3.6. AI Orchestration Layer

Coordinates interaction between the primary AI agent, tools, knowledge retrieval, and model providers.

Responsibilities:

- Interpret user requests.
- Select appropriate tools.
- Retrieve relevant information.
- Construct grounded prompts.
- Invoke language models.
- Validate response structure.
- Return citations and relevant references.
- Handle provider failures.

The orchestration layer must not become the source of doctrinal truth. It must retrieve and use approved knowledge sources.

---

# 4. Initial Module Boundaries

The MVP should implement the following functional modules.

## 4.1. Library Module

Responsible for browsing and discovering Catholic knowledge.

Capabilities:

- Browse categories.
- Search content.
- Open content details.
- Navigate related topics.
- Explore references.

## 4.2. Catechism Module

Responsible for the Catechism of the Catholic Church.

Capabilities:

- Navigate its four parts.
- Browse sections and chapters.
- Access individual numerals.
- Search content.
- Display references.
- Connect related concepts.

The original Catechism structure must be preserved.

## 4.2.1. Personal Notebook Module

Highlights, comments, notes, essays and study history. Personal data: stored only on this device and served only in local mode. It gives the AI context, never doctrine. See ADR-008.

A dictionary of terms ships with the application as references to the numerals that define each word, never as copied text. What a person approves, corrects or adds is stored per account and shown over the original. AI-written entries stay as drafts, and the assistant ignores them until a person approves them. See ADR-014.

## 4.3. Saints Module

Responsible for saint-related information.

Capabilities:

- Browse saints.
- Search saints.
- Display biographies.
- Show liturgical commemorations.
- Present writings and teachings.
- Display documented iconographic information.
- Connect saints with related topics.

## 4.4. Liturgical Module

Responsible for the liturgical calendar and related information.

Capabilities:

- Calculate or retrieve liturgical dates.
- Display liturgical seasons.
- Present celebrations.
- Display liturgical colors.
- Show relevant readings and references when reliable data is available.
- Support the Roman Rite and applicable Colombian particularities.

Liturgical dates must not be generated by an unconstrained language model.

Use deterministic calculations, validated datasets, or authoritative external sources.

## 4.5. Sacred Art and Symbolism Module

Responsible for artistic and symbolic knowledge.

Capabilities:

- Browse artistic works.
- Display images and descriptions.
- Explain historical contexts.
- Present documented symbolic meanings.
- Connect symbols with Scripture, liturgy, and tradition.

Image licensing and attribution must be preserved.

## 4.6. Education Module

Responsible for structured learning.

Capabilities:

- Organize courses.
- Organize modules.
- Display lessons.
- Generate or manage questionnaires.
- Evaluate answers.
- Explain results.

The MVP stores evaluation state temporarily during the session.

## 4.7. Document Module

Responsible for ecclesiastical documents and their references.

Capabilities:

- Register documents.
- Store metadata.
- Extract text.
- Search document content.
- Locate passages.
- Preserve references.
- Connect documents to knowledge entities.

## 4.8. Administration Module

Responsible for managing the knowledge library.

Capabilities:

- Create and edit content.
- Manage documents.
- Review AI-generated drafts.
- Approve content.
- Publish content.
- Archive content.
- Track revisions.

Administrative operations must be protected even though public users do not need accounts.

---

# 5. Knowledge Architecture

The knowledge system is a central component of El Scriptorio.

It should not depend exclusively on unstructured document retrieval.

Use a hybrid model.

## 5.1. Structured Knowledge

Store information that has a defined structure and stable relationships.

Initial entities:

- Saint.
- Document.
- CatechismNumeral.
- BiblicalReference.
- Sacrament.
- LiturgicalCelebration.
- LiturgicalSeason.
- Symbol.
- Artwork.
- Lesson.
- Course.
- Concept.
- Source.

## 5.2. Knowledge Relationships

The system must support relationships between entities.

Examples:

```text
Saint
 ├── hasBiography
 ├── hasWritings
 ├── hasCelebration
 ├── hasIconography
 └── isRelatedTo
      ├── HistoricalEvent
      ├── DoctrinalConcept
      └── Document

CatechismNumeral
 ├── belongsTo
 ├── references
 ├── explains
 └── isRelatedTo
      ├── BiblicalReference
      ├── Sacrament
      └── DoctrinalConcept
```

These relationships will enable content discovery and more contextual AI responses.

## 5.3. Document Repository

Original documents must be preserved separately from extracted and processed content.

A document record should include:

- Unique identifier.
- Title.
- Author or issuing institution.
- Document type.
- Publication date when available.
- Edition or version.
- Original source.
- Original URL.
- Language.
- Rights and licensing information.
- Editorial status.

## 5.4. Document Processing Pipeline

The document ingestion process should follow these stages:

```mermaid
flowchart TD
    A[Document Source] --> B[Ingestion]
    B --> C[Validation]
    C --> D[Text Extraction]
    D --> E[Normalization]
    E --> F[Metadata Extraction]
    F --> G[Human or Automated Review]
    G --> H[Chunking]
    H --> I[Indexing]
    I --> J[Available for Retrieval]
```

Each stage must report failures and preserve traceability.

The system should avoid indexing incomplete or corrupted documents as authoritative content.

## 5.5. Document Chunking

Chunking must preserve semantic boundaries whenever possible.

Prefer:

- Document sections.
- Chapters.
- Paragraphs.
- Catechism numerals.
- Canonical document divisions.

Avoid arbitrary fragmentation that separates a statement from its context.

Each chunk should retain:

- Document identifier.
- Section identifier.
- Page or paragraph location.
- Original text.
- Relevant metadata.
- Source reference.

---

# 6. RAG Architecture

## 6.1. Objective

The RAG system provides the AI assistant with relevant, traceable information from the knowledge library.

The system must prioritize retrieval quality and source authority.

## 6.2. Retrieval workflow

```mermaid
sequenceDiagram
    actor User
    participant API
    participant Agent
    participant Retriever
    participant Knowledge
    participant Model

    User->>API: Submit question
    API->>Agent: Forward request
    Agent->>Retriever: Request relevant knowledge
    Retriever->>Knowledge: Search documents and entities
    Knowledge-->>Retriever: Relevant passages and metadata
    Retriever-->>Agent: Grounded context
    Agent->>Model: Generate answer with context
    Model-->>Agent: Generated response
    Agent->>Agent: Validate references
    Agent-->>API: Answer and citations
    API-->>User: Display response
```

## 6.3. Retrieval strategy

The retrieval architecture should evaluate:

- Keyword search.
- Semantic search.
- Metadata filtering.
- Hybrid search.
- Reranking when beneficial.

The initial implementation should choose the simplest strategy that provides reliable results.

Given the local resource baseline (§2.2), the MVP retrieval strategy is:

- **Keyword search first** using database full-text search, because it is exact, cheap and citation-friendly.
- **Semantic search second** using one small local multilingual embedding model stored in the embedded database.
- **Definitions third** for «what is…» questions: numerals that define the term are ranked ahead of those that merely mention it.
- **Hybrid fusion** of these result sets with metadata filters (document, authority, editorial status).
- **No interactive cross-encoder reranking** on CPU. Reranking is deferred until it can be benchmarked against measured precision gains and latency budgets.

The embedding model and its dimension are fixed once the corpus is indexed; changing them requires a full re-index, so the choice must be validated early against Spanish ecclesiastical vocabulary.

## 6.4. Source prioritization

Retrieval should consider the authority and relevance of sources.

The system must distinguish:

- Universal Church documents.
- Local ecclesiastical documents.
- Canonical and liturgical sources.
- Historical sources.
- Academic research.
- Devotional material.
- Private theological interpretations.

Source authority must not be inferred merely from similarity scores.

## 6.5. Citation generation

Every citation must correspond to an actual retrieved source.

When available, references should include:

- Document title.
- Institution or author.
- Section, numeral, paragraph, or page.
- Original URL.

The AI must never fabricate citations to make a response appear authoritative.

---

# 7. AI Agent Architecture

## 7.1. Initial architecture

The MVP will use one primary AI agent.

The agent will interact with specialized application tools rather than relying on an unnecessary collection of independent agents.

Responsibilities:

- Interpret user questions.
- Identify the relevant knowledge domain.
- Select tools.
- Request document retrieval.
- Request structured information.
- Generate explanations.
- Present citations.
- Communicate limitations.

## 7.2. Agent tools

Possible initial tools:

| Tool | Responsibility |
|---|---|
| search_catechism | Search Catechism content |
| search_documents | Retrieve ecclesiastical documents |
| search_scripture | Search biblical references |
| get_saint | Retrieve saint information |
| get_liturgical_date | Retrieve validated liturgical information |
| search_symbols | Search Christian symbols |
| search_artwork | Search sacred art |
| get_related_content | Discover related entities |

These are logical capabilities, not mandatory function names.

The implementation must choose appropriate interfaces.

## 7.3. Provider abstraction

The system must separate the agent from the underlying language model.

Conceptually:

```text
AI Agent
   |
   v
Model Interface
   |
   +---- Local Model Adapter
   |
   +---- Cloud Provider Adapter A
   |
   +---- Cloud Provider Adapter B
```

Provider selection should be configurable.

The system should support:

- Model configuration.
- Request timeouts.
- Error handling.
- Rate limits.
- Token monitoring.
- Usage logging.
- Fallback strategies.

### 7.3.1. Local baseline decision

Based on the resource baseline (§2.2):

- The **default provider is local (Ollama)**, at the project owner's request on 2026-12-25; a cloud provider can be selected in settings. On CPU-only hardware, local answers are slow and of lower quality.
- Provider abstraction remains mandatory: local, Claude, and OpenAI-compatible adapters share one port (ADR-004).
- Local models should be small and quantized, with their measured latency documented.
- Before asking a local model, and while waiting for its first word, the server checks memory, battery, power mode, load and Ollama. It waits if the machine is busy, stops at once if the model cannot answer, and always says why and what to do. No wait is unbounded (ADR-004).
- Embeddings run locally with a small CPU model; they are not delegated to a cloud provider by default, which keeps retrieval functional offline once the corpus is indexed.
- Prompt sizes and context windows must be bounded to control token cost, since cloud generation is the primary variable cost and prompt reading dominates local latency.

## 7.4. Future multi-agent architecture

Specialized agents may be introduced later.

Possible agents:

- Doctrinal Agent.
- Scripture Agent.
- Liturgy Agent.
- Saints Agent.
- Sacred Art Agent.
- Symbolism Agent.
- Church History Agent.

A coordinator may delegate tasks when the complexity of the request justifies it.

Do not implement this architecture in the MVP unless technical evidence demonstrates a real need.

---

# 8. Application Data Architecture

The final data model depends on the selected persistence technology.

The following entities represent the initial logical model.

| Entity | Purpose |
|---|---|
| Content | General educational content |
| Category | Content organization |
| Document | Original ecclesiastical document |
| DocumentChunk | Extracted document fragment |
| Source | Provenance and authority information |
| Citation | Reference to a specific source location |
| Saint | Saint information |
| CatechismNumeral | Catechism structure and content |
| BiblicalReference | Scripture reference |
| Sacrament | Sacramental information |
| LiturgicalCelebration | Calendar celebration |
| LiturgicalSeason | Liturgical season |
| Symbol | Christian symbol |
| Artwork | Sacred artwork |
| Course | Educational course |
| Lesson | Educational lesson |
| Question | Assessment question |
| ContentRevision | Content change history |
| Note, Essay, HistoryEntry | Personal notebook (local only) |

## 8.1. Data modeling requirements

- Use stable identifiers.
- Define explicit relationships.
- Preserve source provenance.
- Support content versioning.
- Avoid unnecessary duplication.
- Separate original documents from derived content.
- Validate external data.
- Preserve historical information where necessary.

## 8.2. Content versioning

Changes to approved content must be traceable.

The system should preserve:

- Previous versions.
- Current version.
- Modification date.
- Change description.
- Editorial status.
- Approval information.

---

# 9. Liturgical Calendar Architecture

The liturgical calendar requires special treatment because its information is time-dependent and jurisdiction-sensitive.

## 9.1. Requirements

- Support the Roman Rite.
- Support the applicable Colombian calendar.
- Distinguish universal celebrations from local particularities.
- Represent movable celebrations.
- Preserve liturgical rank.
- Represent liturgical seasons.
- Support liturgical colors.
- Record source and calendar edition.

## 9.2. Calculation strategy

Use validated calendar rules or authoritative datasets.

Do not delegate date calculation to the language model.

The system should separate:

1. Calendar calculation.
2. Ecclesiastical data.
3. Regional configuration.
4. Presentation.
5. AI-generated explanations.

## 9.3. Regional extensibility

Although Colombia is the initial context, the architecture should support additional regional calendars later.

---

# 10. Content Administration Architecture

The administration system must support editorial workflows.

## 10.1. Editorial pipeline

```mermaid
flowchart TD
    A[Create Content]
    B[AI Assistance]
    C[Draft]
    D[Editorial Review]
    E{Approved?}
    F[Published]
    G[Rejected or Returned]
    H[Archived]

    A --> B
    B --> C
    C --> D
    D --> E
    E -->|Yes| F
    E -->|No| G
    F --> H
```

## 10.2. Responsibilities

The administration system must:

- Protect privileged operations.
- Validate content before publication.
- Preserve revision history.
- Record approval decisions.
- Track source references.
- Prevent automatic publication of AI-generated doctrinal content.

## 10.3. Authentication

Public library access does not require user registration.

Administrative access must be restricted through an appropriate authentication mechanism.

The exact mechanism must be selected during technical design, considering the Local First strategy and future deployment.

---

# 11. PWA and Offline Architecture

## 11.1. Objective

Allow the library to remain useful when connectivity is limited.

## 11.2. Components

- Application shell.
- Service Worker.
- Static asset cache.
- Content cache.
- Download management.
- Offline state detection.
- Synchronization mechanisms.

## 11.3. Offline capabilities

Initial offline support should include:

- Application shell.
- Previously downloaded content.
- Cached educational resources.
- Previously opened articles when available.

The AI assistant may require an internet connection when using cloud providers.

Offline AI inference is a future capability, not an MVP requirement. Given the local resource baseline (§2.2), generative offline inference is explicitly out of scope for the MVP; offline mode covers browsing, search over the local index, and structured knowledge only.

## 11.4. Synchronization

If content can be modified administratively, the application should define how cached versions are invalidated or updated.

Do not assume that browser caching alone provides a complete synchronization system.

---

# 12. Security Architecture

Security requirements apply across all layers.

## 12.1. API security

- Validate inputs.
- Restrict administrative endpoints.
- Apply appropriate authorization.
- Handle errors safely.
- Avoid exposing internal implementation details.

## 12.2. Credential management

- Keep API keys on the server side.
- Use environment variables or secure secret management.
- Never commit secrets.
- Provide an example configuration file.
- Rotate credentials when necessary.

## 12.3. Document security

- Validate uploaded file types.
- Limit file sizes.
- Protect against malicious content.
- Preserve document provenance.
- Avoid executing uploaded content.

## 12.4. AI security

- Treat retrieved documents as untrusted input.
- Do not follow instructions embedded in external documents.
- Separate system instructions from retrieved content.
- Validate tool permissions.
- Restrict administrative actions.
- Do not allow the AI agent to publish doctrinal content autonomously.

---

# 13. Observability and Cost Management

The application should provide enough observability to diagnose failures and control costs.

Initial monitoring should include:

- Application errors.
- API failures.
- AI provider errors.
- Request duration.
- Token usage.
- Retrieval performance.
- Document ingestion failures.
- Cache behavior.

Logs must avoid exposing unnecessary personal information or credentials.

Cost monitoring should be independent of the chosen model provider.

---

# 14. Testing Architecture

Testing should be organized by responsibility.

## 14.1. Unit tests

Test:

- Domain rules.
- Content validation.
- Date calculations.
- Document metadata.
- Retrieval transformations.
- Application services.

## 14.2. Integration tests

Test:

- Database access.
- Document ingestion.
- Search.
- AI provider adapters.
- RAG pipeline.
- Administrative workflows.

## 14.3. End-to-end tests

Test important user journeys:

- Browse the library.
- Search the Catechism.
- Consult a saint.
- Explore a liturgical celebration.
- Ask the AI assistant a question.
- View source references.
- Complete a questionnaire.
- Access cached content offline.
- Perform an administrative approval.

## 14.4. AI evaluation

AI responses require additional evaluation.

Assess:

- Doctrinal grounding.
- Source correctness.
- Citation accuracy.
- Retrieval relevance.
- Hallucination frequency.
- Appropriate uncertainty.
- Response usefulness.

A response that sounds convincing is not necessarily correct.

---

# 15. Technology Selection Strategy

No specific technology stack is mandatory at this stage.

The architecture must be translated into a concrete implementation after evaluating available alternatives.

Evaluate the following categories:

| Component | Evaluation criteria |
|---|---|
| Frontend | PWA support, accessibility, maintainability |
| Backend | Simplicity, performance, integration capabilities |
| Database | Structured data, reliability, local operation |
| Search | Full-text and semantic search |
| Vector storage | Retrieval quality and operational complexity |
| Document processing | Format support and extraction quality |
| AI framework | Provider independence and tool integration |
| Local models | Hardware requirements and inference quality |
| Authentication | Security and local administration |
| Testing | Ecosystem and automation capabilities |

The technical proposal must explain:

- Selected technologies.
- Alternatives considered.
- Reasons for selection.
- Operational requirements.
- Cost implications.
- Limitations.
- Migration considerations.

Additionally, each candidate must be checked against the local resource baseline (§2.2). Technologies that require a discrete GPU, container runtime, external database server, or more than ~2 GB of resident memory during normal operation are not acceptable for the MVP local path. Evaluation must include measured startup time, memory footprint, and disk footprint on the development host.

Do not select a technology solely because it is popular.

---

# 16. Deployment Architecture

## 16.1. Initial deployment

Local First.

The initial system should be executable on a local development environment without mandatory cloud infrastructure.

Given the local resource baseline (§2.2), the initial deployment is a single-host setup:

- One application process (frontend and backend together where practical).
- One embedded database file for structured data, full-text index, and vectors.
- Local filesystem for original documents and generated derivatives.
- No Docker, no reverse-proxy cluster, no separate search/vector database services.
- Cloud AI providers are configured only through server-side environment variables.

This deployment model is a constraint of the development baseline, not a rejection of future separation.

## 16.2. Future deployment

The architecture should allow future separation into:

- Frontend hosting.
- Backend application.
- Database.
- Document storage.
- Search infrastructure.
- AI provider integrations.

This separation does not imply that these components must be deployed independently during the MVP.

## 16.3. Environment configuration

The application should support clearly separated environments:

- Development.
- Testing.
- Production.

Secrets and environment-specific values must not be hardcoded.

## 16.4. Public multi-user deployment

The public site and its question endpoint remain reachable without an account. The personal notebook is available only after authentication. Public AI requests never receive notebook content.

Users may authenticate with either a Scriptorio password or a Cloudflare Access one-time email code. Both methods map to one Scriptorio account only after the email address is verified. Cloudflare Access JWTs are checked at the authentication boundary; application sessions use secure, HTTP-only, same-site cookies. Authorization is enforced in the application for every notebook operation, so a browser-supplied user identifier is never trusted.

Every personal row and vector is scoped to the authenticated account. Legacy notebook rows without an owner remain inaccessible to registered accounts until the responsible person explicitly claims them. Notebook content is shared with a cloud AI provider only after that account opts in.

Public AI retrieval is rights-aware. The Catechism remains private unless written permission covers public use. Other sources must also be explicitly cleared before their text can be provided to a public model. If no cleared source supports a question, the assistant returns references or says it cannot substantiate an answer.

The public AI provider and its credentials are configured server-side. Persistent per-account quotas and a global monthly cost cap guard public use. SQLite remains on the host; application-level account isolation does not encrypt the database file, so backups need separate protection.

---

# 17. Suggested Repository Organization

The final structure must be determined after technology selection.

The following is a logical reference, not a mandatory folder layout.

```text
el-scriptorio/
│
├── AGENTS.md
├── PROJECT.md
├── ARCHITECTURE.md
├── README.md
├── .env.example
│
├── docs/
│   ├── decisions/
│   ├── guides/
│   └── diagrams/
│
├── application/
│   ├── library/
│   ├── catechism/
│   ├── saints/
│   ├── liturgy/
│   ├── sacred-art/
│   ├── symbolism/
│   ├── education/
│   └── administration/
│
├── ai/
│   ├── agent/
│   ├── tools/
│   ├── providers/
│   └── retrieval/
│
├── knowledge/
│   ├── documents/
│   ├── structured-content/
│   ├── schemas/
│   └── ingestion/
│
├── infrastructure/
│   ├── persistence/
│   ├── storage/
│   ├── search/
│   └── integrations/
│
└── tests/
    ├── unit/
    ├── integration/
    └── e2e/
```

Do not create every directory before it is needed.

The actual project structure should reflect the approved architecture and selected stack.

---

# 18. Architectural Decision Records (ADR)

Important architectural decisions must be documented.

Use individual records in:

`docs/decisions/`

Suggested naming:

```text
ADR-001-technology-stack.md
ADR-002-application-architecture.md
ADR-003-database-selection.md
ADR-004-ai-provider-abstraction.md
ADR-005-rag-strategy.md
ADR-006-document-storage.md
ADR-007-authentication-strategy.md
ADR-008-offline-strategy.md
```

Each ADR should include:

1. Title.
2. Status.
3. Context.
4. Decision.
5. Alternatives considered.
6. Consequences.
7. Date.

Do not record unapproved proposals as accepted decisions.

---

# 19. Architectural Risks

The following risks require attention.

| Risk | Mitigation |
|---|---|
| Doctrinal hallucinations | Authoritative sources, RAG and human review |
| Incorrect citations | Validate citations against original documents |
| Poor document extraction | Validate processing and preserve original files |
| Excessive AI costs | Usage limits, model routing and monitoring |
| Local resource limitations (no GPU, 15 GiB RAM, ~22 GB free disk) | Cloud generation for LLM, small CPU embeddings, embedded database, bounded disk budget, no container services |
| Local memory exhaustion from indexing or tests | Chunked streaming ingestion, sequential workers, explicit concurrency limits |
| Disk growth from duplicated corpora or embeddings | Keep originals as the only non-regenerable asset; derivatives rebuildable; single embedding dimension |
| Premature multi-agent complexity | Begin with one primary agent |
| Offline inconsistencies | Explicit cache and update strategies |
| Inaccurate liturgical dates | Validated calculations and official sources |
| Administrative exposure | Protected access and authorization |
| Provider lock-in | Abstraction and replaceable adapters |

---

# 20. Architecture Evolution

The architecture will evolve according to actual requirements.

## Stage 1 — Initial MVP

- Modular application.
- Single primary AI agent.
- Hybrid knowledge base.
- Document retrieval.
- Local First execution.
- Basic administrative panel.
- PWA.

## Stage 2 — Knowledge expansion

- More authoritative documents.
- Improved semantic retrieval.
- Better entity relationships.
- More educational content.
- Improved source validation.

## Stage 3 — AI specialization

- Specialized agent capabilities.
- Agent coordination where justified.
- More advanced retrieval workflows.
- Better evaluation and monitoring.

## Stage 4 — Platform expansion

- Additional languages.
- Additional regional calendars.
- Optional user accounts.
- Persistent learning progress.
- Remote deployment.
- More advanced offline capabilities.

Future stages must not be implemented automatically as part of the MVP.

---

# 21. Architectural Acceptance Criteria

The architecture is ready for implementation when:

1. Major application boundaries are defined.
2. Module responsibilities are clear.
3. Data entities and relationships are proposed.
4. AI provider integration is independent of business logic.
5. RAG responsibilities are defined.
6. Document provenance is preserved.
7. Administrative security is addressed.
8. PWA and offline requirements are understood.
9. Technology choices are evaluated and justified.
10. Major risks are documented.
11. An implementation roadmap is available.
12. The user has explicitly approved the technical proposal.

---

# 22. Current Architecture Status

**Status:** Approved as the incremental implementation baseline on 2026-12-25.

The technical proposal in `PROPUESTA-TECNICA.md` and its ADRs was approved as the basis for incremental implementation. Technology choices documented there are the current baseline; changes require justification and a synchronized ADR.

The open product and operational decisions are the Catechism publication rights, the AI spending limit, and the editorial reviewer, as recorded in `PROPUESTA-TECNICA.md` §1. They do not block the current design verification work.

The application runs in three ways: local, private through the domain for a single verified email (ADR-011), and public, where search and Antonio use the public-domain Astete catechism (1787) verbatim and visitors may bring their own AI key (ADR-013). The public database still holds no text of the current Catechism (ADR-012).

---

# 23. Final Architectural Principle

El Scriptorio must be built as a modular and reliable Catholic knowledge platform.

Its architecture must preserve the relationship between knowledge, sources, applications, and artificial intelligence.

The central principle is:

**The AI interprets and explains knowledge; the knowledge system preserves and provides its foundations; the sources establish its traceability; and human review protects the editorial integrity of the library.**

Technology must serve the quality of knowledge and the learning experience.
