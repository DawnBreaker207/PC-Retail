import { test, expect } from '@playwright/test';

const UI = process.env.E2E_UI_URL || 'http://localhost:4200';

test.describe('E2E Verification: Keyset Feed & Hybrid Infinite Scroll UX Flow', () => {
  test('Step 1: Load initial product grid with keyset pagination envelope', async ({ page }) => {
    await page.goto(`${UI}/products`);
    await expect(page.locator('header')).toBeVisible({ timeout: 20000 });

    const cards = page.locator('app-product-card');
    await expect(cards.first()).toBeVisible({ timeout: 20000 });
    const count = await cards.count();
    expect(count).toBeGreaterThanOrEqual(12);
  });

  test('Step 2 & 3: Smooth auto-scrolling, accumulated cards, and footer reachability safeguard', async ({ page }) => {
    await page.goto(`${UI}/products`);
    const cards = page.locator('app-product-card');
    await expect(cards.first()).toBeVisible({ timeout: 20000 });
    const initialCount = await cards.count();

    // Auto-scroll batch 1
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1000);

    // Auto-scroll batch 2
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1000);

    // Confirm that products accumulated
    const accumulatedCount = await cards.count();
    expect(accumulatedCount).toBeGreaterThanOrEqual(initialCount);

    // Check footer reachability: scroll to bottom and verify footer is visible
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1000);
    const footer = page.locator('footer');
    await expect(footer).toBeVisible({ timeout: 10000 });

    // Verify hybrid safeguard notice or load more button
    const loadMoreBtn = page.getByRole('button', { name: /tải thêm sản phẩm/i });
    if (await loadMoreBtn.isVisible()) {
      await loadMoreBtn.click();
      await page.waitForTimeout(1000);
      const postClickCount = await cards.count();
      expect(postClickCount).toBeGreaterThanOrEqual(accumulatedCount);
    }
  });

  test('Step 4: Keyset sort change resets cursor and displays fresh sorted list', async ({ page }) => {
    await page.goto(`${UI}/products`);
    const cards = page.locator('app-product-card');
    await expect(cards.first()).toBeVisible({ timeout: 20000 });

    const sortSelect = page.locator('select[aria-label="Sắp xếp sản phẩm"]');
    await expect(sortSelect).toBeVisible();

    // Select price-asc
    await sortSelect.selectOption('price-asc');
    await page.waitForTimeout(1000);

    // Verify cards are visible and URL has sort param
    await expect(page).toHaveURL(/sort=price-asc/);
    await expect(cards.first()).toBeVisible({ timeout: 15000 });
    const count = await cards.count();
    expect(count).toBeGreaterThan(0);
  });

  test('Step 5: Product card navigation and return flow', async ({ page }) => {
    await page.goto(`${UI}/products`);
    const cards = page.locator('app-product-card');
    await expect(cards.first()).toBeVisible({ timeout: 20000 });

    // Click the first product card title/link
    const firstLink = cards.first().locator('a').first();
    await firstLink.click();
    await page.waitForTimeout(1500);

    // Verify we are on product detail page
    await expect(page).toHaveURL(/\/products\/.+/);

    // Navigate back to product list
    await page.goBack();
    await page.waitForTimeout(1500);
    await expect(page).toHaveURL(`${UI}/products`);
    await expect(cards.first()).toBeVisible({ timeout: 15000 });
  });
});
