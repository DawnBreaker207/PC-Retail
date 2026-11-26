# AGENTS.md — Microservices Architectural Constitution & Inviolable Rules

This document establishes the mandatory, inviolable architectural rules for the **PC-Retail** distributed microservices platform. 

Every AI Agent (Antigravity, OpenCode, Claude, etc.) and human software engineer working on this repository **MUST STRICTLY ENFORCE** these rules without exception.

---

## ⛔ INVIOLABLE ARCHITECTURAL PROHIBITIONS & MANDATES

### 1. Database Isolation (Logical Database-Per-Service on Shared Server)
* **ARCHITECTURE PRINCIPLE**:
  - **Physical Deployment**: To optimize memory, CPU, and storage overhead on development and Kubernetes clusters, the datastore layer runs as a **Single PostgreSQL Server / Cluster** (1 physical instance / 1 pod at `postgres:5432`).
  - **Logical Isolation**: Within this single database server, each microservice exclusively connects to its own **dedicated logical database** (`dawn_auth_db`, `dawn_user_db`, `dawn_catalog_db`, `dawn_order_db`, `dawn_inventory_db`, `dawn_payment_db`, `dawn_notification_db`, `dawn_ai_db`).
  - At the PostgreSQL connection protocol level, cross-database queries are strictly impossible; services are completely blind to each other's datastores.
* **PROHIBITED**:
  - NEVER execute cross-service SQL queries (`SELECT`, `JOIN`, `UPDATE`, `DELETE`) against tables, views, or schemas owned by another microservice.
  - NEVER configure multiple microservices to point to the same database name in their JDBC connection string.
  - NEVER access another service's database directly via shared JDBC datasources, cross-database links (`dblink`), or foreign data wrappers (`postgres_fdw`).
  - NEVER rely on another service's migration script to create shared infrastructure tables (e.g., `outbox_events`, `audit_logs`).
* **MANDATORY**:
  - Every microservice exclusively owns its dedicated database and migration scripts (`db/migration`).
  - Every microservice database MUST independently include its own schema for technical infrastructure tables: `outbox_events`, `audit_logs`, and `dead_letter_records`.
  - All cross-service data retrieval MUST go through official synchronous API contracts (REST/gRPC) or asynchronous event streams (Kafka).
  - For analytics, recommendations, or search projections (`dawn-ai`), services MUST subscribe to domain events and project autonomous Read-Models within their own dedicated database.

---

### 2. Asynchronous Event Processing (Event-Carried State Transfer)
* **PROHIBITED**:
  - NEVER make synchronous HTTP, Feign, or gRPC calls back to the producer or upstream services inside a message consumer (`@KafkaListener`, RabbitMQ, SQS).
  - NEVER rely on external network calls or database lookups into foreign tables to fetch missing context during event consumption.
* **MANDATORY**:
  - Domain event payloads MUST be self-contained (Event-Carried State Transfer), containing all necessary attributes required by consumers to execute their business logic autonomously.
  - If required data is missing from the event payload, the producer MUST enrich the event schema before publishing.
  - Example: `OrderCreatedEvent` MUST carry full order lines (`List<OrderItemLine>` with `skuId`, `quantity`) and customer email/phone so downstream consumers (`dawn-inventory`, `dawn-notification`) execute autonomously without querying `dawn-order` tables or resorting to dummy fallback emails.

---

### 3. Transaction Boundary & Remote I/O Separation
* **PROHIBITED**:
  - NEVER execute remote network calls, OpenFeign HTTP requests, third-party payment requests, email/SMS delivery, or message publishing inside an active database transaction (`@Transactional`).
  - NEVER mix synchronous remote mutations and asynchronous event publishing for the same domain operation (e.g., calling Feign to reserve stock synchronously inside `@Transactional` while also publishing an event to reserve stock via Kafka).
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
  - NEVER use volatile in-memory collections (e.g., `ConcurrentHashMap`, Java sets in RAM) as an idempotency cache; they vanish on pod restart and fail across multiple replicas.
* **MANDATORY**:
  - Every message consumer MUST implement an idempotency check backed by durable storage (e.g., `processed_events` table or Redis distributed key with TTL) keyed by a unique `eventId` or `entityId + state`.
  - Duplicate messages MUST be safely acknowledged and ignored without triggering duplicate side effects.

---

### 6. Distributed Cache & Cluster Safety (Hash Tagging)
* **PROHIBITED**:
  - NEVER execute multi-key commands or Lua scripts across arbitrarily formatted keys in distributed cache clusters (Redis/Valkey).
* **MANDATORY**:
  - Multi-key operations MUST ensure all participating keys hash to the same cluster slot by using `{hashTag}` notation (e.g., `"{warehouse:" + warehouseId + "}:" + skuId`, or `"{order:" + orderId + "}:voucher:" + code`).
  - If keys cannot share a hash slot, the operation MUST be decomposed into atomic single-key commands instead of a multi-key Lua script to prevent `CROSSSLOT` cluster failures.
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
  - NEVER use `synchronized` blocks or blocking synchronized methods on execution paths running on Java 25 Virtual Threads (`spring.threads.virtual.enabled: true`).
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

### 13. Observability & Distributed Tracing
* **PROHIBITED**:
  - NEVER emit log lines without a correlation context (traceId, serviceId) in concurrent or multi-service request paths.
  - NEVER drop the trace context when crossing thread boundaries (e.g., `CompletableFuture`, virtual thread handoff, Kafka consumer dispatch).
* **MANDATORY**:
  - Every service MUST propagate W3C Trace Context (`traceparent` header) on all outbound HTTP calls and inject `traceId` / `spanId` into Kafka message headers.
  - MDC MUST include `traceId`, `spanId`, `serviceId`, and `userId` (when available) on every structured log line.
  - Log output MUST be structured JSON in production (`spring.profiles.active=prod`) to enable log aggregation and alerting.
  - Micrometer metrics MUST be exposed via `/actuator/prometheus` for Prometheus scraping; `/actuator/health/liveness` and `/actuator/health/readiness` MUST be configured and distinct.

---

### 14. Circuit Breaker & Resilience Bulkhead
* **PROHIBITED**:
  - NEVER make an outbound synchronous Feign/HTTP call without a Resilience4j Circuit Breaker and Timeout configured.
  - NEVER implement a fallback that silently swallows failures for financial or inventory mutations — a failed reserve, debit, or refund MUST surface as an explicit error, not a silent no-op.
* **MANDATORY**:
  - Every `@FeignClient` MUST declare a `fallback` (or `fallbackFactory`) that marks all requested resources as failed (not silently empty), enabling upstream callers to compensate.
  - Circuit Breaker configuration MUST define: `slidingWindowSize`, `failureRateThreshold`, `waitDurationInOpenState`, and `timeoutDuration`.
  - Bulkhead (thread pool or semaphore) MUST isolate each downstream dependency to prevent cascading exhaustion.

---

### 15. Kafka Producer Reliability
* **PROHIBITED**:
  - NEVER configure a Kafka producer with `acks=0` or `acks=1` for business-critical events (order, payment, inventory).
  - NEVER publish Kafka events directly inside a `@Transactional` method (covered by Rule 3); always use the Transactional Outbox Pattern.
* **MANDATORY**:
  - All Kafka producers MUST be configured with `acks=all`, `enable.idempotence=true`, and `retries` ≥ 3 to guarantee at-least-once delivery at the broker level.
  - Producers MUST set `max.in.flight.requests.per.connection=5` (safe with idempotence enabled) and `delivery.timeout.ms` appropriate to SLA.
  - Each service's outbox poller MUST implement exponential backoff and route failed events to `dead_letter_records` after `max_attempts` is exceeded.

---

## 🔍 Pre-Commit Verification Checklist for Agents

Before committing or approving any code changes, verify:

**Rule 1 — Database Isolation**
- [ ] No cross-service SQL queries in any repository, adapter, or DAO.
- [ ] `DB_URL` points to `dawn_<svc>_db` (not a shared database). Note: local dev `.env` files use `demo` as a convenience shortcut — this is acceptable for local development only; Docker/K8s environments MUST use the correct per-service database name.
- [ ] Every service database migration includes its own independent `outbox_events`, `audit_logs`, and `dead_letter_records` tables.

**Rule 2 — Event-Carried State Transfer**
- [ ] Domain events are self-contained; no consumer queries upstream DB or calls Feign to fetch missing context.

**Rule 3 — Transaction Boundary**
- [ ] No Feign or HTTP client invocations inside Kafka `@KafkaListener` methods.
- [ ] No remote network calls inside `@Transactional` methods (transactions strictly under 50ms).

**Rule 5 — Idempotency**
- [ ] All message consumers implement durable idempotency checks (database table or Redis; no volatile in-memory RAM maps).

**Rule 6 — Cache Safety**
- [ ] All Redis multi-key operations utilize `{hashTag}` notation or single-key commands.

**Rule 9 — Virtual Threads**
- [ ] No `synchronized` blocks wrapping I/O calls (Virtual Thread carrier pinning safety).

**Rule 10 — Zero-Trust**
- [ ] All sensitive identity headers (`X-User-Id`, `X-User-Role`, `X-User-Email`) are stripped at the API Gateway for external requests.

**Rule 13 — Observability**
- [ ] Every outbound HTTP call propagates W3C `traceparent` header.
- [ ] Kafka messages carry `traceId` in message headers.
- [ ] MDC context includes `traceId`, `serviceId` on all log lines.

**Rule 14 — Circuit Breaker**
- [ ] Every `@FeignClient` has a configured `fallback` or `fallbackFactory` that explicitly fails (not silently returns empty) for financial/inventory mutations.

**Rule 15 — Kafka Producer**
- [ ] Kafka producer config: `acks=all`, `enable.idempotence=true`, `retries ≥ 3`.

**Build**
- [ ] Clean build and test execution: `mvn test-compile && mvn test`.
