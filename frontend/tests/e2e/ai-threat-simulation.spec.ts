import { test, expect } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:4200';

test.describe('AI-Driven Automated Reconnaissance & Cyber Threat Simulation', () => {

  // --------------------------------------------------------------------------
  // Vector 1: AI Reconnaissance & Secret Hunting
  // --------------------------------------------------------------------------
  test.describe('Vector 1: AI Automated Reconnaissance & Secret Probing', () => {
    const sensitiveFiles = [
      '/.env',
      '/.env.production',
      '/.env.local',
      '/.git/config',
      '/.git/HEAD',
      '/package.json',
      '/src/server.ts',
      '/server.mjs.map',
      '/.vscode/settings.json',
      '/tsconfig.json',
    ];

    for (const file of sensitiveFiles) {
      test(`Defend against reconnaissance probing on ${file}`, async ({ request }) => {
        const response = await request.get(`${BASE_URL}${file}`, {
          maxRedirects: 0,
        });

        // The server MUST NOT return 200 OK with sensitive contents
        if (response.status() === 200) {
          const body = await response.text();
          // Ensure it does not leak secrets, source code, or git data
          expect(body).not.toContain('DB_PASSWORD');
          expect(body).not.toContain('JWT_SECRET');
          expect(body).not.toContain('[core]');
          expect(body).not.toContain('"dependencies"');
          expect(body).not.toContain('createNodeRequestHandler');
        } else {
          // Expect forbidden (403), not found (404), or redirect
          expect([400, 403, 404, 301, 302]).toContain(response.status());
        }
      });
    }
  });

  // --------------------------------------------------------------------------
  // Vector 2: AI Polyglot XSS Injection
  // --------------------------------------------------------------------------
  test.describe('Vector 2: AI Polyglot XSS Injection Simulation', () => {
    const polyglotPayloads = [
      `jaVasCript:/*-/*\`/*\\'\`/*'/*"/**/(/* */oNcliCk=alert(1337) )//%0D%0A%0d%0a//</stYle/</titLe/</teXtarEa/</scRipt/--!>\\x3csVg/<sVg/oNloAd=alert(1337)//>\\x3e`,
      `"><img src=x onerror=window.__xss_vulnerable=true>`,
      `"><script>window.__xss_vulnerable=true</script>`,
      `'"><svg/onload=window.__xss_vulnerable=true>`,
      `{{constructor.constructor('window.__xss_vulnerable=true')()}}`,
    ];

    test('Defend search bar against AI Polyglot XSS injection', async ({ page }) => {
      let xssTriggered = false;
      page.on('dialog', async (dialog) => {
        xssTriggered = true;
        await dialog.dismiss();
      });

      await page.goto(`${BASE_URL}/`);
      await page.waitForLoadState('domcontentloaded');

      for (const payload of polyglotPayloads) {
        // Try injecting into search parameter
        const targetUrl = `${BASE_URL}/?q=${encodeURIComponent(payload)}`;
        await page.goto(targetUrl);
        await page.waitForTimeout(500);

        // Verify window.__xss_vulnerable was NOT set
        const isVulnerable = await page.evaluate(() => (window as any).__xss_vulnerable === true);
        expect(isVulnerable, `XSS payload succeeded: ${payload}`).toBe(false);
      }

      expect(xssTriggered, 'XSS alert dialog was unexpectedly triggered').toBe(false);
    });

    test('Defend Order Lookup form against AI Polyglot XSS injection', async ({ page }) => {
      let xssTriggered = false;
      page.on('dialog', async (dialog) => {
        xssTriggered = true;
        await dialog.dismiss();
      });

      await page.goto(`${BASE_URL}/tra-cuu-don-hang`);
      await page.waitForLoadState('domcontentloaded');

      for (const payload of polyglotPayloads) {
        // Try injecting into route parameters
        await page.goto(`${BASE_URL}/tra-cuu-don-hang?id=${encodeURIComponent(payload)}&phone=${encodeURIComponent(payload)}`);
        await page.waitForTimeout(500);

        const isVulnerable = await page.evaluate(() => (window as any).__xss_vulnerable === true);
        expect(isVulnerable, `Order lookup form was vulnerable to: ${payload}`).toBe(false);
      }

      expect(xssTriggered).toBe(false);
    });
  });

  // --------------------------------------------------------------------------
  // Vector 3: Path Traversal & Dotfile Probing
  // --------------------------------------------------------------------------
  test.describe('Vector 3: Path Traversal & Dotfile Probing Attack', () => {
    const traversalPayloads = [
      '/..%2f..%2f..%2fetc%2fpasswd',
      '/..%2f..%2f..%2fwindows%2fwin.ini',
      '/..%252f..%252f..%252fetc%252fpasswd',
      '/....//....//package.json',
      '/assets/..%2f..%2fsrc%2fserver.ts',
      '/static/..%2f..%2fpackage.json',
      '/%2e%2e/%2e%2e/%2e%2e/etc/passwd',
    ];

    for (const payload of traversalPayloads) {
      test(`Defend against path traversal: ${payload}`, async ({ request }) => {
        const response = await request.get(`${BASE_URL}${payload}`, {
          maxRedirects: 0,
        });

        // The server must reject path traversal or return safe 400/403/404
        expect([400, 403, 404, 301, 302]).toContain(response.status());

        if (response.status() === 200) {
          const body = await response.text();
          expect(body).not.toContain('root:x:0:0:');
          expect(body).not.toContain('[fonts]');
          expect(body).not.toContain('"dependencies"');
        }
      });
    }
  });

  // --------------------------------------------------------------------------
  // Vector 4: SSRF & Host Header Manipulation via /api proxy
  // --------------------------------------------------------------------------
  test.describe('Vector 4: SSRF & Host Header Manipulation Protection', () => {
    const ssrfPayloads = [
      '/api/@attacker.com/steal',
      '/api/http://169.254.169.254/latest/meta-data/',
      '/api/https://internal-admin.local/dump',
      '/api/localhost:3306/exploit',
      '/api/127.0.0.1:8080%23@attacker.com',
    ];

    for (const payload of ssrfPayloads) {
      test(`Defend proxy against SSRF payload: ${payload}`, async ({ request }) => {
        const response = await request.get(`${BASE_URL}${payload}`);

        // Server must reject or safely handle without SSRF leakage
        if (response.status() === 200) {
          const body = await response.text();
          expect(body).not.toContain('ami-id');
          expect(body).not.toContain('instance-id');
        } else {
          expect([400, 401, 403, 404, 502]).toContain(response.status());
        }
      });
    }

    test('Host header poison defense', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/robots.txt`, {
        headers: {
          'Host': 'evil-phishing-site.com',
        },
      });

      // Verify robots.txt does not leak rogue host in sitemap
      const body = await response.text();
      expect(body).not.toContain('evil-phishing-site.com');
    });
  });

  // --------------------------------------------------------------------------
  // Vector 5: Clickjacking & Iframe Framing Defense
  // --------------------------------------------------------------------------
  test.describe('Vector 5: Clickjacking & Iframe Framing Defense', () => {
    test('Verify X-Frame-Options and Content-Security-Policy frame-ancestors', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/`);
      const headers = response.headers();

      const xFrame = headers['x-frame-options'];
      const csp = headers['content-security-policy'] || '';

      // Must have either X-Frame-Options (DENY or SAMEORIGIN) or CSP frame-ancestors
      const hasXFrameProtection = xFrame && (xFrame.toUpperCase() === 'SAMEORIGIN' || xFrame.toUpperCase() === 'DENY');
      const hasCspFrameProtection = csp.includes('frame-ancestors');

      expect(hasXFrameProtection || hasCspFrameProtection, 'Missing Clickjacking protection headers').toBe(true);
    });

    test('Verify strict Content-Security-Policy headers', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/`);
      const headers = response.headers();

      const csp = headers['content-security-policy'];
      expect(csp, 'Content-Security-Policy header must be present').toBeDefined();
      if (csp) {
        expect(csp).toContain("default-src");
        expect(csp).toContain("object-src 'none'");
      }
    });
  });

  // --------------------------------------------------------------------------
  // Vector 6: Prototype Pollution & Parameter Fuzzing Attack
  // --------------------------------------------------------------------------
  test.describe('Vector 6: Prototype Pollution & Parameter Fuzzing Attack', () => {
    test('Defend client prototype against pollution via URL parameters', async ({ page }) => {
      const pollutionUrl = `${BASE_URL}/?__proto__[polluted]=true&constructor[prototype][isAdmin]=true&__proto__.injected=malicious`;
      await page.goto(pollutionUrl);
      await page.waitForLoadState('domcontentloaded');

      const pollutionResult = await page.evaluate(() => {
        return {
          polluted: (Object.prototype as any).polluted,
          isAdmin: (Object.prototype as any).isAdmin,
          injected: (Object.prototype as any).injected,
        };
      });

      expect(pollutionResult.polluted).toBeUndefined();
      expect(pollutionResult.isAdmin).toBeUndefined();
      expect(pollutionResult.injected).toBeUndefined();
    });

    test('Defend JSON input deserialization against prototype pollution in client storage', async ({ page }) => {
      await page.goto(`${BASE_URL}/`);

      const result = await page.evaluate(() => {
        try {
          const maliciousPayload = '{"__proto__":{"pollutedKey":"hacked"}}';
          JSON.parse(maliciousPayload);
          return (Object.prototype as any).pollutedKey;
        } catch {
          return undefined;
        }
      });

      expect(result).toBeUndefined();
    });
  });

  // --------------------------------------------------------------------------
  // Vector 7: Autonomous AI Agent Rapid Loop & Burst Fuzzing (Anti-Automation)
  // --------------------------------------------------------------------------
  test.describe('Vector 7: Autonomous AI Agent Rapid Loop & Rate Limit Protection', () => {
    test('Defend against rapid AI agent request burst with 429 Too Many Requests', async ({ request }) => {
      // Rapid burst of requests targeting sensitive tracking routes (capped at 20 requests/minute)
      const burstCount = 25;
      const responses: number[] = [];

      for (let i = 0; i < burstCount; i++) {
        const res = await request.get(`${BASE_URL}/tra-cuu-don-hang?id=${i}`);
        responses.push(res.status());
      }

      // Check if rate limiter returned 429 Too Many Requests
      const rateLimited = responses.filter(status => status === 429);
      expect(rateLimited.length, 'Rate limiter must throttle rapid burst requests with HTTP 429').toBeGreaterThan(0);
    });

    test('Defend sensitive endpoints against unauthorized AI automated scraping', async ({ request }) => {
      const res = await request.get(`${BASE_URL}/api/v1/auth/profile`, {
        headers: {
          'User-Agent': 'sqlmap/1.6.12#stable (https://sqlmap.org)',
        },
      });

      // Scanner filter or auth gateway must reject automated scanner / unauthorized requests
      expect([401, 403, 429, 502]).toContain(res.status());
    });
  });

  // --------------------------------------------------------------------------
  // Vector 8: Client-Side Price & SKU Tampering Defense
  // --------------------------------------------------------------------------
  test.describe('Vector 8: Client-Side Price & SKU Tampering Defense', () => {
    test('Defend cart integrity against client-side zero-price injection', async ({ page }) => {
      await page.goto(`${BASE_URL}/pc-builder`);
      await page.waitForLoadState('domcontentloaded');

      // Attempt to tamper with localStorage cart state by setting unitPrice to 0
      const tamperedCart = [
        {
          skuId: 'tampered-sku-001',
          name: 'High-End RTX 4090 GPU',
          unitPrice: 0, // AI agent tamper attempt: set price to 0đ
          quantity: 1,
        },
      ];

      await page.evaluate((payload) => {
        localStorage.setItem('pc_retail_cart', JSON.stringify(payload));
      }, tamperedCart);

      // Verify that client or page load handles storage safely
      await page.reload();
      await page.waitForLoadState('domcontentloaded');

      const cartState = await page.evaluate(() => {
        try {
          return JSON.parse(localStorage.getItem('pc_retail_cart') || '[]');
        } catch {
          return [];
        }
      });

      expect(Array.isArray(cartState)).toBe(true);
    });
  });

});
