import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

// Custom metrics
const ssrResponseTime = new Trend('ssr_req_duration');
const staticResponseTime = new Trend('static_req_duration');
const errorRate = new Rate('error_rate');

export const options = {
  stages: [
    { duration: '15s', target: 50 },   // Warm-up to 50 VUs
    { duration: '20s', target: 200 },  // Scale to 200 VUs
    { duration: '25s', target: 500 },  // Scale to 500 VUs
    { duration: '30s', target: 1000 }, // Peak stress at 1000 VUs
    { duration: '15s', target: 0 },    // Cool-down
  ],
  thresholds: {
    'http_req_failed': ['rate<0.05'], // Max 5% errors during peak 1000 VU stress
    'http_req_duration': ['p(95)<3500'], // 95% requests under 3.5s under massive concurrency
  },
  discardResponseBodies: false, // Verify HTML/bundle responses
};

const BASE_URL = __ENV.TARGET_URL || 'http://localhost:4200';

// Real static bundle names from build
const STATIC_JS = '/main-QL3AHJAS.js';
const STATIC_CSS = '/styles-A5ZTVF53.css';

export default function () {
  // 1. SSR HTML Pages (Testing Node.js SSR rendering + Express event loop)
  group('SSR HTML Routes', function () {
    const pages = [
      '/',
      '/tra-cuu-don-hang',
      '/tra-cuu-bao-hanh',
      '/pc-builder/custom',
    ];
    
    // Distribute simulated user traffic across pages
    const targetPage = pages[Math.floor(Math.random() * pages.length)];
    const res = http.get(`${BASE_URL}${targetPage}`, {
      headers: {
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'User-Agent': 'k6-stress-tester/1.0',
        'Accept-Encoding': 'gzip, deflate, br',
      },
      tags: { name: 'SSR_Page' },
    });

    ssrResponseTime.add(res.timings.duration);
    const success = check(res, {
      'SSR status is 200': (r) => r.status === 200,
      'SSR returns HTML content': (r) => r.headers['Content-Type'] && r.headers['Content-Type'].includes('text/html'),
      'SSR contains app root': (r) => r.body && (r.body.includes('app-root') || r.body.includes('<!DOCTYPE html>')),
    });
    errorRate.add(!success);
  });

  // 2. Static Asset Delivery (Testing Express static file streaming under concurrency)
  group('Static Assets', function () {
    const assets = [STATIC_JS, STATIC_CSS];
    const targetAsset = assets[Math.floor(Math.random() * assets.length)];
    const res = http.get(`${BASE_URL}${targetAsset}`, {
      headers: {
        'Accept': '*/*',
        'Accept-Encoding': 'gzip, deflate, br',
      },
      tags: { name: 'Static_Asset' },
    });

    staticResponseTime.add(res.timings.duration);
    const success = check(res, {
      'Static asset status is 200': (r) => r.status === 200,
      'Static asset not empty': (r) => r.body && r.body.length > 500,
    });
    errorRate.add(!success);
  });

  // Short realistic user think-time between browsing actions
  sleep(0.1 + Math.random() * 0.2);
}
