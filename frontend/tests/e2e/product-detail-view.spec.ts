import { test, expect } from '@playwright/test';
import { ADMIN } from './auth.helper';

const UI = process.env.E2E_UI_URL || 'http://localhost:4200';

async function loginAsAdmin(page: any) {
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
}

test.describe('Product Detail, Catalog Navigation & Admin Product Management Integrity', () => {
  test('direct lookup by slug renders real product, sanitized images, rich description, and unpacked specs', async ({ page }) => {
    // 1. Test tai-rap-i100
    await page.goto(`${UI}/products/tai-rap-i100`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toBeVisible({ timeout: 15000 });
    
    // Assert no 404 text
    await expect(page.locator('text=Sản phẩm không tồn tại')).toHaveCount(0);

    // Assert main image
    const heroImg = page.locator('img[appFallbackImage]').first();
    await expect(heroImg).toBeVisible();
    const imgSrc = await heroImg.getAttribute('src');
    expect(imgSrc).toBeTruthy();
    expect(imgSrc).not.toContain('images.unsplash.com');
    expect(imgSrc).toMatch(/(localhost:8333|localhost:8080|\/pc-retail)/);

    // Assert Description is rendered as HTML (not raw text tags)
    const descTabContent = page.locator('.product-description');
    await expect(descTabContent).toBeVisible();
    const rawText = await descTabContent.innerText();
    expect(rawText).not.toContain('<p><span');
    expect(rawText).not.toContain('</span></p>');

    // Assert Specifications Tab
    const specsTabBtn = page.getByRole('button', { name: 'Thông số kỹ thuật' });
    await specsTabBtn.click();
    
    const specTable = page.locator('table');
    await expect(specTable).toBeVisible();

    const specRows = page.locator('table tbody tr');
    const rowCount = await specRows.count();
    expect(rowCount).toBeGreaterThan(0);

    for (let i = 0; i < rowCount; i++) {
      const row = specRows.nth(i);
      const text = await row.innerText();
      expect(text).not.toContain('[object Object]');
      expect(text.toLowerCase()).not.toContain('raw\t[object');
    }

    // 2. Test demo SKU pw-asu-tuf-gaming-1000w-demo
    await page.goto(`${UI}/products/pw-asu-tuf-gaming-1000w-demo`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('text=Sản phẩm không tồn tại')).toHaveCount(0);
    
    const heroImg2 = page.locator('img[appFallbackImage]').first();
    await expect(heroImg2).toBeVisible();
    const imgSrc2 = await heroImg2.getAttribute('src');
    expect(imgSrc2).toBeTruthy();
    expect(imgSrc2).not.toContain('images.unsplash.com');
    expect(imgSrc2).toMatch(/(localhost:8333|localhost:8080|\/pc-retail)/);
  });

  test('navigate from catalog feed to product detail smoothly', async ({ page }) => {
    await page.goto(`${UI}/products`, { waitUntil: 'domcontentloaded' });

    // Wait for at least one product card
    const firstProduct = page.locator('app-product-card').first();
    await expect(firstProduct).toBeVisible({ timeout: 15000 });

    // Click on the product card or its link
    const productLink = firstProduct.locator('a').first();
    await productLink.click();

    // Verify URL changed to /products/...
    await expect(page).toHaveURL(/\/products\/[a-zA-Z0-9_-]+/, { timeout: 15000 });

    // Verify product detail loaded successfully
    await expect(page.locator('h1')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('text=Sản phẩm không tồn tại')).toHaveCount(0);

    // Verify hero image loaded without broken :8333
    const heroImg = page.locator('img[appFallbackImage]').first();
    await expect(heroImg).toBeVisible();
    const imgSrc = await heroImg.getAttribute('src');
    expect(imgSrc).toBeTruthy();
    expect(imgSrc).not.toContain('images.unsplash.com');
    expect(imgSrc).toMatch(/(localhost:8333|localhost:8080|\/pc-retail)/);
  });

  test('admin product list page loads real products from catalog service', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto(`${UI}/admin/products`, { waitUntil: 'domcontentloaded' });

    // Verify heading
    await expect(page.getByRole('heading', { name: 'Quản lý sản phẩm' })).toBeVisible({ timeout: 15000 });

    // Verify product table is rendered with rows
    const tableRows = page.locator('table tbody tr');
    await expect(tableRows.first()).toBeVisible({ timeout: 15000 });
    const count = await tableRows.count();
    expect(count).toBeGreaterThan(0);

    // Verify first row contains product details
    const firstRowText = await tableRows.first().innerText();
    expect(firstRowText).not.toContain('Không tìm thấy sản phẩm nào');
    expect(firstRowText).toContain('₫'); // has formatted currency price

    // Verify search input functions
    const searchInput = page.locator('input[placeholder="Tìm theo tên sản phẩm..."]');
    await expect(searchInput).toBeVisible();
    await searchInput.fill('ASUS');
    await page.keyboard.press('Enter');

    // Wait for filtered results
    await page.waitForTimeout(1000);
    const filteredCount = await tableRows.count();
    expect(filteredCount).toBeGreaterThan(0);
  });
});
