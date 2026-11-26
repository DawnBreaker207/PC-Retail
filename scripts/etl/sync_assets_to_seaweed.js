/**
 * Sync Local Assets (11,900+ images) from D:/Code/clawer/storage/clean_products
 * into SeaweedFS Filer (/buckets/pc-retail/catalog/products/...)
 * 
 * Result: SeaweedFS S3 immediately serves all images at:
 * http://localhost:8333/pc-retail/catalog/products/{cat}/{brand}/{sku}/{img}
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const XLSX = require('D:/Code/clawer/node_modules/xlsx');

const EXCEL_PATH = path.join(__dirname, '../../backend/dawn-catalog/clean_skus_import.xlsx');
const CLEAN_STORAGE = 'D:/Code/clawer/storage/clean_products';
const FILER_PORT = 8888;
const CONCURRENCY = 50;

function checkExists(urlPath) {
  return new Promise((resolve) => {
    const req = http.request(
      `http://localhost:${FILER_PORT}${urlPath}`,
      { method: 'HEAD', timeout: 3000 },
      (res) => {
        res.resume();
        resolve(res.statusCode === 200);
      }
    );
    req.on('error', () => resolve(false));
    req.setTimeout(3000, () => {
      req.destroy();
      resolve(false);
    });
    req.end();
  });
}

function uploadStream(localPath, urlPath) {
  return new Promise((resolve) => {
    try {
      const stat = fs.statSync(localPath);
      const req = http.request(
        `http://localhost:${FILER_PORT}${urlPath}`,
        {
          method: 'PUT',
          headers: {
            'Content-Length': stat.size,
          },
          timeout: 10000,
        },
        (res) => {
          res.resume();
          resolve(res.statusCode === 200 || res.statusCode === 201);
        }
      );
      req.on('error', () => resolve(false));
      req.setTimeout(10000, () => {
        req.destroy();
        resolve(false);
      });
      const stream = fs.createReadStream(localPath);
      stream.on('error', () => {
        req.destroy();
        resolve(false);
      });
      stream.pipe(req);
    } catch (_) {
      resolve(false);
    }
  });
}

async function sync() {
  console.log('🚀 Starting Enterprise SeaweedFS Asset Ingestion Pipeline (Stream-Optimized)...');
  console.log(`📁 Reading catalog contract: ${EXCEL_PATH}`);

  const wb = XLSX.readFile(EXCEL_PATH);
  const rows = XLSX.utils.sheet_to_json(wb.Sheets['SKUs']);
  console.log(`📦 Loaded ${rows.length} SKUs from catalog contract.`);

  // 1. Build index of slug -> local images folder
  console.log('🔍 Indexing local product folders in storage...');
  const slugToFolder = new Map();
  const cats = fs.readdirSync(CLEAN_STORAGE);
  for (const cat of cats) {
    const catPath = path.join(CLEAN_STORAGE, cat);
    if (!fs.statSync(catPath).isDirectory()) continue;
    const prods = fs.readdirSync(catPath);
    for (const prod of prods) {
      slugToFolder.set(prod, path.join(catPath, prod, 'images'));
    }
  }
  console.log(`✅ Indexed ${slugToFolder.size} product storage folders.`);

  // 2. Build upload queue
  console.log('📋 Building image upload queue...');
  const uploadQueue = [];

  for (const row of rows) {
    try {
      const imgUrlsRaw = row['Image URLs'];
      if (!imgUrlsRaw) continue;
      const imgUrls = typeof imgUrlsRaw === 'string' ? JSON.parse(imgUrlsRaw) : imgUrlsRaw;
      if (!Array.isArray(imgUrls) || imgUrls.length === 0) continue;

      const attrRaw = row['Attributes'];
      const attr = typeof attrRaw === 'string' ? JSON.parse(attrRaw) : (attrRaw || {});
      const originalSlug = attr.original_slug;
      if (!originalSlug) continue;

      const localFolder = slugToFolder.get(originalSlug);
      if (!localFolder || !fs.existsSync(localFolder)) continue;

      for (const urlStr of imgUrls) {
        try {
          const parsed = new URL(urlStr);
          const s3Path = parsed.pathname; // e.g. /pc-retail/catalog/products/bo-mach-chu/gigabyte/mb-gig-x299x-desi/image_1.png
          const fileName = path.basename(s3Path);
          const localFilePath = path.join(localFolder, fileName);

          if (fs.existsSync(localFilePath)) {
            uploadQueue.push({
              localFilePath,
              fileName,
              targetFilerPath: `/buckets${s3Path}`,
              s3Path,
            });
          }
        } catch (_) {}
      }
    } catch (_) {}
  }

  console.log(`📸 Total images identified for SeaweedFS ingestion: ${uploadQueue.length} files.`);

  // 3. Concurrent uploader worker with checkExists & uploadStream
  let uploaded = 0;
  let skipped = 0;
  let failed = 0;
  const total = uploadQueue.length;
  const startTime = Date.now();

  async function processItem(item) {
    try {
      const exists = await checkExists(item.targetFilerPath);
      if (exists) {
        skipped++;
      } else {
        const success = await uploadStream(item.localFilePath, item.targetFilerPath);
        if (success) {
          uploaded++;
        } else {
          failed++;
        }
      }
    } catch (_) {
      failed++;
    }

    const processed = uploaded + skipped + failed;
    if (processed % 1000 === 0 || processed === total) {
      const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(1);
      const rate = (processed / (elapsedSec || 1)).toFixed(0);
      console.log(`⏳ Progress: ${processed}/${total} [Skipped: ${skipped}, Uploaded: ${uploaded}, Failed: ${failed}] (${rate} item/s, ${elapsedSec}s)`);
    }
  }

  console.log(`⚡ Processing with concurrency = ${CONCURRENCY}...`);
  for (let i = 0; i < uploadQueue.length; i += CONCURRENCY) {
    const chunk = uploadQueue.slice(i, i + CONCURRENCY);
    await Promise.all(chunk.map(processItem));
  }

  const totalTime = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`\n🎉 SeaweedFS Asset Ingestion Complete!`);
  console.log(`   - Total Processed: ${total}`);
  console.log(`   - Already Existed (Skipped): ${skipped}`);
  console.log(`   - Newly Uploaded: ${uploaded}`);
  console.log(`   - Failed: ${failed}`);
  console.log(`   - Total Time: ${totalTime}s`);
}

sync().catch(console.error);
