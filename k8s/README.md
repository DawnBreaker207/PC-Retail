# PC Retail — Kubernetes (Docker Desktop)

Triển khai 9 Spring Boot service lên K8s local. PostgreSQL, Redis, Kafka giữ nguyên trong Docker Compose.

## Yêu cầu

- Docker Desktop với Kubernetes đã bật (`Settings → Kubernetes → Enable Kubernetes`)
- Nginx Ingress Controller (cài một lần):
  ```
  kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/controller-v1.10.1/deploy/static/provider/cloud/deploy.yaml
  ```
- Metrics Server (cho HPA):
  ```
  kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
  ```

## 1. Khởi động Docker Compose infra trước

```bash
cd infra
docker compose up -d postgres redis kafka kafka-init zipkin prometheus grafana loki vector
```

Kafka expose port `29092` ra host — K8s pod sẽ kết nối qua `host.docker.internal:29092`.

## 2. Điền secrets thực vào `02-secret.yaml`

Mở `k8s/02-secret.yaml`, thay các giá trị `REPLACE_WITH_*`:

```bash
# Lấy JWT keys từ infra/.env (đã có sẵn nếu đã chạy Docker Compose trước)
# Hoặc tạo mới:
openssl genrsa -out private.pem 2048
openssl pkcs8 -topk8 -nocrypt -in private.pem -outform DER | base64 -w0  # → JWT_PRIVATE_KEY
openssl rsa -in private.pem -pubout -outform DER | base64 -w0              # → JWT_PUBLIC_KEY
```

## 3. Build Docker images

Mỗi image phải có tag `:local` và `imagePullPolicy: Never` (dùng image local, không pull từ registry).

```bash
cd backend

docker build -t dawn-gateway:local ./dawn-gateway
docker build -t dawn-auth:local    ./dawn-auth
docker build -t dawn-user:local    ./dawn-user
docker build -t dawn-catalog:local ./dawn-catalog
docker build -t dawn-inventory:local ./dawn-inventory
docker build -t dawn-order:local   ./dawn-order
docker build -t dawn-payment:local ./dawn-payment
docker build -t dawn-notification:local ./dawn-notification
docker build -t dawn-ai:local      ./dawn-ai
```

## 4. Apply manifests theo thứ tự

```bash
cd k8s

# 1. Namespace
kubectl apply -f 00-namespace.yaml

# 2. Config và secrets
kubectl apply -f 01-configmap.yaml
kubectl apply -f 02-secret.yaml

# 3. Các service (thứ tự quan trọng: auth trước, gateway sau)
kubectl apply -f deploy/auth.yaml
kubectl apply -f deploy/user.yaml
kubectl apply -f deploy/catalog.yaml
kubectl apply -f deploy/inventory.yaml
kubectl apply -f deploy/order.yaml
kubectl apply -f deploy/payment.yaml
kubectl apply -f deploy/notification.yaml
kubectl apply -f deploy/ai.yaml
kubectl apply -f deploy/gateway.yaml

# 4. Ingress
kubectl apply -f ingress.yaml

# 5. HPA (sau khi metrics-server đã sẵn sàng)
kubectl apply -f hpa.yaml
```

Hoặc apply tất cả cùng lúc:
```bash
kubectl apply -f 00-namespace.yaml -f 01-configmap.yaml -f 02-secret.yaml
kubectl apply -f deploy/
kubectl apply -f ingress.yaml
kubectl apply -f hpa.yaml
```

## 5. Kiểm tra trạng thái

```bash
# Xem tất cả pods trong namespace pc-retail
kubectl get pods -n pc-retail

# Xem chi tiết một pod (nếu bị lỗi)
kubectl describe pod <pod-name> -n pc-retail

# Xem logs
kubectl logs -f deployment/dawn-order -n pc-retail

# Xem services
kubectl get svc -n pc-retail

# Xem HPA
kubectl get hpa -n pc-retail
```

Pod khởi động mất khoảng 60-90 giây (JVM warm-up). Trạng thái `Running` nhưng readiness probe chưa pass là bình thường trong 1-2 phút đầu.

## 6. Truy cập hệ thống

### Cách 1: NodePort (đơn giản nhất)

Gateway đã expose NodePort `30080`:
```
http://localhost:30080
```

### Cách 2: Ingress với domain `dawn.local`

Thêm vào file hosts (`C:\Windows\System32\drivers\etc\hosts`):
```
127.0.0.1  dawn.local
```

Truy cập: `http://dawn.local`

## 7. Xóa toàn bộ

```bash
kubectl delete namespace pc-retail
```

Lệnh này xóa tất cả: pods, services, configmap, secret, ingress, hpa trong namespace `pc-retail`.

## Ghi chú kiến trúc

```
[Browser]
    ↓ HTTP
[Ingress Nginx :80] → [dawn-gateway NodePort :30080]
                           ↓ K8s DNS (http://dawn-{svc}:{port})
                      [dawn-auth / dawn-order / dawn-catalog / ...]
                           ↓ host.docker.internal
                      [PostgreSQL :5432] [Redis :6379] [Kafka :29092]
                      (chạy trong Docker Compose)
```

Service-to-service trong K8s dùng K8s DNS — ví dụ `dawn-order` gọi `http://dawn-inventory:8082` và K8s tự resolve đến pod đúng trong namespace `pc-retail`.

## Ước tính RAM cần thiết

| Service | Limit |
|---|---|
| dawn-gateway | 384Mi |
| dawn-auth | 384Mi |
| dawn-user | 384Mi |
| dawn-catalog | 640Mi |
| dawn-inventory | 384Mi |
| dawn-order | 640Mi |
| dawn-payment | 384Mi |
| dawn-notification | 320Mi |
| dawn-ai | 640Mi |
| **Tổng** | **~4.1GB** |

Khuyến nghị cấp cho Docker Desktop K8s tối thiểu **6GB RAM** (`Settings → Resources → Memory`).
