const { chromium } = require('@playwright/test');

async function runLiveDemo() {
  console.log('🚀 Đang mở trình duyệt Chromium trực tiếp trên màn hình...');
  
  const browser = await chromium.launch({
    headless: false,
    slowMo: 900, // Độ trễ giữa các hành động để mắt người quan sát rõ ràng
    args: [
      '--start-maximized',
      '--no-sandbox',
      '--disable-setuid-sandbox'
    ]
  });

  const context = await browser.newContext({
    viewport: null // Dùng toàn bộ kích thước màn hình
  });

  const page = await context.newPage();

  console.log('📍 Bước 1: Mở Trang chủ (http://localhost:4200)...');
  await page.goto('http://localhost:4200', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);

  // Cuộn nhẹ xem banner và giao diện
  console.log('👀 Cuộn trang chủ...');
  await page.evaluate(() => window.scrollBy({ top: 450, behavior: 'smooth' }));
  await page.waitForTimeout(1800);
  await page.evaluate(() => window.scrollBy({ top: 450, behavior: 'smooth' }));
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await page.waitForTimeout(1200);

  console.log('📍 Bước 2: Chuyển sang Danh mục Sản phẩm (/products)...');
  await page.goto('http://localhost:4200/products', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);

  console.log('📍 Bước 3: Thêm sản phẩm đầu tiên vào Giỏ hàng...');
  const addButtons = page.locator('button:has-text("Thêm vào giỏ")');
  if (await addButtons.count() > 0) {
    await addButtons.first().click();
    console.log('✅ Đã bấm nút Thêm vào giỏ');
    await page.waitForTimeout(2500);
  }

  console.log('📍 Bước 4: Cuộn trang kiểm tra Infinite Scroll (Tải thêm sản phẩm tự động)...');
  await page.evaluate(() => window.scrollBy({ top: 800, behavior: 'smooth' }));
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.scrollBy({ top: 1200, behavior: 'smooth' }));
  await page.waitForTimeout(2500);

  console.log('📍 Bước 5: Thử thay đổi Sắp xếp giá (price-asc)...');
  const sortSelect = page.locator('select[aria-label="Sắp xếp sản phẩm"]');
  if (await sortSelect.count() > 0 && await sortSelect.isVisible()) {
    await sortSelect.selectOption('price-asc');
    await page.waitForTimeout(2500);
  }

  console.log('📍 Bước 6: Click xem Chi tiết một sản phẩm...');
  const productLinks = page.locator('app-product-card a');
  if (await productLinks.count() > 0) {
    await productLinks.first().click();
    await page.waitForTimeout(3000);
  }

  console.log('📍 Bước 7: Mở trang Giỏ hàng (/cart)...');
  await page.goto('http://localhost:4200/cart', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);

  console.log('🎉 Hoàn tất kịch bản kiểm thử! Cửa sổ trình duyệt đang được GIỮ NGUYÊN trên màn hình để bạn xem & thao tác trực tiếp...');
  await page.waitForTimeout(90000); // Giữ 90 giây để người dùng thoải mái quan sát

  await browser.close();
  console.log('👋 Đã đóng trình duyệt.');
}

runLiveDemo().catch(err => {
  console.error('Lỗi khi chạy demo:', err);
  process.exit(1);
});
