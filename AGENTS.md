# AGENTS.md — Microservices Architectural Constitution & Inviolable Rules

This document establishes the mandatory, inviolable architectural rules for the **PC-Retail** distributed microservices platform. 

Every AI Agent (Antigravity, OpenCode, Claude, etc.) and human software engineer working on this repository **MUST STRICTLY ENFORCE** these rules without exception.

---

## ⛔ INVIOLABLE ARCHITECTURAL PROHIBITIONS & MANDATES

### 1. Database Isolation (Database-Per-Service)
* **PROHIBITED**:
  - NEVER execute cross-service SQL queries (`SELECT`, `JOIN`, `UPDATE`, `DELETE`) against tables, views, or schemas owned by another microservice.
  - NEVER access another service's database directly via shared JDBC connections, shared datasources, or cross-database links.
* **MANDATORY**:
  - A microservice exclusively owns its database and schema.
  - All cross-service data retrieval MUST go through official synchronous API contracts (REST/gRPC) or asynchronous event streams (Kafka).
  - For analytics, recommendations, or search projections, services MUST subscribe to domain events and project autonomous Read-Models within their own dedicated schema.

---

### 2. Asynchronous Event Processing (Event-Carried State Transfer)
* **PROHIBITED**:
  - NEVER make synchronous HTTP, Feign, or gRPC calls back to the producer or upstream services inside a message consumer (`@KafkaListener`, RabbitMQ, SQS).
  - NEVER rely on external network calls to fetch missing context during event consumption.
* **MANDATORY**:
  - Domain event payloads MUST be self-contained (Event-Carried State Transfer), containing all necessary attributes required by consumers to execute their business logic autonomously.
  - If required data is missing from the event payload, the producer MUST enrich the event schema before publishing.

---

### 3. Transaction Boundary & Remote I/O Separation
* **PROHIBITED**:
  - NEVER execute remote network calls, OpenFeign HTTP requests, third-party payment requests, email/SMS delivery, or message publishing inside an active database transaction (`@Transactional`).
* **MANDATORY**:
  - Database transactions MUST remain ultra-short (under 50ms) and cover ONLY local database operations.
  - Remote RPCs and Kafka publishing MUST occur AFTER database commit (using Transactional Outbox Pattern or `@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)`).

---

### 4. Distributed Transaction Integrity (Persistent SAGA State)
* **PROHIBITED**:
  - NEVER rely solely on in-memory `try-catch` blocks or volatile thread memory for distributed compensations.
  - NEVER perform a distributed multi-resource action (e.g., external stock reservation + local order creation) without recording persistent state.
* **MANDATORY**:
  - Multi-service workflows MUST be governed by a persistent SAGA State Machine.
  - The SAGA initial state MUST be committed to durable storage BEFORE initiating remote mutations.
  - All compensation logic MUST be backed by a persistent reconciliation job with exponential backoff and dead-letter escalation until acknowledged.

---

### 5. Idempotent Consumer Guarantee
* **PROHIBITED**:
  - NEVER assume Exactly-Once delivery from message brokers. Message delivery is ALWAYS At-Least-Once.
  - NEVER execute non-idempotent business mutations (stock deductions, wallet debits, notification dispatches) without duplicate checking.
* **MANDATORY**:
  - Every message consumer MUST implement an idempotency check (e.g., `processed_events` table or atomic distributed lock) keyed by a unique `eventId` or `entityId + state`.
  - Duplicate messages MUST be safely acknowledged and ignored without triggering duplicate side effects.

---

### 6. Distributed Cache & Cluster Safety (Hash Tagging)
* **PROHIBITED**:
  - NEVER execute multi-key commands or Lua scripts across arbitrarily formatted keys in distributed cache clusters (Redis/Valkey).
* **MANDATORY**:
  - Multi-key operations MUST ensure all participating keys hash to the same cluster slot by using `{hashTag}` notation (e.g., `"{warehouse:" + warehouseId + "}:" + skuId`).
  - Cache MUST serve strictly as an ephemeral acceleration layer; never treat cache as the single source of truth for financial or transactional data.

---

### 7. Synchronous Call Chain Limit
* **PROHIBITED**:
  - NEVER trigger a synchronous RPC call chain exceeding **two (2) consecutive hops** from the incoming client request.
  - NEVER design circular synchronous dependencies between services (A calls B synchronously, B calls A synchronously).
* **MANDATORY**:
  - Decouple deep synchronous dependency chains using local read caches, asynchronous message passing, or event choreography.

---

### 8. Bounded Shared Common Library (Anti-Distributed Monolith)
* **PROHIBITED**:
  - NEVER put domain business entities, business service implementations, or business domain logic into shared libraries (`dawn-common`).
  - NEVER create dependencies in the shared library that force all microservices to recompile or redeploy on isolated business changes.
* **MANDATORY**:
  - Shared common libraries MUST contain ONLY purely generic, domain-agnostic technical utilities (e.g., Result types, error wrappers, JWT verification filters, MDC logging decorators, low-level lock adapters).

---

### 9. Non-Blocking Virtual Thread Concurrency
* **PROHIBITED**:
  - NEVER use `synchronized` blocks or blocking synchronized methods on execution paths running on Java 21 Virtual Threads (`spring.threads.virtual.enabled: true`).
* **MANDATORY**:
  - Use `java.util.concurrent.locks.ReentrantLock` for mutual exclusion to prevent Virtual Thread Carrier Pinning.

---

### 10. Zero-Trust Identity at API Gateway
* **PROHIBITED**:
  - NEVER trust client-supplied user identity headers (`X-User-Id`, `X-User-Role`, `X-User-Email`) originating from external networks.
* **MANDATORY**:
  - The API Gateway MUST unconditionally strip all incoming user identity headers from external requests before forwarding.
  - User identity MUST be derived exclusively from cryptographically verified JWT tokens.

---

### 11. Schema Evolution & Backward Compatibility
* **PROHIBITED**:
  - NEVER rename or delete existing fields in message payloads (Kafka/RabbitMQ) or public REST DTOs without a deprecation lifecycle.
  - NEVER make disruptive changes to event schemas that break older consumers during rolling deployments.
* **MANDATORY**:
  - New fields added to event or DTO schemas MUST be optional or have defined default values (Full Compatibility).
  - Database schema migrations MUST follow the Expand-Contract pattern.

---

### 12. Sensitive Data & PII Protection
* **PROHIBITED**:
  - NEVER log raw credentials, credit card numbers, CVVs, tokens, or Personally Identifiable Information (PII) into application logs.
* **MANDATORY**:
  - All sensitive fields MUST be excluded from `@ToString` or masked via automated logging filters.

---

## 🔍 Pre-Commit Verification Checklist for Agents

Before committing or approving any code changes, verify:
- [ ] No cross-service SQL queries in any repository, adapter, or DAO.
- [ ] No Feign or HTTP client invocations inside Kafka `@KafkaListener` methods.
- [ ] No remote network calls inside `@Transactional` methods.
- [ ] All message consumers implement idempotency checks.
- [ ] All Redis multi-key operations utilize `{hashTag}` notation.
- [ ] No `synchronized` blocks wrapping I/O calls (Virtual Thread safety).
- [ ] All sensitive identity headers are stripped at the API Gateway.
- [ ] Clean build and test execution: `mvn test-compile && mvn test`.
