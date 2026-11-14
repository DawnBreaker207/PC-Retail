// tests/architecture/microservices-rule-audit.mjs
// Automated Architectural Governance Linter for AGENTS based on AGENTS.md

import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');

let totalChecks = 0;
let passedChecks = 0;
const findings = [];

function assert(condition, ruleId, description, details = '') {
  totalChecks++;
  if (condition) {
    passedChecks++;
  } else {
    findings.push({ ruleId, description, details });
  }
}

console.log('================================================================');
console.log('   MICROSERVICES ARCHITECTURE & CODE GOVERNANCE AUDIT (AGENTS)  ');
console.log('================================================================\n');

// 1. Verify AGENTS.md exists at root
const agentsMdPath = path.join(ROOT_DIR, 'AGENTS.md');
assert(fs.existsSync(agentsMdPath), 'RULE-DOC', 'AGENTS.md must exist at project root');

// 2. Audit Virtual Threads across all 9 microservices application.yaml
const services = [
  'dawn-gateway', 'dawn-auth', 'dawn-user', 'dawn-catalog',
  'dawn-inventory', 'dawn-order', 'dawn-payment', 'dawn-notification', 'dawn-ai'
];

for (const svc of services) {
  const yamlPath = path.join(BACKEND_DIR, svc, 'src/main/resources/application.yaml');
  if (fs.existsSync(yamlPath)) {
    const content = fs.readFileSync(yamlPath, 'utf8');
    assert(
      content.includes('virtual:') && content.includes('enabled: true'),
      'RULE-09',
      `Service ${svc} must have spring.threads.virtual.enabled: true configured`
    );
  }
}

// 3. Scan for cross-service SQL violations in dawn-ai (Rule 1)
const aiPersistencePath = path.join(BACKEND_DIR, 'dawn-ai/src/main/java/com/dawn/ai/infra/persistence');
if (fs.existsSync(aiPersistencePath)) {
  const files = fs.readdirSync(aiPersistencePath);
  for (const f of files) {
    const full = path.join(aiPersistencePath, f);
    if (fs.statSync(full).isFile() && f.endsWith('.java')) {
      const code = fs.readFileSync(full, 'utf8');
      const hasCrossSql = /FROM\s+(sku|category|brand|orders|inventory)\b/i.test(code);
      assert(
        !hasCrossSql,
        'RULE-01',
        `Violation in dawn-ai/${f}: Raw SQL directly accessing other services' tables detected`,
        'dawn-ai must consume Kafka events or REST API contracts instead of querying catalog tables'
      );
    }
  }
}

// 4. Scan for Consumer Event-Carried State (Rule 2)
const notifMessagingPath = path.join(BACKEND_DIR, 'dawn-notification/src/main/java/com/dawn/notification/infra/messaging');
if (fs.existsSync(notifMessagingPath)) {
  const files = fs.readdirSync(notifMessagingPath);
  for (const f of files) {
    const full = path.join(notifMessagingPath, f);
    if (fs.statSync(full).isFile() && f.endsWith('.java')) {
      const code = fs.readFileSync(full, 'utf8');
      const hasSyncFeignInConsumer = code.includes('@KafkaListener') && code.includes('FeignClient');
      assert(
        !hasSyncFeignInConsumer,
        'RULE-02',
        `Violation in dawn-notification/${f}: Kafka Consumer directly invoking synchronous Feign Client`,
        'Events must carry full state (userEmail) to avoid dropping notifications on network timeouts'
      );
    }
  }
}

// 5. Scan for Redis Lua Hash Tagging (Rule 6)
const invRedisPath = path.join(BACKEND_DIR, 'dawn-inventory/src/main/java/com/dawn/inventory/infra/redis');
if (fs.existsSync(invRedisPath)) {
  const files = fs.readdirSync(invRedisPath);
  for (const f of files) {
    const full = path.join(invRedisPath, f);
    if (fs.statSync(full).isFile() && f.endsWith('.java')) {
      const code = fs.readFileSync(full, 'utf8');
      if (code.includes('decrementBatch') || code.includes('cacheKey')) {
        const hasHashTag = code.includes('{"') || code.includes('"{') || code.includes('hashTag') || code.includes('{warehouse:');
        assert(
          hasHashTag,
          'RULE-06',
          `Violation in dawn-inventory/${f}: Redis multi-key operations missing Redis Cluster hash tags {...}`,
          'Multi-key operations must use hash tags to prevent CROSSSLOT errors when scaled out'
        );
      }
    }
  }
}

// 6. Scan for Gateway Header Stripping (Rule 10)
const gatewayFilterPath = path.join(BACKEND_DIR, 'dawn-gateway/src/main/java/com/dawn/gateway/security/JwtAuthFilter.java');
if (fs.existsSync(gatewayFilterPath)) {
  const code = fs.readFileSync(gatewayFilterPath, 'utf8');
  assert(
    code.includes('X-User-Id') && (code.includes('mutate()') || code.includes('remove') || code.includes('strip')),
    'RULE-10',
    'Gateway JwtAuthFilter must sanitize and strip external user identity headers'
  );
}

// Summary Report
console.log(`Audited Checks: ${totalChecks}`);
console.log(`Passed Checks:  ${passedChecks}`);
console.log(`Findings:       ${findings.length}`);

if (findings.length > 0) {
  console.log('\n--- ACTIVE ARCHITECTURAL FINDINGS FOR AGENTS TO REMEDIATE ---');
  for (const item of findings) {
    console.log(`[!] [${item.ruleId}] ${item.description}`);
    if (item.details) console.log(`    Fix: ${item.details}`);
  }
} else {
  console.log('\n[OK] All architectural governance rules are currently respected.');
}

console.log('\n================================================================');
