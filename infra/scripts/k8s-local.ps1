# scripts/k8s-local.ps1
# One-click bootstrap script for PC-Retail on Kubernetes (Docker Desktop / k3d / kind)

param(
    [ValidateSet("up", "down", "status", "build")]
    [string]$Action = "up",
    [switch]$BuildImages = $false
)

$ErrorActionPreference = "Stop"
$RootDir = (Get-Item $PSScriptRoot).Parent.FullName

function Test-CommandAvailable {
    param([string]$Command)
    return (Get-Command $Command -ErrorAction SilentlyContinue) -ne $null
}

function Build-LocalImages {
    Write-Host "=== [1/2] Building Backend Docker Images (:local) ===" -ForegroundColor Cyan
    $services = @("dawn-gateway", "dawn-auth", "dawn-user", "dawn-catalog", "dawn-inventory", "dawn-order", "dawn-payment", "dawn-notification", "dawn-ai")
    foreach ($svc in $services) {
        Write-Host "Building ${svc}:local..." -ForegroundColor Yellow
        docker build -t "${svc}:local" "$RootDir/backend/$svc" -q
    }

    Write-Host "=== [2/2] Building Frontend Docker Image (:local) ===" -ForegroundColor Cyan
    docker build -t "dawn-frontend:local" "$RootDir/frontend" -q
    Write-Host "All local images built successfully.`n" -ForegroundColor Green
}

switch ($Action) {
    "build" {
        Build-LocalImages
        break
    }

    "down" {
        Write-Host "Tearing down PC-Retail Kubernetes namespace..." -ForegroundColor Yellow
        if (Test-CommandAvailable "kubectl") {
            kubectl delete -f "$RootDir/infra/ingress.yaml" --ignore-not-found
            kubectl delete -f "$RootDir/infra/services/" --ignore-not-found
            kubectl delete -f "$RootDir/infra/datastores/" --ignore-not-found
            kubectl delete namespace pc-retail --ignore-not-found
            Write-Host "Namespace pc-retail and all resources deleted successfully." -ForegroundColor Green
        } else {
            Write-Warning "kubectl is not installed or not in PATH."
        }
        break
    }

    "status" {
        if (Test-CommandAvailable "kubectl") {
            Write-Host "=== Pods in pc-retail ===" -ForegroundColor Cyan
            kubectl get pods -n pc-retail -o wide
            Write-Host "`n=== Services in pc-retail ===" -ForegroundColor Cyan
            kubectl get svc -n pc-retail
            Write-Host "`n=== Ingress in pc-retail ===" -ForegroundColor Cyan
            kubectl get ingress -n pc-retail
        } else {
            Write-Warning "kubectl is not installed or not in PATH."
        }
        break
    }

    "up" {
        if (-not (Test-CommandAvailable "kubectl")) {
            Write-Error "kubectl is not found in PATH. Please install kubectl or enable Kubernetes in Docker Desktop / k3d."
            return
        }

        if ($BuildImages) {
            Build-LocalImages
        }

        Write-Host "==========================================================" -ForegroundColor Green
        Write-Host "  Bootstrapping PC-Retail 100% Native Kubernetes Cluster  " -ForegroundColor Green
        Write-Host "==========================================================" -ForegroundColor Green

        # 1. Namespace
        Write-Host "`n[Step 1/5] Applying Namespace..." -ForegroundColor Cyan
        kubectl apply -f "$RootDir/infra/00-namespace.yaml"

        # 2. Config & Secrets
        Write-Host "`n[Step 2/5] Applying ConfigMap and Secrets..." -ForegroundColor Cyan
        kubectl apply -f "$RootDir/infra/01-configmap.yaml"
        kubectl apply -f "$RootDir/infra/02-secret.yaml"

        # 3. Infrastructure (Postgres 17, Valkey 8, Kafka KRaft)
        Write-Host "`n[Step 3/5] Applying Infrastructure Stack (PostgreSQL, Valkey, Kafka)..." -ForegroundColor Cyan
        kubectl apply -f "$RootDir/infra/datastores/"

        # 4. Microservices Deployments (9 Backend services + Frontend SSR)
        Write-Host "`n[Step 4/5] Applying Microservices & Frontend Deployments..." -ForegroundColor Cyan
        kubectl apply -f "$RootDir/infra/services/"

        # 5. Ingress
        Write-Host "`n[Step 5/5] Applying Ingress..." -ForegroundColor Cyan
        kubectl apply -f "$RootDir/infra/ingress.yaml"

        # Optional: HPA
        if (Test-Path "$RootDir/infra/hpa.yaml") {
            kubectl apply -f "$RootDir/infra/hpa.yaml"
        }

        Write-Host "`n==========================================================" -ForegroundColor Green
        Write-Host "  Deployment Submitted Successfully!                      " -ForegroundColor Green
        Write-Host "==========================================================" -ForegroundColor Green
        Write-Host "Access points:" -ForegroundColor Yellow
        Write-Host "  - Ingress: http://dawn.local or http://localhost/" -ForegroundColor White
        Write-Host "  - Gateway NodePort: http://localhost:30080/api/v1/..." -ForegroundColor White
        Write-Host "`nTo check status:" -ForegroundColor Yellow
        Write-Host "  powershell -File scripts/k8s-local.ps1 -Action status" -ForegroundColor White
        break
    }
}
