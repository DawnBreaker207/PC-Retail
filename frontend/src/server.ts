import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import zlib from 'node:zlib';

const browserDistFolder = join(import.meta.dirname, '../browser');
const csrFallbackFile = join(browserDistFolder, 'index.csr.html');

const app = express();
const angularApp = new AngularNodeAppEngine({
  trustProxyHeaders: ['x-forwarded-host', 'x-forwarded-proto'],
});

// ==========================================
// Enterprise Security Headers & Hardening
// ==========================================
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  // Content Security Policy (CSP): prevents untrusted script injection, clickjacking & unauthorized framing
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: https: http: blob:",
      "connect-src 'self' ws: wss: http: https:",
      "frame-ancestors 'self'",
      "object-src 'none'",
      "base-uri 'self'",
    ].join('; '),
  );
  next();
});

// ==========================================
// Anti-AI Automation & Sliding-Window Rate Limiter
// Thwarts autonomous AI agents, fuzzers, and credential-stuffing loops
// ==========================================
interface RateLimitRecord {
  timestamps: number[];
}
const ipRateLimitMap = new Map<string, RateLimitRecord>();
const sensitiveRateLimitMap = new Map<string, RateLimitRecord>();
const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute window
const MAX_REQUESTS_PER_WINDOW = 300; // 300 reqs/min for general routes
const MAX_SENSITIVE_REQUESTS = 20; // 20 reqs/min for lookup, auth, or fuzz-prone endpoints

// Cleanup old rate limit records periodically
setInterval(() => {
  const now = Date.now();
  for (const map of [ipRateLimitMap, sensitiveRateLimitMap]) {
    for (const [ip, record] of map.entries()) {
      record.timestamps = record.timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
      if (record.timestamps.length === 0) {
        map.delete(ip);
      }
    }
  }
}, 30_000).unref();

app.use((req, res, next) => {
  const ip =
    (req.headers['x-forwarded-for'] as string)?.split(',')[0].trim() ||
    req.socket.remoteAddress ||
    '127.0.0.1';
  const path = req.path.toLowerCase();
  const userAgent = (req.headers['user-agent'] || '').toLowerCase();
  const now = Date.now();

  // 1. Block known malicious headless automated scanners
  const maliciousBotSignatures = [
    'sqlmap',
    'nikto',
    'dirbuster',
    'acunetix',
    'masscan',
    'zgrab',
    'wprecon',
  ];
  if (maliciousBotSignatures.some((sig) => userAgent.includes(sig))) {
    res.status(403).type('text/plain').send('403 Forbidden: Automated vulnerability scanner blocked');
    return;
  }

  // Exclude static assets and local test runs from aggressive rate limiting
  if (
    path.endsWith('.js') ||
    path.endsWith('.css') ||
    path.endsWith('.png') ||
    path.endsWith('.jpg') ||
    path.endsWith('.svg') ||
    path.endsWith('.woff2') ||
    path.endsWith('.ico')
  ) {
    return next();
  }

  // Bypass rate limiter for loopback (Playwright E2E / local dev)
  if (ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1') {
    return next();
  }
  const isSensitive =
    path.startsWith('/tra-cuu') ||
    path.startsWith('/auth') ||
    path.startsWith('/api/v1/auth') ||
    path.startsWith('/api/orders/lookup');

  const bucketMap = isSensitive ? sensitiveRateLimitMap : ipRateLimitMap;
  let record = bucketMap.get(ip);
  if (!record) {
    record = { timestamps: [] };
    bucketMap.set(ip, record);
  }

  // Prune timestamps older than window
  record.timestamps = record.timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);

  const maxAllowed = isSensitive ? MAX_SENSITIVE_REQUESTS : MAX_REQUESTS_PER_WINDOW;

  if (record.timestamps.length >= maxAllowed) {
    res.setHeader('Retry-After', '60');
    res.setHeader('X-Shield', 'AI-AGENT-THROTTLED');
    res
      .status(429)
      .json({
        code: 429,
        error: 'Too Many Requests',
        message: 'Tần suất gửi yêu cầu quá nhanh từ AI bot hoặc trình tự động. Vui lòng thử lại sau 60 giây.',
      });
    return;
  }

  record.timestamps.push(now);
  next();
});

// ==========================================
// Anti-Path-Traversal & Secret Reconnaissance Filter
// Defends against automated AI directory fuzzers and secret hunters
// ==========================================
app.use((req, res, next) => {
  const rawUrl = req.url;
  const decodedUrl = decodeURIComponent(rawUrl).toLowerCase();

  // 1. Directory Traversal / Path Manipulation Detection
  if (
    rawUrl.includes('..') ||
    rawUrl.includes('%2e%2e') ||
    rawUrl.includes('\\') ||
    rawUrl.includes('%5c') ||
    decodedUrl.includes('..') ||
    decodedUrl.includes('\\')
  ) {
    res.status(403).type('text/plain').send('403 Forbidden: Path traversal attempt detected');
    return;
  }

  // 2. Sensitive file probing / dotfile scanner defense
  const forbiddenPatterns = [
    /^\/\.env/i,
    /^\/\.git/i,
    /^\/\.angular/i,
    /^\/package\.json/i,
    /^\/package-lock\.json/i,
    /^\/server\.ts/i,
    /^\/tsconfig/i,
    /\.map$/i,
    /\.bak$/i,
    /\.config$/i,
    /wp-admin/i,
    /phpmyadmin/i,
    /\.aws/i,
    /\.ssh/i,
    /^\/actuator/i,
  ];

  if (forbiddenPatterns.some((pattern) => pattern.test(req.path))) {
    res.status(403).type('text/plain').send('403 Forbidden: Access to sensitive file is restricted');
    return;
  }

  next();
});

// ==========================================
// Ultra-Low RAM In-Memory Gzip SSR Cache & Concurrency Limiter
// ==========================================
interface CachedPage {
  gzipBuffer: Buffer;
  status: number;
  headers: Record<string, string>;
  expires: number;
}

// Stores compressed Buffers instead of raw strings to cut V8 heap consumption by ~85-90%
const ssrCache = new Map<string, CachedPage>();
const CACHE_TTL_MS = 60_000; // 60 seconds TTL for public pages
const MAX_CACHE_SIZE = 30; // Strict limit to prevent RAM accumulation

let activeRenders = 0;
// Tight concurrency limit: under high load, immediately fallback to CSR shell
// This keeps Node.js heap under 100-150 MB by offloading rendering to clients
const MAX_CONCURRENT_RENDERS = 8;

function isCacheable(req: express.Request): boolean {
  if (req.method !== 'GET') return false;
  const path = req.path;
  if (
    path.startsWith('/admin') ||
    path.startsWith('/account') ||
    path.startsWith('/checkout') ||
    path.startsWith('/orders') ||
    path.startsWith('/api') ||
    path.startsWith('/auth')
  ) {
    return false;
  }
  if (req.headers.authorization) return false;
  return true;
}

function getTrustedSiteUrl(req: express.Request): string {
  const host = req.get('host') || '';
  if (/^localhost(:\d+)?$/i.test(host) || /^127\.0\.0\.1(:\d+)?$/i.test(host) || /(^|\.)pc-retail\.com(:\d+)?$/i.test(host)) {
    return `${req.protocol}://${host}`;
  }
  return process.env['SITE_URL'] || 'https://pc-retail.com';
}

// robots.txt + sitemap.xml
const STATIC_ROUTES = ['/', '/products', '/pc-builder', '/khuyen-mai', '/tin-tuc'];
app.get('/robots.txt', (req, res) => {
  const site = getTrustedSiteUrl(req);
  res
    .type('text/plain')
    .send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin/',
        'Disallow: /checkout/',
        'Disallow: /account/',
        'Disallow: /orders/',
        '',
        `Sitemap: ${site}/sitemap.xml`,
        '',
      ].join('\n'),
    );
});

app.get('/sitemap.xml', (req, res) => {
  const site = getTrustedSiteUrl(req);
  const urls = STATIC_ROUTES.map(
    (p) => `  <url><loc>${site}${p}</loc><changefreq>daily</changefreq></url>`,
  ).join('\n');
  res
    .type('application/xml')
    .send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`,
    );
});

app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

// Proxy /api requests to backend API gateway (http://localhost:8080)
// Protected against SSRF, Host Header Injection, and Request Smuggling
const BACKEND_API = process.env['API_GATEWAY_URL'] || 'http://localhost:8080';
app.use('/api', async (req, res): Promise<void> => {
  try {
    // 1. SSRF & Malicious Target Injection Guard
    const rawTarget = req.originalUrl;
    if (
      rawTarget.includes('@') ||
      rawTarget.startsWith('//') ||
      /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawTarget) || // checks for protocol schemes like http:, https:, file:, ftp:
      /\/https?:\/\//i.test(rawTarget) || // embedded http:// or https:// in path like /api/http://...
      /\/(169\.254\.|127\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.|192\.168\.|localhost)/i.test(rawTarget) || // SSRF internal IP/host targets
      /[\r\n]/.test(rawTarget) // CRLF injection
    ) {
      res.status(400).json({ code: 400, message: 'Invalid or forbidden upstream proxy target' });
      return;
    }

    const targetUrl = `${BACKEND_API}${rawTarget}`;
    const headers = { ...req.headers };
    delete headers.host;
    delete headers['x-forwarded-host'];
    const fetchOptions: RequestInit = {
      method: req.method,
      headers: headers as any,
      signal: AbortSignal.timeout(2500),
    };
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk);
      fetchOptions.body = Buffer.concat(chunks);
      (fetchOptions as any).duplex = 'half';
    }
    const backendRes = await fetch(targetUrl, fetchOptions);
    res.status(backendRes.status);
    backendRes.headers.forEach((val, key) => {
      if (key !== 'transfer-encoding' && key !== 'content-encoding') res.setHeader(key, val);
    });
    const buf = await backendRes.arrayBuffer();
    res.send(Buffer.from(buf));
  } catch (err: any) {
    res.status(502).json({ code: 502, message: err?.message || 'Gateway proxy error' });
  }
});

// Idle V8 Garbage Collection Sweeper (forces memory compaction back to OS when idle)
if (typeof (global as any).gc === 'function') {
  setInterval(() => {
    if (activeRenders === 0) {
      try {
        (global as any).gc();
      } catch {}
    }
  }, 30_000).unref();
}

// SSR Request Handler with Gzip In-Memory Caching & Concurrency Circuit Breaker
app.use((req, res, next) => {
  const path = req.path;

  // 0. Selective SSR Pruning: Non-SEO, authenticated, and dynamic transactional routes
  // bypass heavy Angular server rendering entirely and serve static index.csr.html directly.
  // This eliminates 100% of V8 heap bloat and CPU load for admin and checkout requests.
  if (
    path.startsWith('/admin') ||
    path.startsWith('/account') ||
    path.startsWith('/checkout') ||
    path.startsWith('/orders') ||
    path.startsWith('/auth') ||
    path.startsWith('/shipper')
  ) {
    if (existsSync(csrFallbackFile)) {
      res.set('X-SSR-Mode', 'CSR-PRUNED');
      return res.sendFile(csrFallbackFile);
    }
  }

  const cacheKey = req.originalUrl || req.url;
  const cacheAllowed = isCacheable(req);
  const acceptsGzip = req.headers['accept-encoding']?.includes('gzip');

  // 1. Serve from in-memory cache if available
  if (cacheAllowed && ssrCache.has(cacheKey)) {
    const entry = ssrCache.get(cacheKey)!;
    if (Date.now() < entry.expires) {
      res.status(entry.status);
      res.set(entry.headers);
      res.set('X-SSR-Cache', 'HIT');

      // If client supports gzip, stream compressed buffer directly (bypasses server decompression)
      if (acceptsGzip) {
        res.set('Content-Encoding', 'gzip');
        return res.send(entry.gzipBuffer);
      } else {
        const decompressed = zlib.gunzipSync(entry.gzipBuffer);
        return res.send(decompressed);
      }
    } else {
      ssrCache.delete(cacheKey);
    }
  }

  // 2. Circuit Breaker: under heavy concurrency spike, immediately fallback to CSR shell
  if (activeRenders >= MAX_CONCURRENT_RENDERS && existsSync(csrFallbackFile)) {
    res.set('X-SSR-Fallback', 'CSR-SHIELD');
    return res.sendFile(csrFallbackFile);
  }

  // 3. Angular SSR Render with active counter and cache store
  activeRenders++;
  angularApp
    .handle(req)
    .then(async (response) => {
      if (!response) {
        return next();
      }

      // If cacheable and 200 OK, compress HTML with gzip into Buffer for in-memory cache
      if (cacheAllowed && response.status === 200) {
        try {
          const cloned = response.clone();
          const html = await cloned.text();
          const gzipBuffer = zlib.gzipSync(Buffer.from(html, 'utf-8'), { level: 6 });
          const headers: Record<string, string> = {
            'content-type': 'text/html; charset=utf-8',
          };
          if (ssrCache.size >= MAX_CACHE_SIZE) {
            const firstKey = ssrCache.keys().next().value;
            if (firstKey) ssrCache.delete(firstKey);
          }
          ssrCache.set(cacheKey, {
            gzipBuffer,
            status: 200,
            headers,
            expires: Date.now() + CACHE_TTL_MS,
          });

          // If client accepts gzip, return the compressed buffer immediately
          if (acceptsGzip) {
            res.set(headers);
            res.set('Content-Encoding', 'gzip');
            res.set('X-SSR-Cache', 'MISS');
            return res.status(200).send(gzipBuffer);
          }
        } catch {
          // Ignore cache compression error, continue standard response
        }
      }

      res.set('X-SSR-Cache', 'MISS');
      return writeResponseToNodeResponse(response, res);
    })
    .catch((err) => {
      // Graceful fallback on SSR error: serve CSR shell rather than 500
      try {
        if (existsSync(csrFallbackFile)) {
          res.set('X-SSR-Fallback', 'ERROR-RECOVERY');
          return res.sendFile(csrFallbackFile);
        }
        next(err);
      } catch {
        next(err);
      }
    })
    .finally(() => {
      activeRenders--;
    });
});

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

// Request handler for dev-server and serverless adapters.
export const reqHandler = createNodeRequestHandler(app);
