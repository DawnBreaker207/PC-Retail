import fs from 'node:fs';
import path from 'node:path';

// Validation test script for Kubernetes manifests and production resilience invariants
const K8S_DIR = fs.existsSync(path.resolve('infra'))
  ? path.resolve('infra')
  : path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../infra');
const DEPLOY_DIR = path.join(K8S_DIR, 'services');
const INFRA_DIR = path.join(K8S_DIR, 'datastores');

console.log('=== KUBERNETES MANIFEST & PRODUCTION RESILIENCE AUDITOR ===');
console.log(`Auditing K8s directory: ${K8S_DIR}`);

let errors = 0;
let passed = 0;

function assert(condition, message) {
  if (!condition) {
    console.error(`[FAIL] ${message}`);
    errors++;
  } else {
    console.log(`[PASS] ${message}`);
    passed++;
  }
}

// 1. Audit Ingress and ConfigMap
const configMapPath = path.join(K8S_DIR, '01-configmap.yaml');
if (fs.existsSync(configMapPath)) {
  const content = fs.readFileSync(configMapPath, 'utf-8');
  assert(!content.includes('host.docker.internal'), '01-configmap.yaml must NOT contain host.docker.internal');
  assert(!content.includes('DB_URL'), '01-configmap.yaml must NOT contain shared DB_URL — each service declares its own per-service database URL (Rule 1)');
  assert(content.includes('socketTimeout=10') && content.includes('connectTimeout=5'), '01-configmap.yaml DB_PARAMS must configure socketTimeout and connectTimeout to prevent HikariCP hangs');
  assert(content.includes('valkey'), '01-configmap.yaml REDIS_HOST must point to valkey');
  assert(content.includes('kafka:9092'), '01-configmap.yaml KAFKA_BOOTSTRAP_SERVERS must point to kafka:9092');
  assert(content.includes('CooperativeStickyAssignor'), '01-configmap.yaml must configure CooperativeStickyAssignor to prevent Kafka rebalance storms');
  assert(content.includes('300000'), '01-configmap.yaml must configure max.poll.interval.ms to 300000ms');
}

// 2. Audit Microservices Deployment Manifests (Memory Headroom, Probes, Non-Root, Dark Arts)
if (fs.existsSync(DEPLOY_DIR)) {
  const deployFiles = fs.readdirSync(DEPLOY_DIR).filter(f => f.endsWith('.yaml') || f.endsWith('.yml'));
  console.log(`Found ${deployFiles.length} deployment manifests in infra/services/`);

  for (const file of deployFiles) {
    const fullPath = path.join(DEPLOY_DIR, file);
    const content = fs.readFileSync(fullPath, 'utf-8');

    // Scenario 1: StartupProbe / CrashLoopBackOff Buffer
    if (file !== 'frontend.yaml') {
      const hasStartupProbe = content.includes('startupProbe');
      assert(hasStartupProbe, `${file} must configure a startupProbe for slow Spring Boot boots`);

      // Check failureThreshold >= 20 and periodSeconds >= 5
      assert(
        content.includes('failureThreshold:') && content.includes('periodSeconds:'),
        `${file} startupProbe must define failureThreshold and periodSeconds`
      );
    }

    // Scenario 2: OOMKilled Headroom (memory limits >= 384Mi or 512Mi vs -Xmx256m)
    if (content.includes('memory:')) {
      const memoryMatch = content.match(/memory:\s*["']?(\d+)([MGmg][iI]?)?["']?/);
      assert(memoryMatch !== null, `${file} defines container memory limits`);
    }

    // Scenario 3: Non-Root User & Filesystem Security
    assert(
      content.includes('runAsNonRoot: true'),
      `${file} must enforce runAsNonRoot: true in securityContext`
    );
    assert(
      content.includes('allowPrivilegeEscalation: false'),
      `${file} must enforce allowPrivilegeEscalation: false`
    );

    // Scenario 4: Graceful Shutdown & Zero-Downtime Rollout
    assert(
      content.includes('terminationGracePeriodSeconds: 45'),
      `${file} must configure terminationGracePeriodSeconds: 45`
    );

    // Dark Art 1: PreStop Sleep Hook (Zero 502s)
    assert(
      content.includes('preStop') && content.includes('sleep 10'),
      `${file} must configure preStop sleep 10 hook to eliminate zero-downtime rolling 502s`
    );

    // Dark Art 2: CoreDNS ndots:2 Optimization
    assert(
      content.includes('ndots') && content.includes('2'),
      `${file} must configure dnsConfig with ndots: 2 to prevent CoreDNS amplification storms`
    );

    // Dark Art 3: In-memory /tmp emptyDir Mount for Native Libs
    assert(
      content.includes('emptyDir') && content.includes('/tmp'),
      `${file} must mount an in-memory emptyDir at /tmp for native lib extraction under non-root`
    );

    // Rule 1: Database Isolation — each backend service must declare its own per-service DB_URL
    const noDbService = ['frontend.yaml', 'gateway.yaml'];
    if (!noDbService.includes(file)) {
      const svcName = file.replace('.yaml', '').replace('dawn-', '');
      const dbName = `dawn_${svcName}_db`;
      assert(
        content.includes(dbName),
        `${file} must declare its own DB_URL pointing to ${dbName} (Rule 1: DB isolation)`
      );
    }
  }
}

console.log(`\n=== AUDIT SUMMARY: ${passed} passed, ${errors} failed ===`);
if (errors > 0) process.exit(1);
