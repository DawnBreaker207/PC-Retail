const { chromium } = require('@playwright/test');
const { exec } = require('child_process');

function bringToFront() {
  const psCommand = `powershell -NoProfile -Command "$code = @'
using System;
using System.Runtime.InteropServices;
public class Win {
  [DllImport(\\"user32.dll\\")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport(\\"user32.dll\\")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport(\\"user32.dll\\")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr after, int x, int y, int cx, int cy, uint flags);
}
'@;
Add-Type -TypeDefinition $code -ErrorAction SilentlyContinue;
Get-Process | Where-Object { $_.MainWindowTitle -match 'PC Retail|Chrome|Vite' -and $_.MainWindowHandle -ne 0 } | ForEach-Object {
  [Win]::ShowWindow($_.MainWindowHandle, 3);
  [Win]::SetWindowPos($_.MainWindowHandle, [IntPtr](-1), 0, 0, 0, 0, 3);
  [Win]::SetForegroundWindow($_.MainWindowHandle);
  [Win]::SetWindowPos($_.MainWindowHandle, [IntPtr](-2), 0, 0, 0, 0, 3);
}"`;
  exec(psCommand);
}

async function run() {
  console.log('🚀 Đang khởi động Google Chrome trên màn hình...');
  
  // Thử dùng Chrome chính thức trên máy người dùng để hiện rõ nhất trên taskbar
  let browser;
  try {
    browser = await chromium.launch({
      headless: false,
      channel: 'chrome',
      slowMo: 1000,
      args: ['--start-maximized', '--window-size=1600,1000']
    });
  } catch (e) {
    console.log('Chuyển sang bundled Chromium...');
    browser = await chromium.launch({
      headless: false,
      slowMo: 1000,
      args: ['--start-maximized', '--window-size=1600,1000']
    });
  }

  const context = await browser.newContext({ viewport: null });
  const page = await context.newPage();

  // Helper inject thông báo banner nổi trên giao diện để người dùng dễ nhìn thấy
  async function showBanner(stepText) {
    await page.evaluate((text) => {
      let b = document.getElementById('playwright-demo-banner');
      if (!b) {
        b = document.createElement('div');
        b.id = 'playwright-demo-banner';
        b.style.position = 'fixed';
        b.style.top = '0';
        b.style.left = '0';
        b.style.right = '0';
        b.style.height = '52px';
        b.style.backgroundColor = '#dc2626';
        b.style.color = '#ffffff';
        b.style.zIndex = '9999999';
        b.style.display = 'flex';
        b.style.alignItems = 'center';
        b.style.justifyContent = 'center';
        b.style.fontSize = '18px';
        b.style.fontWeight = 'bold';
        b.style.boxShadow = '0 4px 12px rgba(0,0,0,0.4)';
        b.style.transition = 'all 0.3s ease';
        document.body.prepend(b);
      }
      b.innerText = '🔴 ĐANG TEST TRỰC TIẾP: ' + text;
    }, stepText);
  }

  console.log('1. Vào Trang chủ...');
  await page.goto('http://localhost:4200');
  bringToFront();
  await page.waitForTimeout(1000);
  await showBanner('Bước 1: Mở trang chủ & kiểm tra layout');
  await page.waitForTimeout(2500);

  console.log('2. Cuộn trang chủ...');
  await page.evaluate(() => window.scrollBy({ top: 500, behavior: 'smooth' }));
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.scrollBy({ top: 500, behavior: 'smooth' }));
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await page.waitForTimeout(1500);

  console.log('3. Vào trang Sản phẩm...');
  await page.goto('http://localhost:4200/products');
  bringToFront();
  await showBanner('Bước 2: Danh sách sản phẩm & Keyset pagination');
  await page.waitForTimeout(2500);

  console.log('4. Bấm Thêm vào giỏ...');
  const addBtn = page.locator('button:has-text("Thêm vào giỏ")').first();
  if (await addBtn.isVisible()) {
    await showBanner('Bước 3: Bấm [Thêm vào giỏ] sản phẩm đầu tiên');
    await addBtn.click();
    await page.waitForTimeout(2500);
  }

  console.log('5. Cuộn kiểm tra Infinite Scroll...');
  await showBanner('Bước 4: Cuộn tải thêm sản phẩm tự động (Infinite Scroll)');
  await page.evaluate(() => window.scrollBy({ top: 900, behavior: 'smooth' }));
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.scrollBy({ top: 1200, behavior: 'smooth' }));
  await page.waitForTimeout(2500);

  console.log('6. Đổi bộ sắp xếp giá...');
  const sortSelect = page.locator('select[aria-label="Sắp xếp sản phẩm"]');
  if (await sortSelect.isVisible()) {
    await showBanner('Bước 5: Đổi bộ lọc sắp xếp giá [Thấp đến cao]');
    await sortSelect.selectOption('price-asc');
    await page.waitForTimeout(3000);
  }

  console.log('7. Click chi tiết sản phẩm...');
  const firstCardLink = page.locator('app-product-card a').first();
  if (await firstCardLink.isVisible()) {
    await showBanner('Bước 6: Mở xem Chi tiết thông số linh kiện');
    await firstCardLink.click();
    await page.waitForTimeout(3500);
  }

  console.log('8. Chuyển sang Giỏ hàng...');
  await page.goto('http://localhost:4200/cart');
  bringToFront();
  await showBanner('Bước 7: Xem giỏ hàng. GIỮ TRÌNH DUYỆT ĐỂ BẠN TỰ DO XEM & THAO TÁC!');
  await page.waitForTimeout(3000);

  console.log('🎉 Hoàn tất! Giữ trình duyệt mở 120 giây...');
  await page.waitForTimeout(120000);

  await browser.close();
}

run().catch(console.error);
