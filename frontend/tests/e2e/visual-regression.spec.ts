import { test, expect } from '@playwright/test';

test.describe('Visual Regression & Pixel Snapshot Testing', () => {
  const BASE_URL = process.env['PLAYWRIGHT_TEST_BASE_URL'] || 'http://localhost:4200';

  test.beforeEach(async ({ page }) => {
    // Disable CSS animations & transitions to avoid flaky visual comparisons
    await page.addInitScript(() => {
      const style = document.createElement('style');
      style.innerHTML = `
        *, *::before, *::after {
          transition-property: none !important;
          transform: none !important;
          animation: none !important;
        }
      `;
      document.head.appendChild(style);
    });
  });

  test('1. Visual Snapshot - Home Page Hero & Flash Sale UI', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // Mock backend requests to prevent gateway timeouts
    await page.route('**/api/**', async (route) => {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [] }) });
    });
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('load');

    // Wait for header and hero components
    const header = page.locator('header').first();
    await expect(header).toBeVisible({ timeout: 15000 });

    // Verify visual snapshot of header navigation
    await expect(header).toHaveScreenshot('header-desktop.png', {
      maxDiffPixelRatio: 0.05,
      animations: 'disabled',
    });
  });

  test('2. Visual Snapshot - PC Builder Slot Layout & HUD', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.route('**/api/**', async (route) => {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [] }) });
    });
    await page.goto(`${BASE_URL}/pc-builder`, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('load');

    // Wait for the slot list container
    const builderContainer = page.locator('app-slot-list, .pc-builder-container').first();
    await expect(builderContainer).toBeVisible({ timeout: 15000 });

    // Capture visual snapshot of the PC Builder interactive area
    await expect(builderContainer).toHaveScreenshot('pc-builder-slots.png', {
      maxDiffPixelRatio: 0.1,
      animations: 'disabled',
    });
  });

  test('3. Visual Snapshot - Mobile Responsive Viewport (375px)', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.route('**/api/**', async (route) => {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [] }) });
    });
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('load');

    const header = page.locator('header').first();
    await expect(header).toBeVisible({ timeout: 15000 });

    await expect(header).toHaveScreenshot('header-mobile.png', {
      maxDiffPixelRatio: 0.05,
      animations: 'disabled',
    });
  });
});
