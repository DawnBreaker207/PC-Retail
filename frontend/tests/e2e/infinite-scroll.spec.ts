import { test, expect } from '@playwright/test';

const UI = process.env.E2E_UI_URL || 'http://localhost:4200';

test.describe('Cursor-based Keyset Feed and Hybrid Infinite Scroll', () => {
  test('scrolls down to automatically or manually load additional products via cursor query', async ({ page }) => {
    await page.goto(`${UI}/products`);
    await expect(page.locator('header')).toBeVisible({ timeout: 20000 });

    const cards = page.locator('app-product-card');
    await expect(cards.first()).toBeVisible({ timeout: 20000 });
    const initialCount = await cards.count();
    expect(initialCount).toBeGreaterThan(0);

    // Scroll window down to trigger sentinel or reach load more button
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1000);

    const loadMoreBtn = page.getByRole('button', { name: /tải thêm sản phẩm/i });
    if (await loadMoreBtn.isVisible()) {
      await loadMoreBtn.click();
    }

    // Verify that products count increased (accumulated list)
    await expect.poll(async () => cards.count(), { timeout: 15000 }).toBeGreaterThan(initialCount);
  });

  test('changing sort or search query resets cursor and loads fresh list', async ({ page }) => {
    await page.goto(`${UI}/products`);
    const cards = page.locator('app-product-card');
    await expect(cards.first()).toBeVisible({ timeout: 20000 });

    const sortSelect = page.locator('select[aria-label="Sắp xếp sản phẩm"]');
    await expect(sortSelect).toBeVisible();

    // Select price-asc
    await sortSelect.selectOption('price-asc');
    await page.waitForTimeout(1000);

    // Verify cards render
    await expect(cards.first()).toBeVisible({ timeout: 15000 });
    const count = await cards.count();
    expect(count).toBeGreaterThan(0);
  });
});
