/**
 * Enterprise Inventory Seeder: Seeds stock quantities into dawn-inventory
 * Uses official internal REST contract (POST /internal/inventory/restock)
 * Strictly complies with AGENTS.md Constitution (zero cross-service database access)
 *
 * Usage:
 *   node scripts/etl/seed_inventory_stock.js [--url http://localhost:8084] [--quantity 15] [--total 4356]
 */

const http = require('http');

const INVENTORY_URL = process.env.INVENTORY_URL || 'http://localhost:8082';
const INTERNAL_TOKEN = process.env.INTERNAL_TOKEN || 'dawn-internal-secret';
const DEFAULT_QTY = parseInt(process.env.STOCK_QUANTITY || '15', 10);
const START_SKU = parseInt(process.env.START_SKU || process.argv[2] || '1', 10);
const TOTAL_SKUS = parseInt(process.env.TOTAL_SKUS || process.argv[3] || '5000', 10);
const CHUNK_SIZE = 100;

function restockBatch(items) {
  return new Promise((resolve, reject) => {
    const url = new URL('/api/v1/internal/inventory/restock', INVENTORY_URL);
    const postData = JSON.stringify(items);

    const options = {
      hostname: url.hostname,
      port: url.port || 8084,
      path: url.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Token': INTERNAL_TOKEN,
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(true);
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${data}`));
        }
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.write(postData);
    req.end();
  });
}

async function run() {
  console.log('================================================================');
  console.log('       ENTERPRISE INVENTORY INITIALIZATION PIPELINE             ');
  console.log('================================================================');
  console.log(`📡 Inventory Service Endpoint: ${INVENTORY_URL}`);
  console.log(`📦 Target SKUs to Stock:      ${TOTAL_SKUS} items`);
  console.log(`🔢 Default Quantity/SKU:       ${DEFAULT_QTY} units`);
  console.log(`🏬 Warehouse ID:               1 (Kho Chính)`);
  console.log('----------------------------------------------------------------\n');

  let successCount = 0;
  for (let start = START_SKU; start <= TOTAL_SKUS; start += CHUNK_SIZE) {
    const end = Math.min(start + CHUNK_SIZE - 1, TOTAL_SKUS);
    const items = [];
    for (let id = start; id <= end; id++) {
      items.push({
        skuId: id,
        warehouseId: 1,
        quantity: DEFAULT_QTY
      });
    }

    try {
      await restockBatch(items);
      successCount += items.length;
      process.stdout.write(`\r✅ Stocked SKUs ${start} -> ${end} (Progress: ${Math.round(successCount / TOTAL_SKUS * 100)}%)`);
    } catch (err) {
      console.error(`\n❌ Failed at chunk ${start}-${end}:`, err.message);
      console.log('💡 Note: Ensure dawn-inventory is running before running this live.');
      break;
    }
  }

  console.log('\n\n================================================================');
  console.log(`🎉 Inventory Seeding Finished. Processed: ${successCount}/${TOTAL_SKUS} items.`);
  console.log('================================================================\n');
}

run();
