# PC-Retail — Vận hành & Triển khai

> Môi trường: **k3d / k3s** trên Windows + Docker Desktop + WSL2  
> Ngày cập nhật: 2026-11-18

---

## Mục lục

1. [Service Map](#service-map)
2. [Cluster Lifecycle](#cluster-lifecycle)
3. [Deploying Changes](#deploying-changes)
4. [Database Ops](#database-ops)
5. [Running Tests](#running-tests)
6. [Troubleshooting](#troubleshooting)
7. [Architecture Rules (Tóm tắt)](#architecture-rules)

---

## Service Map

| Service | Port nội bộ | Database | Ghi chú |
|---|---|---|---|
| dawn-gateway | 8080 (NodePort 30080) | — | API proxy + JWT strip |
| dawn-auth | 8085 | dawn_auth_db | JWT RS256, OTP, password reset |
| dawn-user | 8086 | dawn_user_db | Profile, wishlist, address |
| dawn-order | 8081 | dawn_order_db | Orders, cart, checkout, SAGA, **customer notifications** |
| dawn-catalog | 8084 | dawn_catalog_db | Products, categories, search, builder |
| dawn-inventory | 8082 | dawn_inventory_db | Stock, reservations, transactions |
| dawn-payment | 8083 | dawn_payment_db | Payment, refund, tax, installment |
| dawn-notification | 8090 | dawn_notification_db | Email/SMS delivery, **admin notification history** |
| dawn-ai | 8087 | dawn_ai_db | Recommendations, AI features |
| dawn-frontend | 4000 | — | Next.js SPA |
| postgres | 5432 | — | PostgreSQL 17 — logical DB per service |
| kafka | 9092 | — | Async event bus |
| valkey | 6379 | — | Redis-compatible cache |

> **Lưu ý gateway routing:** `NOTIFICATION_SERVICE_URL` trong `infra/services/gateway.yaml`
> phải trỏ `http://dawn-order:8081` (không phải dawn-notification) vì customer
> notification endpoint (`GET /api/v1/notifications`) nằm trong dawn-order.
> Admin endpoint (`/notifications/history`, `/stats`) mới dùng dawn-notification.

---

## Cluster Lifecycle

### Yêu cầu

- Docker Desktop (đang chạy)
- WSL2 với `k3d`, `kubectl` đã cài trong WSL
- Cluster tên `pc-retail` đã được tạo sẵn

### Start / Stop

> **Tất cả lệnh `kubectl` / `k3d` phải chạy trong WSL, không phải PowerShell trực tiếp.**

```bash
# Khởi động cluster (đã tắt trước đó)
wsl k3d cluster start pc-retail

# Dừng cluster (giữ nguyên data)
wsl k3d cluster stop pc-retail

# Kiểm tra trạng thái pods
wsl kubectl get pods -n pc-retail

# Theo dõi realtime
wsl kubectl get pods -n pc-retail --watch
```

> Sau `cluster start`, các pod mất **2–5 phút** để sẵn sàng (startupProbe cấu hình
> `failureThreshold: 90`). Chờ tất cả hiển thị `1/1 Running` trước khi chạy test.

### Port Access từ Windows

Cluster chỉ expose duy nhất port **8080** qua docker-proxy (NodePort 30080 → 8080).
Frontend và các service khác cần port-forward riêng qua WSL.

```bash
# Kiểm tra gateway phản hồi
curl http://localhost:8080/actuator/health

# Port-forward frontend (mở thêm terminal WSL)
wsl kubectl port-forward --address 0.0.0.0 svc/dawn-frontend 4200:4000 -n pc-retail

# Port-forward postgres (pgAdmin / DBeaver)
wsl kubectl port-forward svc/postgres 5433:5432 -n pc-retail

# Port-forward kafka (Kafka UI)
wsl kubectl port-forward svc/kafka 29092:9092 -n pc-retail
```

> **Port-forward hay bị drop.** Nếu test báo *"socket hang up"*, restart lại:
> `wsl pkill -f port-forward && wsl kubectl port-forward ...`

---

## Deploying Changes

### Rebuild một service

```bash
# 1. Build JAR (bỏ qua test)
cd d:\Code\PC-Retail\backend
mvn package -pl dawn-order -am -DskipTests -q

# 2. Build Docker image
docker build -t dawn-order:local d:\Code\PC-Retail\backend\dawn-order\

# 3. Import vào k3d cluster
wsl k3d image import dawn-order:local -c pc-retail

# 4. Restart deployment để pull image mới
wsl kubectl rollout restart deployment/dawn-order -n pc-retail

# 5. Theo dõi rollout
wsl kubectl rollout status deployment/dawn-order -n pc-retail
```

### Rebuild khi sửa dawn-common

`dawn-common` là shared library. Khi sửa, **phải rebuild cả common lẫn service phụ thuộc**.

```bash
# Rebuild common + order cùng lúc
mvn clean package -pl dawn-common,dawn-order -am -DskipTests -q

# Rebuild tất cả services (nếu sửa event schema)
mvn clean package -DskipTests -q
```

> **Cảnh báo:** Java records có canonical constructor khớp với số tham số. Khi thêm field
> vào `OrderCreatedEvent` (record), service nào dùng image cũ sẽ bị `NoSuchMethodError`
> lúc runtime. Giải pháp: thêm overload `@Deprecated` cho backward compat, rồi rebuild
> + reimport tất cả service dùng event đó.

### Apply infra changes (YAML)

Sửa file `infra/services/*.yaml` hoặc `infra/01-configmap.yaml` chỉ cần apply, không rebuild image.

```bash
# Apply 1 service
wsl kubectl apply -f /mnt/d/Code/PC-Retail/infra/services/gateway.yaml -n pc-retail

# Apply toàn bộ infra (cẩn thận!)
wsl kubectl apply -f /mnt/d/Code/PC-Retail/infra/ -n pc-retail --recursive

# Apply configmap rồi restart service để load giá trị mới
wsl kubectl apply -f /mnt/d/Code/PC-Retail/infra/01-configmap.yaml -n pc-retail
wsl kubectl rollout restart deployment/dawn-order -n pc-retail
```

---

## Database Ops

### Migrations (Flyway)

Mỗi service có migration riêng trong `src/main/resources/db/migration/`.
Flyway table được đặt tên per-service (`flyway_schema_history_order`,
`flyway_schema_history_notification`, ...) để tránh xung đột.

```bash
# Kiểm tra migration status qua pod logs
wsl kubectl logs deployment/dawn-order -n pc-retail | grep -i flyway

# Force repair nếu flyway bị checksums mismatch
# Thêm env var vào deployment YAML:
# SPRING_FLYWAY_REPAIR_ON_MIGRATE: "true"
```

> **Lỗi "relation does not exist" lúc startup** nghĩa là migration V2 (infra tables)
> chưa chạy. Mỗi service DB phải có 3 infra tables: `outbox_events`, `audit_logs`,
> `dead_letter_records`.

### Emergency SQL trực tiếp

```bash
# Exec vào postgres pod
wsl kubectl exec -it postgres-0 -n pc-retail -- psql -U admin -d dawn_notification_db

# Liệt kê databases
wsl kubectl exec -it postgres-0 -n pc-retail -- psql -U admin -c "\l"

# Chạy SQL inline
wsl kubectl exec -it postgres-0 -n pc-retail -- \
  psql -U admin -d dawn_order_db -c "SELECT count(*) FROM orders;"
```

---

## Running Tests

### API Tests (Playwright headless)

Từ thư mục `frontend/`. Cluster phải đang chạy và gateway phản hồi trên port 8080.

**Trạng thái hiện tại (2026-11-17): 41/41 API tests pass.**

| File | Số tests |
|---|---|
| flows.api.spec.ts | 4 |
| func.api.spec.ts | 10 |
| nonfunc.api.spec.ts | 5 |
| risk.api.spec.ts | 5 |
| sec.api.spec.ts | 8 |
| uat.api.spec.ts | 9 |

```powershell
# Windows PowerShell, từ frontend/
cd d:\Code\PC-Retail\frontend
$env:E2E_BASE_URL = "http://localhost:8080/api/v1"

# Chạy tất cả API tests
npx playwright test tests/e2e/flows.api.spec.ts tests/e2e/func.api.spec.ts `
  tests/e2e/nonfunc.api.spec.ts tests/e2e/risk.api.spec.ts `
  tests/e2e/sec.api.spec.ts tests/e2e/uat.api.spec.ts --reporter=line

# Chạy 1 file cụ thể
npx playwright test tests/e2e/func.api.spec.ts --reporter=line

# Chạy 1 test case cụ thể
npx playwright test -g "FUNC notifications" --reporter=line

# Mở HTML report
npx playwright show-report
```

> **1 test flaky (NONFUNC race):** đây là race condition có chủ đích trong test —
> pass on retry, không cần sửa.

### UI Tests (Playwright headed + slowmo)

UI tests cần frontend accessible. Hiện tại cần port-forward riêng.

```powershell
# Terminal WSL riêng: port-forward frontend
wsl kubectl port-forward --address 0.0.0.0 svc/dawn-frontend 4200:4000 -n pc-retail

# Chạy UI tests với slowmo 800ms (để quan sát)
$env:E2E_UI_URL = "http://localhost:4200"
$env:PW_SLOWMO = "800"
npx playwright test tests/e2e/ui.flows.spec.ts --headed

# Headless không slowmo
$env:PW_HEADLESS = "1"
$env:PW_SLOWMO = "0"
npx playwright test tests/e2e/ui.smoke.spec.ts
```

> Env vars mặc định:
> - API tests đọc `process.env.E2E_BASE_URL || 'http://localhost:8080/api/v1'`
> - UI tests đọc `process.env.E2E_UI_URL || 'http://localhost:4200'`

---

## Troubleshooting

### Bảng lỗi thường gặp

| Triệu chứng | Nguyên nhân | Fix |
|---|---|---|
| `NoSuchMethodError: OrderCreatedEvent.<init>` | Service dùng image cũ, compile với version dawn-common khác | Rebuild dawn-common + service bị lỗi, reimport image, restart |
| `GET /api/v1/notifications → 500` | `NOTIFICATION_SERVICE_URL` trong gateway.yaml trỏ sai (dawn-notification thay vì dawn-order) | Sửa gateway.yaml: `value: http://dawn-order:8081`, apply + restart gateway |
| dawn-notification CrashLoopBackOff (OOMKilled Metaspace) | `JAVA_TOOL_OPTIONS` từ configmap set `MaxMetaspaceSize=256m` quá nhỏ | Thêm override trong notification.yaml: `-XX:MaxMetaspaceSize=400m`, tăng memory limit lên 768Mi |
| `relation outbox_events does not exist` | Migration V2 chưa được apply | Exec vào postgres pod, chạy CREATE TABLE manually, insert flyway history entry với version 2 |
| `column "variables" is of type jsonb but expression is of type varchar` | Hibernate gửi String cho JSONB column | `ALTER TABLE notification_records ALTER COLUMN variables TYPE TEXT USING variables::TEXT` |
| Hibernate enum cast error | Hibernate 6 không tự cast String sang Enum trong derived query | Đổi kiểu tham số từ `String` → `NotificationStatus`, bỏ `.name()` ở chỗ gọi |
| Playwright: socket hang up | WSL kubectl port-forward process bị kill | Restart port-forward |
| Test dùng skuId sai | Seed data thay đổi nhưng test hardcode skuId cũ | Kiểm tra skuId thực tế qua `GET /api/v1/inventory?skuId=<id>`, cập nhật test |

### Đọc logs

```bash
# Logs realtime của 1 service
wsl kubectl logs deployment/dawn-order -n pc-retail -f

# 50 dòng cuối + filter lỗi
wsl kubectl logs deployment/dawn-order -n pc-retail --tail=50 | grep -E "ERROR|WARN"

# Logs của pod đã crash (previous container)
wsl kubectl logs <pod-name> -n pc-retail --previous

# Describe pod để xem Events (OOMKilled, ImagePullBackOff...)
wsl kubectl describe pod <pod-name> -n pc-retail

# Logs từ 10 phút trước
wsl kubectl logs deployment/dawn-notification -n pc-retail --since=10m
```

---

## Architecture Rules

Chi tiết đầy đủ trong `AGENTS.md`. Những rule thường vi phạm nhất:

- **Rule 1 — DB Isolation:** Mỗi service chỉ dùng DB của mình (`dawn_<svc>_db`).
  Không JOIN cross-service. Mỗi service DB phải có `outbox_events`, `audit_logs`, `dead_letter_records`.

- **Rule 2 — Self-contained Events:** Kafka event phải mang đủ dữ liệu để consumer
  xử lý độc lập — không được gọi lại upstream service.

- **Rule 3 — Transaction Boundary:** Không gọi HTTP/Feign bên trong `@Transactional`.
  Dùng `AfterCommit.run()` hoặc `@TransactionalEventListener(AFTER_COMMIT)`.

- **Rule 5 — Idempotency:** Mọi Kafka consumer phải có idempotency check bằng DB
  hoặc Redis — không dùng in-memory Map (biến mất khi restart pod).

- **Rule 9 — Virtual Threads:** Không dùng `synchronized` block (Spring Boot bật
  virtual threads). Dùng `ReentrantLock`.

- **Rule 10 — Zero-Trust:** Gateway phải strip các header `X-User-Id`, `X-User-Role`,
  `X-User-Email` từ external request.

- **Rule 15 — Kafka Producer:** `acks=all`, `enable.idempotence=true`, `retries≥3`.
  Không publish trong `@Transactional` — dùng Outbox Pattern.
