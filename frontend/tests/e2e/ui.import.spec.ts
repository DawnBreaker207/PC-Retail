import { test, expect } from '@playwright/test';
import * as path from 'path';

const UI = process.env.E2E_UI_URL || 'http://localhost:4200';

async function loginAsAdmin(page: any) {
  await page.goto(`${UI}/auth/login?returnUrl=/admin/products`);
  await page.locator('#email').fill('admin@pc-retail.com');
  await page.locator('#password').fill('AdminPassword123!');
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/admin\/products/, { timeout: 15000 });
}

test.describe('Admin File Import Simulation', () => {
  test('Admin simulates uploading an Excel batch SKU file via browser UI', async ({ page }) => {
    // 1. Log in as Administrator and navigate directly to products admin page
    await loginAsAdmin(page);

    // 2. Click "Nhập từ Excel" button
    const importBtn = page.locator('button', { hasText: 'Nhập từ Excel' });
    await expect(importBtn).toBeVisible({ timeout: 5000 });
    await importBtn.click();

    // 3. Verify Import Modal opens
    await expect(page.locator('text=Nhập dữ liệu sản phẩm từ Excel')).toBeVisible({ timeout: 5000 });

    // 4. Locate file input and simulate attaching test_sku_import.xlsx
    const fileInput = page.locator('input[type="file"]');
    const fixturePath = path.resolve(__dirname, 'fixtures/test_sku_import.xlsx');
    await fileInput.setInputFiles(fixturePath);

    // 5. Verify file selection preview appears with file name and size
    await expect(page.locator('text=test_sku_import.xlsx')).toBeVisible({ timeout: 5000 });

    // 6. Click "Bắt đầu nhập dữ liệu" button
    const submitBtn = page.locator('button', { hasText: 'Bắt đầu nhập dữ liệu' });
    await expect(submitBtn).toBeEnabled();
    await submitBtn.click();

    // 7. Verify success toast notification
    await expect(
      page.locator('text=Đã gửi tác vụ nhập sản phẩm hàng loạt thành công!')
    ).toBeVisible({ timeout: 15000 });

    // 8. Verify modal closes automatically after submission
    await expect(page.locator('text=Nhập dữ liệu sản phẩm từ Excel')).not.toBeVisible({ timeout: 5000 });

    // 9. Search for imported SKU in the table
    const searchInput = page.locator('input[placeholder*="Tìm theo tên"]');
    await searchInput.fill('Bàn phím cơ AKKO E2E Test');
    await searchInput.press('Enter');

    // Small delay to allow table refresh or batch async ingestion to reflect
    await page.waitForTimeout(1000);
  });
});
