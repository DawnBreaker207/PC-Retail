# PC-Retail

Hệ thống thương mại điện tử bán lẻ PC & linh kiện theo kiến trúc **Microservices** (Java 25 / Go / Angular 22), gồm luồng mua hàng trọn gói, **PC Builder** kiểm tra tương thích linh kiện, và cổng quản trị vận hành (tồn kho, đơn hàng, bảo hành & đổi trả/RMA).

## Kiến trúc tổng quan

| Layer | Công nghệ | Thành phần chính |
|---|---|---|
| **Backend (Java 25)** | Spring Boot 4 · Virtual Threads · Flyway · PostgreSQL | `dawn-common`, `dawn-auth`, `dawn-user`, `dawn-catalog`, `dawn-inventory`, `dawn-order`, `dawn-payment`, `dawn-ai` |
| **Backend (Go)** | Go 1.24 · Redis/Valkey · Kafka | `dawn-gateway` (Zero-Trust API Gateway, JWT, rate limit), `dawn-notification` |
| **Frontend** | Angular 22 standalone · NgRx Signals · Spartan NG · Tailwind CSS v4 · SSR | Storefront, PC Builder, Cart/Checkout, Tra cứu đơn/bảo hành, Shipper Portal, Admin Console |
| **Infra & Observability** | Docker · Kubernetes (k3d) · Traefik · Prometheus · Grafana · Loki | `infra/services/*.yaml`, `infra/datastores/*.yaml`, `infra/ingress.yaml`, `infra/hpa.yaml` |

## Tài liệu định tuyến (cho Dev & AI Agent)

1. `AGENTS.md` → thứ tự đọc bắt buộc.
2. `docs/PRODUCT.md` → phạm vi Lõi / Mở rộng / Tạm ngừng (`PAUSED`).
3. `docs/AGENTS.md` → 15 luật kiến trúc bất biến.
4. `docs/INDEX.md` → bản đồ tài liệu (`docs/rules/*`, `docs/business/*`, `docs/core/*`, `docs/security/*`).

## Lệnh kiểm tra nhanh

### Backend (Java)
```powershell
cd backend
.\mvnw.cmd -f pom.xml compile checkstyle:check -q
.\mvnw.cmd -f dawn-<service>\pom.xml test -q -Dtest=ArchitectureTest
```
- **ArchUnit 1.4.1** (Java 25): 7/7 service Java.
- **Checkstyle** (`failOnViolation=true`): `AvoidInlineFQCN`, `ForbidSuppressWarnings`, `ForbidSuppressionComments`.
- **JaCoCo (`0.8.13`)**: xuất báo cáo `target/site/jacoco/jacoco.xml` cho SonarQube (`backend/sonar-project.properties`).

### Backend (Go)
```powershell
cd backend\dawn-gateway; go test ./...
cd backend\dawn-notification; go test ./...
```

### Frontend
```powershell
cd frontend
npx.cmd eslint "src/app/**/*.ts" "src/app/**/*.html"
npx.cmd tsc --noEmit -p tsconfig.app.json
npx.cmd ng build
```
