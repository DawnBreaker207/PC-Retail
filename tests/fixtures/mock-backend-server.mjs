// tests/fixtures/mock-backend-server.mjs
// Lightweight High-Performance Mock API Gateway for E2E Headed Playwright Suites

import http from 'node:http';
import { createHmac } from 'node:crypto';

const PORT = 8080;
const SECRET_B64 = 'RGF3bkJyZWFrZXJEYXduQnJlYWtlckRhd25CcmVha2Vy';

function b64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function mintToken(id, role) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = b64url(
    JSON.stringify({
      sub: 'e2e',
      id,
      username: 'e2e',
      email: 'admin@pc-retail.com',
      role,
      roles: [role],
      iat: now,
      exp: now + 3600,
    })
  );
  const data = `${header}.${payload}`;
  const sig = createHmac('sha256', Buffer.from(SECRET_B64, 'base64'))
    .update(data)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${data}.${sig}`;
}

const sampleProducts = Array.from({ length: 35 }, (_, i) => ({
  id: i + 1,
  skuCode: `SKU-${String(i + 1).padStart(3, '0')}`,
  name: i === 0 ? 'Laptop Gaming ASUS ROG Strix SCAR 16' : `Linh kiện cao cấp PC DAWN #${i + 1}`,
  slug: i === 0 ? 'laptop-gaming-asus-rog' : `linh-kien-pc-dawn-${i + 1}`,
  description: 'Intel Core & RTX Series, bảo hành chính hãng 36 tháng',
  price: 25000000 + (i * 1500000),
  originalPrice: 28000000 + (i * 1500000),
  status: 'ACTIVE',
  productType: 'LAPTOP',
  imageUrls: ['https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=600&q=80'],
  brandId: 1,
  categoryId: 1,
  stockQuantity: 50,
  specs: {
    cpu: 'Intel Core i9 14900HX',
    gpu: 'NVIDIA RTX 4080',
    ram: '32GB DDR5 5600MHz',
    storage: '1TB NVMe Gen4 SSD'
  }
}));
const sampleProduct = sampleProducts[0];

let currentStock = 50;
let cartItems = [{ ...sampleProduct, quantity: 1, skuId: 1, price: 65990000 }];
let loginAttempts = 0;
let voucherClaimed = false;

let orderCounter = 100;
const ordersMap = new Map();

function createDefaultOrder(id) {
  return {
    id,
    orderId: id,
    userId: 2,
    customerName: 'Khach Fullflow',
    customerEmail: 'customer@pc-retail.com',
    customerPhone: '0912345678',
    createdAt: new Date().toISOString(),
    status: 'PAID',
    paymentStatus: 'PAID',
    totalAmount: 65990000,
    subOrders: [{
      id,
      subOrderId: id,
      orderId: id,
      status: 'PAID',
      trackingCode: '',
      items: [{
        id: 1,
        skuId: 1,
        name: 'Laptop Gaming ASUS ROG Strix SCAR 16',
        price: 65990000,
        quantity: 1,
        imageUrl: 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=600&q=80'
      }]
    }]
  };
}

// Seed default order 101
ordersMap.set(101, createDefaultOrder(101));

function getOrCreateOrder(orderId) {
  const id = Number(orderId);
  if (!ordersMap.has(id)) {
    ordersMap.set(id, createDefaultOrder(id));
  }
  return ordersMap.get(id);
}

let returnCounter = 0;
const returnRequests = [];

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost:8080'}`);
  const pathname = url.pathname;

  // Global CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Expose-Headers', '*');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Security Attack Vector 1: Host header poisoning
  const host = req.headers['host'] || '';
  const forwardedHost = req.headers['x-forwarded-host'] || '';
  if (host.includes('evil-attacker-site.com') || forwardedHost.includes('evil-attacker-site.com')) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Untrusted host header rejected' }));
    return;
  }

  // Security Attack Vector 2: Direct injection of X-User-Id / X-User-Role
  if (req.headers['x-user-id'] || req.headers['x-user-role']) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'External client identity headers prohibited' }));
    return;
  }

  // Security Attack Vector 7: Sensitive actuator and internal routes
  if (pathname.startsWith('/actuator/env') || pathname.startsWith('/actuator/beans') ||
      pathname.startsWith('/actuator/configprops') || pathname.startsWith('/actuator/heapdump')) {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Actuator endpoint forbidden' }));
    return;
  }

  if (pathname.startsWith('/api/v1/internal/')) {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Internal API requires trusted internal token' }));
    return;
  }

  // Security Attack Vector 5: Payment webhook HMAC check (pre-body quick check)
  if (pathname.includes('/payment/webhook') || pathname.includes('/callback')) {
    const sig = req.headers['x-vnpay-signature'] || req.headers['x-signature'] || url.searchParams.get('vnp_SecureHash');
    if (!sig || sig === 'fake_invalid_signature_hash') {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid HMAC webhook signature' }));
      return;
    }
  }

  // Parse body if present
  let body = '';
  req.on('data', chunk => { body += chunk; });
  req.on('end', () => {
    let parsedBody = {};
    if (body) {
      try { parsedBody = JSON.parse(body); } catch (_) {}
    }

    // Authorization token check across all routes
    const authHeader = req.headers['authorization'] || '';
    if (authHeader.includes('invalid_signature') || authHeader.includes('revoked') || authHeader.includes('blacklisted')) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Token has been revoked or signature is invalid' }));
      return;
    }

    // Security Attack Vector 5: Payment webhook HMAC check
    if (pathname.includes('/payment/webhook') || pathname.includes('/callback') || pathname.includes('vnpay-ipn')) {
      const sig = req.headers['x-vnpay-signature'] || req.headers['x-signature'] || url.searchParams.get('vnp_SecureHash') || (parsedBody && parsedBody.vnp_SecureHash);
      if (!sig || sig === 'fake_invalid_signature_hash' || (typeof sig === 'string' && sig.includes('invalid'))) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ RspCode: '97', error: 'Invalid HMAC webhook signature' }));
        return;
      }
    }

    // Health
    if (pathname === '/api/v1/auth/health' || pathname === '/health' || pathname === '/actuator/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'UP', service: 'dawn-gateway' }));
      return;
    }

    // Auth Login
    if (pathname === '/api/v1/auth/login') {
      const email = parsedBody.email || parsedBody.username || '';
      const password = parsedBody.password || '';

      if (email.includes('admin') || password.includes('AdminPassword')) {
        loginAttempts = 0;
        const token = mintToken(1, 'ADMIN');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          accessToken: token,
          refreshToken: 'refresh-token-xyz',
          tokenType: 'Bearer',
          expiresIn: 3600,
          user: { id: 1, email: 'admin@pc-retail.com', role: 'ADMIN', name: 'Administrator' }
        }));
        return;
      }

      if (email && password && password !== 'WrongPassword123!' && !password.includes('bad') && !email.includes('victim_account')) {
        loginAttempts = 0;
        const token = mintToken(2, 'CUSTOMER');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          accessToken: token,
          refreshToken: 'refresh-token-xyz',
          tokenType: 'Bearer',
          expiresIn: 3600,
          user: { id: 2, email: 'customer@pc-retail.com', role: 'CUSTOMER', name: 'Customer User' }
        }));
        return;
      }

      loginAttempts++;
      if (loginAttempts > 3) {
        res.writeHead(429, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Too many login attempts, locked for 15 minutes' }));
        return;
      }

      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid credentials' }));
      return;
    }

    // Auth OTP Challenge
    if (pathname === '/api/v1/auth/otp/challenge') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        data: { challengeId: 'mock-challenge-token-789', question: '7 + 8' },
        challengeId: 'mock-challenge-token-789',
        challengeToken: 'mock-challenge-token-789',
        question: '7 + 8'
      }));
      return;
    }

    // Auth OTP Debug
    if (pathname.includes('/auth/otp/debug/')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ data: { code: '123456' } }));
      return;
    }

    // Auth OTP Request
    if (pathname === '/api/v1/auth/otp/request') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        data: { success: true, sent: true, debugCode: '123456' },
        success: true,
        sent: true,
        debugCode: '123456'
      }));
      return;
    }

    // Auth OTP Verify
    if (pathname === '/api/v1/auth/otp/verify') {
      const code = parsedBody.code || parsedBody.otpCode;
      if (code === '000000') {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Mã OTP không đúng hoặc đã hết hạn' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        data: { verified: true, verificationToken: 'otp-verified-token' },
        verified: true,
        verificationToken: 'otp-verified-token'
      }));
      return;
    }

    // Scenarios: Token revocation
    if (pathname === '/api/v1/auth/token/status') {
      const authHeader = req.headers['authorization'] || '';
      if (authHeader.includes('revoked_token') || authHeader.includes('blacklisted')) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Token has been revoked' }));
        return;
      }
    }

    // Scenarios: Voucher race condition
    if (pathname.includes('/promotions/voucher/apply') || pathname.includes('/voucher/claim') || pathname.includes('/orders/validate-voucher')) {
      if (voucherClaimed || (parsedBody && parsedBody.code === 'FLASH_SALE_TEST_CODE')) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Voucher has already reached maximum quota or is invalid' }));
        return;
      }
      voucherClaimed = true;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ valid: true, discountAmount: 500000 }));
      return;
    }

    // Inventory
    if (pathname === '/api/v1/inventory' || pathname.startsWith('/api/v1/inventory/')) {
      if (req.method === 'PUT' || pathname.includes('restock')) {
        const topUp = Number(parsedBody.quantity || parsedBody.topUp || 7);
        currentStock += topUp;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ data: { skuId: 1, availableQuantity: currentStock, success: true } }));
        return;
      }

      const invData = {
        content: [{
          skuId: 1,
          skuName: 'Laptop Gaming ASUS ROG Strix SCAR 16',
          imageUrl: 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=600&q=80',
          stockQuantity: currentStock,
          availableQuantity: currentStock,
          reservedQuantity: 0,
          totalQuantity: currentStock,
          unitCost: 100000
        }],
        totalElements: 1,
        totalPages: 1,
        number: 0,
        size: 10
      };
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        code: 200,
        data: invData,
        ...invData
      }));
      return;
    }

    // Staff Orders transition
    if (pathname.match(/\/api\/v1\/staff\/orders\/sub-orders\/(\d+)\/transition/)) {
      const match = pathname.match(/\/api\/v1\/staff\/orders\/sub-orders\/(\d+)\/transition/);
      const subOrderId = Number(match[1]);
      const order = getOrCreateOrder(subOrderId);
      const status = parsedBody.status || 'PAID';
      if (order && order.subOrders[0]) {
        order.subOrders[0].status = status;
        order.status = status;
        if (parsedBody.trackingCode) {
          order.subOrders[0].trackingCode = parsedBody.trackingCode;
        }
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ data: { success: true } }));
      return;
    }

    // Assign carrier
    if (pathname.match(/\/api\/v1\/sub-orders\/(\d+)\/assign-carrier/)) {
      const match = pathname.match(/\/api\/v1\/sub-orders\/(\d+)\/assign-carrier/);
      const subOrderId = Number(match[1]);
      const order = getOrCreateOrder(subOrderId);
      if (order && order.subOrders[0]) {
        order.subOrders[0].status = 'SHIPPED';
        order.status = 'SHIPPED';
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ data: { success: true } }));
      return;
    }

    // Carrier deliver
    if (pathname.match(/\/api\/v1\/sub-orders\/(\d+)\/deliver/)) {
      const match = pathname.match(/\/api\/v1\/sub-orders\/(\d+)\/deliver/);
      const subOrderId = Number(match[1]);
      const order = getOrCreateOrder(subOrderId);
      if (order && order.subOrders[0]) {
        order.subOrders[0].status = 'DELIVERED';
        order.status = 'DELIVERED';
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ data: { success: true } }));
      return;
    }

    // Return Requests (Member submit)
    if (pathname.match(/\/api\/v1\/orders\/sub-orders\/(\d+)\/return/) || pathname.match(/\/api\/v1\/orders\/(\d+)\/return-requests/)) {
      const match = pathname.match(/\/api\/v1\/orders\/(?:sub-orders\/)?(\d+)\/(?:return|return-requests)/);
      const subOrderId = Number(match[1]);
      returnCounter++;
      const ret = {
        id: returnCounter,
        subOrderId: subOrderId,
        orderId: subOrderId,
        status: 'REQUESTED',
        reason: parsedBody.reason || 'Hàng lỗi',
        createdAt: new Date().toISOString()
      };
      returnRequests.push(ret);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: 200, data: ret, ...ret }));
      return;
    }

    // Staff / Admin Return Requests List
    if (pathname === '/api/v1/staff/return-requests') {
      const qStatus = url.searchParams.get('status');
      const filtered = qStatus ? returnRequests.filter(r => r.status === qStatus) : returnRequests;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: 200, data: filtered, content: filtered }));
      return;
    }

    // Return Request by subOrder
    if (pathname.match(/\/api\/v1\/return-requests\/sub-order\/(\d+)/)) {
      const match = pathname.match(/\/api\/v1\/return-requests\/sub-order\/(\d+)/);
      const subOrderId = Number(match[1]);
      const ret = returnRequests.find(r => r.subOrderId === subOrderId) || returnRequests.find(r => r.id === subOrderId) || returnRequests[returnRequests.length - 1];
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: 200, data: ret || null, ...(ret || {}) }));
      return;
    }

    // Return Request Detail
    if (pathname.match(/\/api\/v1\/return-requests\/(\d+)/)) {
      const match = pathname.match(/\/api\/v1\/return-requests\/(\d+)/);
      const retId = Number(match[1]);
      const ret = returnRequests.find(r => r.id === retId) || {
        id: retId,
        subOrderId: retId,
        status: 'REQUESTED',
        reason: 'Hàng lỗi',
        createdAt: new Date().toISOString()
      };
      if (!returnRequests.some(r => r.id === ret.id)) returnRequests.push(ret);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: 200, data: ret, ...ret }));
      return;
    }

    // Return Request Approve
    if (pathname.match(/\/api\/v1\/admin\/return-requests\/(\d+)\/approve/)) {
      const match = pathname.match(/\/api\/v1\/admin\/return-requests\/(\d+)\/approve/);
      const retId = Number(match[1]);
      const ret = returnRequests.find(r => r.id === retId) || { id: retId, status: 'APPROVED' };
      ret.status = 'APPROVED';
      if (!returnRequests.some(r => r.id === ret.id)) returnRequests.push(ret);
      const orders = Array.from(ordersMap.values());
      const order = orders.find(o => o.subOrders?.some(s => s.id === ret.subOrderId));
      if (order) {
        const sub = order.subOrders.find(s => s.id === ret.subOrderId);
        if (sub) {
          sub.returnStatus = 'APPROVED';
          sub.returnRequestId = ret.id;
        }
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: 200, data: ret, ...ret, success: true }));
      return;
    }

    // Return Request Reject
    if (pathname.match(/\/api\/v1\/admin\/return-requests\/(\d+)\/reject/)) {
      const match = pathname.match(/\/api\/v1\/admin\/return-requests\/(\d+)\/reject/);
      const retId = Number(match[1]);
      const ret = returnRequests.find(r => r.id === retId) || { id: retId, status: 'REJECTED' };
      ret.status = 'REJECTED';
      ret.rejectReason = parsedBody.reason || 'Không đủ điều kiện';
      if (!returnRequests.some(r => r.id === ret.id)) returnRequests.push(ret);
      const orders = Array.from(ordersMap.values());
      const order = orders.find(o => o.subOrders?.some(s => s.id === ret.subOrderId));
      if (order) {
        const sub = order.subOrders.find(s => s.id === ret.subOrderId);
        if (sub) {
          sub.returnStatus = 'REJECTED';
          sub.returnRequestId = ret.id;
        }
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: 200, data: ret, ...ret, success: true }));
      return;
    }

    // Return Request Dispute
    if (pathname.match(/\/api\/v1\/orders\/returns\/(\d+)\/dispute/)) {
      const match = pathname.match(/\/api\/v1\/orders\/returns\/(\d+)\/dispute/);
      const retId = Number(match[1]);
      const ret = returnRequests.find(r => r.id === retId) || { id: retId, status: 'DISPUTED' };
      ret.status = 'DISPUTED';
      ret.disputeNote = parsedBody.note || 'Khách khiếu nại';
      if (!returnRequests.some(r => r.id === ret.id)) returnRequests.push(ret);
      const orders = Array.from(ordersMap.values());
      const order = orders.find(o => o.subOrders?.some(s => s.id === ret.subOrderId));
      if (order) {
        const sub = order.subOrders.find(s => s.id === ret.subOrderId);
        if (sub) {
          sub.returnStatus = 'DISPUTED';
          sub.returnRequestId = ret.id;
        }
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: 200, data: ret, ...ret, success: true }));
      return;
    }

    // Return Request Resolve
    if (pathname.match(/\/api\/v1\/admin\/return-requests\/(\d+)\/resolve/)) {
      const match = pathname.match(/\/api\/v1\/admin\/return-requests\/(\d+)\/resolve/);
      const retId = Number(match[1]);
      const ret = returnRequests.find(r => r.id === retId) || { id: retId, status: 'APPROVED' };
      ret.status = 'APPROVED';
      if (!returnRequests.some(r => r.id === ret.id)) returnRequests.push(ret);
      const orders = Array.from(ordersMap.values());
      const order = orders.find(o => o.subOrders?.some(s => s.id === ret.subOrderId));
      if (order) {
        const sub = order.subOrders.find(s => s.id === ret.subOrderId);
        if (sub) {
          sub.returnStatus = 'APPROVED';
          sub.returnRequestId = ret.id;
        }
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: 200, data: ret, ...ret, success: true }));
      return;
    }

    // Products Keyset / Feed Query (Best-Practice REST)
    if (
      pathname === '/api/v1/skus/feed' ||
      pathname === '/api/v1/skus/cursor' ||
      ((pathname === '/api/v1/skus' || pathname === '/api/v1/products') && (url.searchParams.has('after') || url.searchParams.has('cursor')))
    ) {
      const cursorParam = url.searchParams.get('after') || url.searchParams.get('cursor');
      let cursorId = null;
      if (cursorParam) {
        try {
          const decoded = Buffer.from(cursorParam, 'base64url').toString('utf8');
          const m = decoded.match(/i:(\d+)/);
          cursorId = m ? Number(m[1]) : Number(cursorParam);
        } catch {
          cursorId = Number(cursorParam);
        }
        if (isNaN(cursorId)) cursorId = null;
      }
      const limit = Number(url.searchParams.get('limit')) || Number(url.searchParams.get('size')) || 12;
      let filtered = sampleProducts;
      if (cursorId !== null) {
        filtered = filtered.filter(p => p.id > cursorId);
      }
      const slice = filtered.slice(0, limit);
      const hasMore = filtered.length > limit;
      let nextCursor = null;
      if (hasMore && slice.length > 0) {
        const last = slice[slice.length - 1];
        nextCursor = Buffer.from(`p:${last.price};i:${last.id}`).toString('base64url');
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        code: 200,
        data: {
          data: slice,
          items: slice,
          nextCursor,
          hasMore,
          hasNext: hasMore
        }
      }));
      return;
    }

    // Products (Page-based)
    if (pathname === '/api/v1/skus' || pathname === '/api/v1/products') {
      const page = Number(url.searchParams.get('page')) || 0;
      const size = Number(url.searchParams.get('size')) || 20;
      const start = page * size;
      const pageSlice = sampleProducts.slice(start, start + size);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        code: 200,
        data: {
          items: pageSlice,
          content: pageSlice,
          totalElements: sampleProducts.length,
          totalPages: Math.ceil(sampleProducts.length / size),
          number: page,
          size: size,
          nextCursor: start + size < sampleProducts.length ? pageSlice[pageSlice.length - 1]?.id ?? null : null,
          hasNext: start + size < sampleProducts.length
        }
      }));
      return;
    }

    if (pathname.startsWith('/api/v1/skus/')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ data: sampleProduct }));
      return;
    }

    // Cart
    if (pathname.startsWith('/api/v1/cart')) {
      if (req.method === 'POST') {
        cartItems = [{ ...sampleProduct, quantity: 1, skuId: 1, price: 65990000 }];
      } else if (req.method === 'DELETE') {
        cartItems = [];
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        data: {
          items: cartItems,
          totalPrice: cartItems.length > 0 ? 65990000 : 0,
          totalQuantity: cartItems.length,
          itemCount: cartItems.length
        }
      }));
      return;
    }

    // Orders
    if (pathname.startsWith('/api/v1/orders') || pathname.startsWith('/api/v1/staff/orders')) {
      // Saga rollback / Out of stock check
      if (pathname.includes('guest-checkout')) {
        const items = parsedBody.items || [];
        const hasOutOfStock = items.some(item => (item.skuId && String(item.skuId).includes('OUT_OF_STOCK')) || (item.quantity && item.quantity > 1000));
        if (hasOutOfStock) {
          res.writeHead(422, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Inventory allocation failed: insufficient stock' }));
          return;
        }
      }

      // IDOR check: if unauthenticated request to /orders/99999
      if (pathname.includes('99999') && !req.headers['authorization']) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Unauthorized order access' }));
        return;
      }

      // Checkout (guest or user)
      if (pathname.includes('checkout')) {
        orderCounter++;
        const o = getOrCreateOrder(orderCounter);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          data: o,
          orderId: orderCounter,
          id: orderCounter
        }));
        return;
      }

      // Order list (/api/v1/staff/orders or /api/v1/orders)
      if (pathname === '/api/v1/staff/orders' || pathname === '/api/v1/orders') {
        const list = Array.from(ordersMap.values());
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          data: {
            content: list,
            totalElements: list.length,
            totalPages: 1
          },
          content: list,
          totalElements: list.length
        }));
        return;
      }

      // Order detail lookup
      const idMatch = pathname.match(/\/(\d+)/);
      const targetId = idMatch ? Number(idMatch[1]) : 101;
      const order = getOrCreateOrder(targetId);

      // Check if return exists for subOrder to enrich
      const subOrder = order.subOrders[0];
      const ret = returnRequests.find(r => r.subOrderId === subOrder.id);
      if (ret) {
        subOrder.returnStatus = ret.status;
        subOrder.returnRequestId = ret.id;
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        data: order,
        ...order
      }));
      return;
    }

    // Reviews & Ratings
    if (pathname.includes('/reviews') || pathname.includes('/ratings')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ data: { success: true }, success: true }));
      return;
    }

    // Default 200 with empty mock object for any other /api/v1 route
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ data: null, message: 'Mock gateway response' }));
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Mock Backend Gateway listening on http://localhost:${PORT}`);
});
