import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '10s', target: 50 },    // Warm-up to 50 concurrent users
    { duration: '15s', target: 200 },   // Moderate load: 200 concurrent users
    { duration: '15s', target: 500 },   // Heavy load: 500 concurrent users
    { duration: '15s', target: 1000 },  // Extreme spike: 1,000 concurrent users
    { duration: '10s', target: 0 },     // Ramp-down & cool-off
  ],
  thresholds: {
    http_req_failed: ['rate<0.05'], // Under 5% errors
    http_req_duration: ['p(95)<3000'], // 95% of requests under 3000ms
  },
};

const BASE_URL = 'http://localhost:4200';

export default function () {
  const routes = [
    '/',
    '/tra-cuu-don-hang',
    '/tra-cuu-bao-hanh',
    '/pc-builder/custom',
    '/he-thong-showroom',
  ];

  // Randomly distribute requests across pages like real users
  const path = routes[Math.floor(Math.random() * routes.length)];
  const res = http.get(`${BASE_URL}${path}`, {
    headers: {
      'User-Agent': 'k6-load-tester/1.0 (stress-testing)',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    },
    timeout: '10s',
  });

  check(res, {
    'status is 200': (r) => r.status === 200,
    'body is not empty': (r) => r.body && r.body.length > 500,
  });

  sleep(0.1);
}
