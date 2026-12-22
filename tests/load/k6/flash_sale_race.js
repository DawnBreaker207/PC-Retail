import http from 'k6/http';
import { check } from 'k6';

// Kịch bản mẫu: 50 VUs cùng checkout/đặt 1 SKU giới hạn tồn kho hoặc Flash Sale
// Chạy: docker run --rm -i --network host -v "${PWD}/tests/load/k6:/scripts" grafana/k6 run /scripts/flash_sale_race.js

export const options = {
  scenarios: {
    race_burst: {
      executor: 'per-vu-iterations',
      vus: 50,
      iterations: 1,
      maxDuration: '30s',
    },
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';
const AUTH_TOKEN = __ENV.AUTH_TOKEN || '';
const SKU_ID = __ENV.SKU_ID || '1';

export default function () {
  const idempotencyKey = `k6-race-${__VU}-${Date.now()}`;
  const payload = JSON.stringify({
    items: [{ skuId: Number(SKU_ID), quantity: 1 }],
    shippingAddress: 'K6 Load Test',
    paymentMethod: 'COD',
  });

  const params = {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${AUTH_TOKEN}`,
      'Idempotency-Key': idempotencyKey,
    },
  };

  const res = http.post(`${BASE_URL}/api/v1/orders`, payload, params);

  check(res, {
    'no 5xx server error': (r) => r.status < 500,
    'expected 200/201 or 409/400': (r) =>
      [200, 201, 400, 409, 429].includes(r.status),
  });
}
