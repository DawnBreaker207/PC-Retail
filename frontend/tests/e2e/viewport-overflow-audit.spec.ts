import { test, expect } from '@playwright/test';
import { ADMIN } from './auth.helper';

const VIEWPORTS = [
  { name: 'Desktop 1440px', width: 1440, height: 900 },
  { name: 'Tablet 768px', width: 768, height: 1024 },
  { name: 'Mobile 375px', width: 375, height: 812 },
];

const PUBLIC_ROUTES = [
  { name: 'Home Page', path: '/' },
  { name: 'Order Lookup Page', path: '/tra-cuu-don-hang' },
  { name: 'Warranty RMA Page', path: '/tra-cuu-bao-hanh' },
  { name: 'Showroom Page', path: '/he-thong-showroom' },
  { name: 'PC Builder Page', path: '/pc-builder/custom' },
  { name: 'PC Builder Templates', path: '/pc-builder/templates' },
  { name: 'Shopping Cart Page', path: '/gio-hang' },
];

const ADMIN_ROUTES = [
  { name: 'Admin Dashboard', path: '/admin' },
  { name: 'Admin Products', path: '/admin/products' },
  { name: 'Admin Flash Sales', path: '/admin/flash-sales' },
  { name: 'Admin Stores', path: '/admin/stores' },
];

test.describe('Responsive Layout Horizontal Overflow Audit (1440px, 768px, 375px)', () => {

  for (const vp of VIEWPORTS) {
    test.describe(`${vp.name} (${vp.width}x${vp.height})`, () => {

      for (const route of PUBLIC_ROUTES) {
        test(`Audit overflow on ${route.name} (${route.path})`, async ({ page }) => {
          await page.setViewportSize({ width: vp.width, height: vp.height });

          // Mock potential API errors cleanly
          await page.route('**/api/v1/**', async (r) => {
            const url = r.request().url();
            if (url.includes('/builder/')) {
              return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [], content: [] }) });
            }
            if (url.includes('/cart')) {
              return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { items: [], totalAmount: 0 } }) });
            }
            return r.continue().catch(() => {});
          });

          await page.goto(`http://localhost:4200${route.path}`);
          await page.waitForLoadState('domcontentloaded');
          await page.waitForTimeout(1000);

          const overflowInfo = await page.evaluate(() => {
            const docWidth = document.documentElement.clientWidth;
            const scrollWidth = document.documentElement.scrollWidth;
            const bodyScrollWidth = document.body ? document.body.scrollWidth : 0;
            const isOverflowing = scrollWidth > docWidth || bodyScrollWidth > docWidth;

            let offendingElement = null;
            if (isOverflowing) {
              const allElements = Array.from(document.querySelectorAll('*'));
              for (const el of allElements) {
                const rect = el.getBoundingClientRect();
                if (rect.right > docWidth + 1) {
                  offendingElement = {
                    tag: el.tagName,
                    class: (el as HTMLElement).className,
                    right: rect.right,
                    docWidth,
                  };
                  break;
                }
              }
            }

            return {
              isOverflowing,
              docWidth,
              scrollWidth,
              bodyScrollWidth,
              offendingElement,
            };
          });

          expect(overflowInfo.isOverflowing, `Horizontal overflow detected on ${route.path} at ${vp.name}: ${JSON.stringify(overflowInfo)}`).toBe(false);
        });
      }

      for (const adminRoute of ADMIN_ROUTES) {
        test(`Audit overflow on Admin ${adminRoute.name} (${adminRoute.path})`, async ({ page }) => {
          await page.setViewportSize({ width: vp.width, height: vp.height });

          const token = ADMIN();
          await page.addInitScript((jwt: string) => {
            const session = {
              accessToken: jwt,
              refreshToken: jwt,
              user: {
                id: 1,
                fullName: 'Admin Quản Trị',
                email: 'admin@pc-retail.com',
                systemRole: 'ADMIN',
              },
            };
            localStorage.setItem('pc-retail-session', JSON.stringify(session));
          }, token);

          await page.route('**/api/v1/**', async (r) => {
            const url = r.request().url();
            if (url.includes('flash-sales')) {
              return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [] }) });
            }
            if (url.includes('stores')) {
              return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [] }) });
            }
            if (url.includes('products')) {
              return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { content: [], totalElements: 0 } }) });
            }
            if (url.includes('reports') || url.includes('dashboard')) {
              return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: {} }) });
            }
            return r.fulfill({
              status: 200,
              contentType: 'application/json',
              body: JSON.stringify({ data: { user: { systemRole: 'ADMIN' } } }),
            });
          });

          await page.goto(`http://localhost:4200${adminRoute.path}`);
          await page.waitForLoadState('domcontentloaded');
          await page.waitForTimeout(1000);

          const overflowInfo = await page.evaluate(() => {
            const docWidth = document.documentElement.clientWidth;
            const scrollWidth = document.documentElement.scrollWidth;
            const bodyScrollWidth = document.body ? document.body.scrollWidth : 0;
            const isOverflowing = scrollWidth > docWidth || bodyScrollWidth > docWidth;

            let offendingElement = null;
            if (isOverflowing) {
              const allElements = Array.from(document.querySelectorAll('*'));
              for (const el of allElements) {
                const rect = el.getBoundingClientRect();
                if (rect.right > docWidth + 1) {
                  offendingElement = {
                    tag: el.tagName,
                    class: (el as HTMLElement).className,
                    right: rect.right,
                    docWidth,
                  };
                  break;
                }
              }
            }

            return {
              isOverflowing,
              docWidth,
              scrollWidth,
              bodyScrollWidth,
              offendingElement,
            };
          });

          expect(overflowInfo.isOverflowing, `Horizontal overflow detected on ${adminRoute.path} at ${vp.name}: ${JSON.stringify(overflowInfo)}`).toBe(false);
        });
      }

    });
  }

});
