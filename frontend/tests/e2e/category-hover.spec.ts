import { test, expect } from '@playwright/test';

const UI = process.env.E2E_UI_URL || 'http://localhost:4200';

test.describe('Category Sidebar & Flyout Mega-Menu Hover Verification', () => {
  test('Hovering over "Tai Nghe" reveals rich flyout mega-menu with subcategories, brands, and price filters', async ({ page }) => {
    await page.goto(`${UI}/`);
    await page.waitForLoadState('networkidle');

    // 1. Locate the "Tai Nghe" category item in the sidebar
    const taiNgheItem = page.locator('app-category-sidebar li a', { hasText: 'Tai Nghe' }).first();
    await expect(taiNgheItem).toBeVisible({ timeout: 10000 });

    // 2. Hover over "Tai Nghe"
    await taiNgheItem.hover();

    // 3. Verify the flyout mega-menu panel is displayed
    const megaMenuPanel = page.locator('app-category-sidebar .animate-in');
    await expect(megaMenuPanel).toBeVisible({ timeout: 5000 });

    // 4. Verify subcategories inside the mega-menu
    await expect(megaMenuPanel.locator('text=Kiểu tai nghe')).toBeVisible();
    await expect(megaMenuPanel.locator('text=Tai nghe Gaming chụp tai')).toBeVisible();
    await expect(megaMenuPanel.locator('text=Tai nghe Gaming không dây').first()).toBeVisible();
    await expect(megaMenuPanel.locator('text=Thương hiệu nổi tiếng')).toBeVisible();
    await expect(megaMenuPanel.locator('text=Tai nghe Logitech G')).toBeVisible();
    await expect(megaMenuPanel.locator('text=Tai nghe Razer')).toBeVisible();
    await expect(megaMenuPanel.locator('p', { hasText: 'TAI NGHE GAMING KHÔNG DÂY' })).toBeVisible();

    // 5. Click on "Tai nghe Gaming không dây" to verify navigation
    await megaMenuPanel.locator('text=Tai nghe Gaming không dây').first().click();
    await expect(page).toHaveURL(/products\?category=tai-nghe-gaming/, { timeout: 10000 });

    // 6. Verify products are loaded on the catalog page
    await expect(page.locator('app-product-card').first()).toBeVisible({ timeout: 10000 });
  });

  test('Hovering over other previously missing categories (Case, Nguồn, Tản / Ghế - Bàn) also shows mega-menu', async ({ page }) => {
    await page.goto(`${UI}/`);
    await page.waitForLoadState('networkidle');

    // Hover over Case, Nguồn, Tản
    const caseItem = page.locator('app-category-sidebar li a', { hasText: 'Case, Nguồn, Tản' }).first();
    await caseItem.hover();
    await expect(page.locator('text=Vỏ máy tính (Case)')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=TẢN NHIỆT NƯỚC AIO 360')).toBeVisible({ timeout: 5000 });

    // Hover over Ghế - Bàn
    const gheBanItem = page.locator('app-category-sidebar li a', { hasText: 'Ghế - Bàn' }).first();
    await gheBanItem.hover();
    await expect(page.locator('text=Ghế công thái học & Gaming')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Bàn nâng hạ tự động')).toBeVisible({ timeout: 5000 });
  });
});
