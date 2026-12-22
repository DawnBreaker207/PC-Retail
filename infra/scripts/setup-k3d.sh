#!/usr/bin/env bash
# PC-Retail K8s local setup — chạy từ WSL terminal
# Usage: bash /mnt/d/Code/PC-Retail/scripts/setup-k3d.sh
set -e

export DOCKER_HOST='tcp://127.0.0.1:2375'
export DOCKER_BUILDKIT=0
REPO=/mnt/d/Code/PC-Retail

echo "=== [1/6] Install k3d + kubectl ==="
if ! command -v k3d &>/dev/null; then
  curl -s https://raw.githubusercontent.com/k3d-io/k3d/main/install.sh | bash
fi
if ! command -v kubectl &>/dev/null; then
  curl -LO "https://dl.k8s.io/release/$(curl -Ls https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
  chmod +x kubectl && sudo mv kubectl /usr/local/bin/kubectl
fi
k3d version; kubectl version --client

echo ""
echo "=== [2/6] Create k3d cluster ==="
if ! k3d cluster list | grep -q pc-retail; then
  k3d cluster create pc-retail \
    --port "8080:80@loadbalancer" \
    --wait
fi
export KUBECONFIG=$(k3d kubeconfig get pc-retail)
kubectl get nodes

echo ""
echo "=== [3/6] Maven build (skip tests) ==="
export JAVA_HOME='/mnt/c/Program Files/Java/jdk-25.0.2'
MVN='/mnt/c/Program Files/Maven/apache-maven-3.9.9/bin/mvn'
cd "$REPO/backend"
"$MVN" package -DskipTests \
  -pl dawn-common,dawn-auth,dawn-user,dawn-catalog,dawn-inventory,dawn-order,dawn-payment,dawn-notification,dawn-ai,dawn-gateway \
  -am 2>&1 | grep -E 'BUILD|ERROR|INFO --- '

echo ""
echo "=== [4/6] Build + import Docker images ==="
SERVICES="dawn-auth dawn-user dawn-catalog dawn-inventory dawn-order dawn-payment dawn-notification dawn-ai dawn-gateway"
for svc in $SERVICES; do
  echo "  Building $svc..."
  docker build -t "${svc}:local" "$REPO/backend/${svc}/" -q
done
echo "  Building frontend..."
docker build -t "frontend:local" "$REPO/frontend/" -q

echo "  Importing into k3d cluster..."
docker images --format '{{.Repository}}:{{.Tag}}' | grep ':local' | \
  xargs k3d image import -c pc-retail

echo ""
echo "=== [5/6] Apply K8s manifests ==="
cd "$REPO/infra"
kubectl apply -f 00-namespace.yaml
kubectl apply -f 02-secret.yaml
kubectl apply -f 01-configmap.yaml
kubectl apply -f datastores/

echo "  Waiting for datastores..."
kubectl wait --for=condition=ready pod -l app=postgres -n pc-retail --timeout=180s
kubectl wait --for=condition=ready pod -l app=kafka   -n pc-retail --timeout=180s
kubectl wait --for=condition=ready pod -l app=valkey  -n pc-retail --timeout=120s

kubectl apply -f services/
kubectl apply -f ingress.yaml
kubectl apply -f hpa.yaml

echo "  Waiting for services (up to 5min)..."
kubectl wait --for=condition=ready pod --all -n pc-retail --timeout=300s || true
kubectl get pods -n pc-retail

echo ""
echo "=== [6/6] Run E2E Playwright ==="
cd "$REPO/frontend"
E2E_BASE_URL=http://localhost:8080/api/v1 PW_HEADLESS=1 \
  npx playwright test --reporter=list 2>&1 | tail -60

echo ""
echo "Done. kubectl get pods -n pc-retail to check status."
