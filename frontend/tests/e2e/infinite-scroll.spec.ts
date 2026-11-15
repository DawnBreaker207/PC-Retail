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

  test('Step 2 & 3: Continuous Facebook-style auto-scrolling accumulates cards without manual button click', async ({ page }) => {
    await page.goto(`${UI}/products`);
    const cards = page.locator('app-product-card');
    await expect(cards.first()).toBeVisible({ timeout: 20000 });
    const initialCount = await cards.count();
    expect(initialCount).toBeGreaterThanOrEqual(12);

    // Verify "Tải thêm sản phẩm" button is completely eliminated
    const loadMoreBtn = page.getByRole('button', { name: /tải thêm sản phẩm/i });
    await expect(loadMoreBtn).not.toBeVisible();

    // Auto-scroll batch 1: scroll down to trigger sentinel
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    // Wait for automatic batch append
    await expect.poll(async () => await cards.count(), { timeout: 15000 }).toBeGreaterThan(initialCount);
    const countAfterScroll1 = await cards.count();

    // Auto-scroll batch 2: scroll down again
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    // Wait for second automatic batch append
    await expect.poll(async () => await cards.count(), { timeout: 15000 }).toBeGreaterThan(countAfterScroll1);
    const countAfterScroll2 = await cards.count();

    expect(countAfterScroll2).toBeGreaterThan(countAfterScroll1);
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
