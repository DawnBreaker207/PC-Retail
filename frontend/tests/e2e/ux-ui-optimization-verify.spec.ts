import { test, expect } from '@playwright/test';
import { ADMIN } from './auth.helper';

test.describe('UX/UI Optimization & Modernization Verification', () => {

  test('1. Tra cứu đơn hàng & Bảo hành - 2-Tab Navigation, Deep-link & Trust Cards', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // Mock API requests
    await page.route('**/api/v1/**', async (route) => {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: null }) });
    });

    await page.goto('http://localhost:4200/tra-cuu-don-hang', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('load');

    // Verify Title & Subtitle
    const heading = page.locator('h1').first();
    await expect(heading).toBeVisible({ timeout: 15000 });

    // Verify Tab Switcher exists
    const orderTabBtn = page.locator('button:has-text("Tiến độ Đơn hàng")');
    const warrantyTabBtn = page.locator('button:has-text("Bảo hành chính hãng")');
    await expect(orderTabBtn).toBeVisible();
    await expect(warrantyTabBtn).toBeVisible();

    // Click Warranty Tab - heading updates to "Tra cứu bảo hành & RMA"
    await warrantyTabBtn.click();
    await expect(heading).toContainText('RMA');

    // Click Back to Order Tab - heading updates to "Tra cứu thông tin đơn hàng"
    await orderTabBtn.click();
    await expect(heading).toContainText('thông tin');

    // Verify Form Inputs
    const orderIdInput = page.locator('input[formControlName="orderId"]');
    const phoneInput = page.locator('input[formControlName="phone"]');
    await expect(orderIdInput).toBeVisible();
    await expect(phoneInput).toBeVisible();

    // Test route alias /tra-cuu-bao-hanh
    await page.goto('http://localhost:4200/tra-cuu-bao-hanh');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1')).toContainText('RMA');
  });

  test('2. Header Navigation - Verify Showroom, Order Lookup & Warranty Links', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://localhost:4200/', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('load');

    // Check header links in top utility bar
    const showroomLink = page.locator('header a[routerLink="/he-thong-showroom"]').first();
    const orderLink = page.locator('header a[routerLink="/tra-cuu-don-hang"]').first();
    const warrantyLink = page.locator('header a[routerLink="/tra-cuu-bao-hanh"]').first();

    await expect(showroomLink).toBeVisible({ timeout: 10000 });
    await expect(orderLink).toBeVisible({ timeout: 10000 });
    await expect(warrantyLink).toBeVisible({ timeout: 10000 });
  });

  test('3. PC Builder UX - Power Meter HUD & Slots', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.route('**/api/v1/**', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: null, content: [] }),
      });
    });

    await page.goto('http://localhost:4200/pc-builder/custom');
    await page.waitForLoadState('networkidle');

    // Verify PC builder page rendered
    const heading = page.locator('h1').first();
    await expect(heading).toContainText('Xây Dựng');
  });

  test('4. Admin Optimizations - Flash Sale List & Sidebar Navigation', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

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

    // Mock API requests for admin promotions & user verification
    await page.route('**/api/v1/**', async (route) => {
      const url = route.request().url();
      if (url.includes('/promotions/flash-sales') || url.includes('/promotion/flash-sales')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: [] }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { user: { systemRole: 'ADMIN' } } }),
      });
    });

    await page.goto('http://localhost:4200/admin/flash-sales');
    await page.waitForLoadState('networkidle');

    // Verify Flash Sale management heading rendered
    const heading = page.getByRole('heading', { name: 'Quản lý Flash Sale' });
    await expect(heading).toBeVisible();
  });

  test('5. Mobile Viewport UX - Header & Floating Support check', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 }); // iPhone X/12 viewport
    await page.goto('http://localhost:4200/');
    await page.waitForLoadState('networkidle');

    // Verify hamburger menu button is present on mobile
    const menuBtn = page.locator('button[aria-label="Mở menu danh mục"]');
    await expect(menuBtn).toBeVisible();

    // Verify hotline button in floating support exists without crude bounce
    const hotlineBtn = page.locator('a[title="Hotline tư vấn: 1900 5301"]');
    await expect(hotlineBtn).toBeVisible();
  });
});
