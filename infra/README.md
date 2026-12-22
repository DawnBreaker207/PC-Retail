# PC Retail — 100% Native Kubernetes Architecture

Hệ thống PC Retail được chuẩn hóa triển khai hoàn toàn 100% trên **Kubernetes** (Namespace `pc-retail`).
Toàn bộ tầng ứng dụng (9 Spring Boot microservices + Angular SSR Frontend) và hạ tầng lưu trữ/messaging (PostgreSQL 17 pgvector, Valkey 8, Kafka KRaft 3.9.0) đều chạy native trong cụm K8s, không phụ thuộc Docker Compose hay `host.docker.internal`.

---

## 1. Kiến trúc hệ thống trong K8s

```
                      [Browser / Client]
                              │
                    HTTP (Port 80 / 443)
                              ▼
            ┌────────────────────────────────────┐
            │   Nginx Ingress (dawn.local)       │
            └─────────┬────────────────┬─────────┘
        Path: /       │                │ Path: /api
                      ▼                ▼
            ┌──────────────────┐  ┌──────────────────┐
            │  dawn-frontend   │  │   dawn-gateway   │
            │   (Port 4000)    │  │   (Port 8080)    │
            └──────────────────┘  └────────┬─────────┘
                                           │
                       Internal K8s DNS    ▼
                 ┌──────────────────────────────────────┐
                 │ 8 Microservices (auth, user, catalog,│
                 │ inventory, order, payment, notif, ai)│
                 └──────┬──────────────┬──────────────┬─┘
                        │              │              │
                        ▼              ▼              ▼
                 ┌─────────────┐┌─────────────┐┌─────────────┐
                 │  Postgres   ││   Valkey    ││    Kafka    │
                 │   (5432)    ││   (6379)    ││   (9092)    │
                 │   dawn_db   ││             ││    KRaft    │
                 └─────────────┘└─────────────┘└─────────────┘
```

---

## 2. Cấu trúc thư mục `k8s/`

- `00-namespace.yaml`: Khởi tạo namespace cô lập `pc-retail`.
- `01-configmap.yaml`: Cấu hình chung toàn cụm qua K8s internal DNS (`postgres:5432/dawn_db`, `valkey:6379`, `kafka:9092`, `frontend:4000`).
- `02-secret.yaml`: Lưu trữ JWT key pair (RS256) và các secret nhạy cảm.
- `infra/`:
  - `postgres.yaml`: StatefulSet PostgreSQL 17 (`pgvector/pgvector:pg17`) + PVC 5Gi + Service `postgres:5432` + Init ConfigMap tự động kích hoạt extension vector.
  - `valkey.yaml`: Deployment Valkey 8 (`valkey/valkey:8-alpine`) + Service `valkey:6379` & alias `redis:6379` + keyspace events.
  - `kafka.yaml`: StatefulSet Apache Kafka 3.9.0 (KRaft mode không Zookeeper) + PVC 5Gi + Service `kafka:9092`.
- `deploy/`:
  - 9 Backend microservices: `auth.yaml`, `user.yaml`, `catalog.yaml`, `inventory.yaml`, `order.yaml`, `payment.yaml`, `notification.yaml`, `ai.yaml`, `gateway.yaml`.
  - Frontend: `frontend.yaml` (Angular SSR runtime, port 4000).
- `ingress.yaml`: Định tuyến Ingress Controller (`/api` → `dawn-gateway:8080`, `/` → `frontend:4000`).
- `hpa.yaml`: Horizontal Pod Autoscaler dựa trên CPU/Memory metrics.

---

## 3. Khởi chạy 1 chạm (One-Click Bootstrap)

Sử dụng script PowerShell tự động hóa:

```powershell
# Build toàn bộ Docker images (:local) và deploy toàn bộ K8s stack
powershell -File infra/scripts/k8s-local.ps1 -Action up -BuildImages

# Kiểm tra trạng thái toàn bộ pods, services và ingress
powershell -File infra/scripts/k8s-local.ps1 -Action status

# Dỡ bỏ toàn bộ tài nguyên khi cần
powershell -File infra/scripts/k8s-local.ps1 -Action down
```

---

## 4. Triển khai thủ công bằng `kubectl`

### Bước 1: Build Docker images local
```bash
cd backend
docker build -t dawn-gateway:local      ./dawn-gateway
docker build -t dawn-auth:local         ./dawn-auth
docker build -t dawn-user:local         ./dawn-user
docker build -t dawn-catalog:local      ./dawn-catalog
docker build -t dawn-inventory:local    ./dawn-inventory
docker build -t dawn-order:local        ./dawn-order
docker build -t dawn-payment:local      ./dawn-payment
docker build -t dawn-notification:local ./dawn-notification
docker build -t dawn-ai:local           ./dawn-ai

cd ../frontend
docker build -t dawn-frontend:local     .
```

### Bước 2: Apply manifests theo thứ tự
```bash
cd infra

# 1. Namespace, ConfigMap & Secret
kubectl apply -f 00-namespace.yaml
kubectl apply -f 01-configmap.yaml
kubectl apply -f 02-secret.yaml

# 2. Infra stack (Postgres, Valkey, Kafka)
kubectl apply -f datastores/

# 3. Microservices & Frontend
kubectl apply -f services/

# 4. Ingress & HPA
kubectl apply -f ingress.yaml
kubectl apply -f hpa.yaml
```

---

## 5. Truy cập dịch vụ

- **Web UI & API qua Ingress**:
  - Domain: `http://dawn.local` (Thêm `127.0.0.1 dawn.local` vào file hosts)
  - Hoặc truy cập trực tiếp: `http://localhost/`
  - Frontend SSR: `http://dawn.local/`
  - Backend API: `http://dawn.local/api/v1/...`
- **Gateway NodePort (Direct)**:
  - `http://localhost:30080`
