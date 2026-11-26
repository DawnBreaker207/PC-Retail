import { test, expect, Browser, Page, APIRequestContext } from '@playwright/test';
import * as path from 'path';
import { ADMIN, CUSTOMER, auth, ensureStock, guestPhone, guestOtpDance, getRealRefreshToken } from './auth.helper';

// Full real-backend saga, admin + member sides in one run (minted tokens
// start with eyJ so the mock interceptor passes everything through):
//   admin restock -> member purchase -> admin ships to DELIVERED
//   -> approve-case return -> reject/dispute/resolve-case return -> review.
const UI = process.env.E2E_UI_URL || 'http://localhost:4200';
const SKU = 22;

const adminSession = () => ({
  accessToken: ADMIN(),
  refreshToken: getRealRefreshToken('admin@pc-retail.com') || ADMIN(),
  user: { id: 1001, fullName: 'E2E Admin', email: 'admin@pc-retail.com', phone: '0999999999', systemRole: 'ADMIN' },
});
const memberSession = () => ({
  accessToken: CUSTOMER(),
  refreshToken: getRealRefreshToken('customer@pc-retail.com') || CUSTOMER(),
  user: { id: 1002, fullName: 'Customer Demo', email: 'customer@pc-retail.com', phone: '0911111111', systemRole: 'CUSTOMER' },
});

async function ctxWithSession(browser: Browser, session: object) {
  const ctx = await browser.newContext();
  await ctx.addInitScript((s) => localStorage.setItem('pc-retail-session', JSON.stringify(s)), session);
  return ctx;
}

async function stockOf(request: APIRequestContext, skuId: number): Promise<number> {
  const r = await request.get(`inventory?page=0&size=10&skuId=${skuId}`, { headers: auth(ADMIN()) });
  const item = (await r.json()).data?.content?.[0];
  return item?.availableQuantity ?? -1;
}

async function subOf(request: APIRequestContext, token: string, orderId: number) {
  const r = await request.get(`orders/${orderId}`, { headers: auth(token) });
  const body = await r.json();
  const o = body?.data ?? body;
  return o.subOrders[0];
}

async function shipToDelivered(admin: Page, orderId: number) {
  await admin.locator('aside a', { hasText: 'Đơn hàng' }).first().click();
  await expect(admin).toHaveURL(/\/admin\/orders$/, { timeout: 15000 });
  await admin.locator('input[aria-label*="Tìm mã đơn"]').fill(String(orderId));
  await admin.locator('input[aria-label*="Tìm mã đơn"]').press('Enter');
  await admin.waitForTimeout(1500);
  await admin.locator('a', { hasText: `#${orderId}` }).first().click();

  // Step 1: PAID -> PROCESSING
  await admin.getByRole('button', { name: /xác nhận xử lý/i }).click();
  await admin.locator('div[hlmDialogContent]').getByRole('button', { name: /xác nhận/i }).click();
  await expect(admin.getByText('Đang xử lý').first()).toBeVisible({ timeout: 15000 });

  // Step 2: PROCESSING -> SHIPPED
  await admin.locator('input[aria-label="Mã vận đơn"]').fill('TRACK-E2E');
  await admin.getByRole('button', { name: /đánh dấu đã giao/i }).click();
  await admin.locator('div[hlmDialogContent]').getByRole('button', { name: /xác nhận/i }).click();
  await expect(admin.getByText('Đang giao').first()).toBeVisible({ timeout: 15000 });

  // Step 3: SHIPPED -> DELIVERED
  await admin.getByRole('button', { name: /xác nhận đã giao/i }).click();
  await admin.locator('div[hlmDialogContent]').getByRole('button', { name: /xác nhận/i }).click();
  await expect(admin.getByText('Đã giao').first()).toBeVisible({ timeout: 15000 });
}

async function payAsStaff(request: APIRequestContext, subOrderId: number) {
  const paid = await request.post(`staff/orders/sub-orders/${subOrderId}/transition`, {
    data: { status: 'PAID' },
    headers: auth(ADMIN()),
  });
  expect(paid.status()).toBe(200);
}

async function returnIdFor(request: APIRequestContext, subOrderId: number, status?: string): Promise<number> {
  const q = status ? `?status=${status}` : '';
  const r = await request.get(`staff/return-requests${q}`, { headers: auth(ADMIN()) });
  const body = await r.json();
  const d = body?.data ?? body;
  const arr = Array.isArray(d) ? d : d?.content ?? [];
  return arr.find((x) => x.subOrderId === subOrderId)?.id ?? 0;
}

async function purchaseAs(page: Page, request: APIRequestContext): Promise<number> {
  page.on('console', msg => console.log('PURCHASE CONSOLE:', msg.type(), msg.text()));
  page.on('pageerror', err => console.log('PURCHASE PAGE ERROR:', err.message));
  await page.goto(`${UI}/`);
  await page.waitForTimeout(1000);
  await page.goto(`${UI}/products/22`);
  await page.waitForTimeout(2000);
  console.log('PURCHASE CURRENT URL:', page.url());
  const btnCount = await page.getByRole('button', { name: /thêm vào giỏ/i }).count();
  console.log('PURCHASE BTN COUNT:', btnCount);
  await page.getByRole('button', { name: /thêm vào giỏ/i }).first().click();
  await page.waitForTimeout(1500);
  const badge = page.locator('header a[aria-label*="Giỏ hàng"] span');
  expect(await badge.count()).toBeGreaterThan(0);
  expect((await badge.first().textContent())?.trim()).not.toBe('');

  await page.goto(`${UI}/cart`);
  await page.waitForTimeout(1500);
  await page.goto(`${UI}/checkout`);
  await page.waitForTimeout(1500);
  const phone = guestPhone();
  await page.locator('#fullName').fill('Khach Fullflow');
  await page.locator('#phone').fill(phone);
  await page.locator('#city').selectOption({ index: 1 });
  await page.locator('#district').fill('Hai Ba Trung');
  await page.locator('#street').fill('123 Duong Flow');

  if ((await page.getByRole('button', { name: /gửi mã otp/i }).count()) > 0) {
    await page.getByRole('button', { name: /gửi mã otp/i }).click();
    await page.waitForTimeout(800);
    const q = (await page.locator('text=/\\d+ \\+ \\d+/').first().textContent()) ?? '';
    const m = q.match(/(\d+)\s*\+\s*(\d+)/);
    expect(m).toBeTruthy();
    await page.locator('#challengeAnswer').fill(String(Number(m![1]) + Number(m![2])));
    await page.getByRole('button', { name: /gửi mã otp/i }).click();
    await page.waitForTimeout(800);
    const dbg = await request.get(`auth/otp/debug/${phone}`);
    expect(dbg.status()).toBe(200);
    const code = (await dbg.json()).data.code as string;
    const otpInput = page.locator('input[formControlName="otpCode"]');
    await expect(otpInput).toBeVisible({ timeout: 8000 });
    await otpInput.fill(code);
    await page.getByRole('button', { name: /xác minh/i }).click();
    await page.waitForTimeout(800);
    await expect(page.locator('text=Đã xác minh')).toBeVisible({ timeout: 8000 });
  }

  await page.getByRole('button', { name: /tiếp tục xác nhận đơn hàng/i }).click();
  await page.waitForTimeout(2000);
  await page.getByRole('button', { name: /xác nhận đặt hàng & thanh toán/i }).click();
  await page.waitForTimeout(4000);
  expect(page.url()).toContain('result');
  const id = Number(new URL(page.url()).searchParams.get('orderId'));
  expect(id).toBeGreaterThan(0);
  return id;
}

test('full saga: admin stocks, member buys, both sides do after-sales', async ({ browser, request }) => {
  test.setTimeout(600_000);
  await ensureStock(request, SKU, 30, 80);
  await request.delete('cart', { headers: auth(CUSTOMER()) });

  const adminCtx = await ctxWithSession(browser, adminSession());
  const memberCtx = await ctxWithSession(browser, memberSession());
  const admin = await adminCtx.newPage();
  const user = await memberCtx.newPage();
  user.on('dialog', async (d) => {
    if (d.type() === 'prompt') {
      await d.accept('Hàng lỗi, muốn đổi mới');
    } else {
      await d.accept();
    }
  });
  user.on('response', async (res) => {
    if (res.status() >= 400) {
      console.log('USER HTTP ERROR:', res.status(), res.request().method(), res.url(), (await res.text().catch(() => '')).slice(0, 150));
    }
  });

  // A. Admin restocks through the UI; stock must grow by exactly the top-up.
  await admin.goto(`${UI}/auth/login?returnUrl=/admin/inventory`);
  await expect(admin).toHaveURL(/\/admin\/inventory$/, { timeout: 20000 });
  const listBtn = admin.locator('button:has-text("Bảng danh sách")');
  if (await listBtn.isVisible()) {
    await listBtn.click();
    await admin.waitForTimeout(500);
  }
  const row = admin.locator('tbody tr').first();
  const skuId = Number(((await row.locator('td').first().textContent()) ?? '').replace(/\D/g, ''));
  expect(skuId).toBeGreaterThan(0);
  const before = await stockOf(request, skuId);
  await row.locator('button', { hasText: 'Nhập thêm' }).click();
  await admin.waitForTimeout(600);
  await admin.locator('#restock-quantity').fill('7');
  await admin.locator('#restock-note').fill('e2e fullflow top-up');
  await admin.getByRole('button', { name: /xác nhận nhập/i }).click();
  await admin.waitForTimeout(1000);
  await expect.poll(async () => stockOf(request, skuId), { timeout: 20000 }).toBe(before + 7);

  // B. Member buys (real backend order).
  const orderA = await purchaseAs(user, request);

  // C. Staff marks it PAID (API, like UAT), admin ships to DELIVERED (UI).
  const subA = await subOf(request, CUSTOMER(), orderA);
  await payAsStaff(request, subA.id);
  await shipToDelivered(admin, orderA);

  // D1. Member requests a return on the delivered order (direct URL: the
  // result page only links order lookup for unpaid orders).
  await user.goto(`${UI}/orders/${orderA}`);
  await expect(user).toHaveURL(new RegExp(`/orders/${orderA}$`), { timeout: 20000 });
  await expect(user.getByText('Đã giao').first()).toBeVisible({ timeout: 20000 });
  // Synthetic click: with watch-mode slowMo the layout can shift between
  // mousedown/mouseup and silently void a real click on this button.
  await user.getByRole('button', { name: /yêu cầu đổi trả|request return/i }).dispatchEvent('click');
  let retA = 0;
  await expect.poll(async () => (retA = await returnIdFor(request, subA.id, 'REQUESTED')), { timeout: 20000 }).toBeGreaterThan(0);

  // E1. Admin approves through the UI.
  await admin.goto(`${UI}/admin/returns/${retA}`);
  await expect(admin.getByText('Chờ duyệt').first()).toBeVisible({ timeout: 20000 });
  await admin.getByRole('button', { name: 'Duyệt' }).click();
  const tApprove = Date.now();
  await expect(admin.getByText('Đã duyệt').first()).toBeVisible({ timeout: 180000 });
  // eslint-disable-next-line no-console
  console.log('APPROVE-VISIBLE-MS:', Date.now() - tApprove);

  // F1. Member sees the approval.
  await user.reload();
  await expect(user.getByText('Đã duyệt').first()).toBeVisible({ timeout: 25000 });

  // D2. Second order for the reject -> dispute -> resolve case.
  const orderB = await purchaseAs(user, request);
  const subB = await subOf(request, CUSTOMER(), orderB);
  await payAsStaff(request, subB.id);
  await shipToDelivered(admin, orderB);
  await user.goto(`${UI}/orders/${orderB}`);
  await expect(user.getByText('Đã giao').first()).toBeVisible({ timeout: 25000 });
  await user.getByRole('button', { name: /yêu cầu đổi trả|request return/i }).dispatchEvent('click');
  let retB = 0;
  await expect.poll(async () => (retB = await returnIdFor(request, subB.id, 'REQUESTED')), { timeout: 20000 }).toBeGreaterThan(0);

  // E2. Admin rejects with a reason through the UI.
  await admin.goto(`${UI}/admin/returns/${retB}`);
  await expect(admin.getByText('Chờ duyệt').first()).toBeVisible({ timeout: 20000 });
  await admin.getByRole('button', { name: /từ chối/i }).click();
  const rejectTextarea = admin.locator('textarea');
  await expect(rejectTextarea).toBeVisible({ timeout: 10000 });
  await rejectTextarea.click();
  await rejectTextarea.fill('Không đủ điều kiện bảo hành');
  const rejectSubmit = admin.getByRole('button', { name: /xác nhận từ chối|từ chối yêu cầu/i });
  await expect(rejectSubmit).toBeEnabled({ timeout: 10000 });
  await rejectSubmit.click();
  await expect(admin.getByText('Đã từ chối').first()).toBeVisible({ timeout: 60000 });

  // F2. Member disputes through the UI, admin resolves through the UI.
  await user.goto(`${UI}/orders/${orderB}`);
  await expect(user.getByText('Đã từ chối').first()).toBeVisible({ timeout: 25000 });
  await user.getByRole('button', { name: /khiếu nại/i }).click();
  await expect(user.getByText('Đang khiếu nại').first()).toBeVisible({ timeout: 25000 });
  await admin.goto(`${UI}/admin/returns/${retB}`);
  await expect(admin.getByText('Đang khiếu nại').first()).toBeVisible({ timeout: 20000 });
  await admin.getByRole('button', { name: /chấp nhận khiếu nại/i }).click();
  await expect(admin.getByText('Đã duyệt').first()).toBeVisible({ timeout: 60000 });
  await user.goto(`${UI}/orders/${orderB}`);
  await expect(user.getByText('Đã duyệt').first()).toBeVisible({ timeout: 25000 });

  // G. Member reviews the delivered item of order A, attaching a review photo.
  await user.goto(`${UI}/orders/${orderA}`);
  await expect(user.getByText(/Đã giao|Đã duyệt|Đổi trả/i).first()).toBeVisible({ timeout: 25000 });
  await user.getByRole('button', { name: /viết đánh giá/i }).first().click();
  await user.locator('textarea#review-comment, textarea').fill('Hàng chính hãng, đóng gói cẩn thận, e2e.');
  const photoFixture = path.resolve(__dirname, 'fixtures/test_product.png');
  await user.locator('app-review-form input[type="file"]').setInputFiles(photoFixture);
  await expect(user.locator('app-review-form img[alt="Upload preview"]')).toBeVisible({ timeout: 5000 });
  await user.getByRole('button', { name: /gửi đánh giá/i }).click();
  // Review form modal closes upon successful submission
  await expect(user.locator('app-review-form')).toBeHidden({ timeout: 25000 });

  await adminCtx.close();
  await memberCtx.close();
});
