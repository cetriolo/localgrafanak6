import http from 'k6/http';
import { check, sleep } from 'k6';

// Smoke Test: Minimal load to verify system works
export const options = {
  vus: 1, // 1 virtual user
  duration: '1m', // 1 minute
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% of requests should be below 500ms
    http_req_failed: ['rate<0.1'], // Error rate should be less than 10%
  },
  tags: {
    test_type: 'smoke',
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://app:8080';

export default function () {
  // Test home endpoint
  let res = http.get(`${BASE_URL}/`);
  check(res, {
    'home status is 200': (r) => r.status === 200,
  });

  sleep(1);

  // Test fast endpoint
  res = http.get(`${BASE_URL}/api/fast`);
  check(res, {
    'fast status is 200': (r) => r.status === 200,
    'fast response time < 100ms': (r) => r.timings.duration < 100,
  });

  sleep(1);

  // Test random endpoint
  res = http.get(`${BASE_URL}/api/random`);
  check(res, {
    'random status is 200': (r) => r.status === 200,
  });

  sleep(1);
}

export function handleSummary(data) {
  return {
    '/tmp/k6-smoke-summary.json': JSON.stringify(data),
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
  };
}

function textSummary(data, options) {
  const indent = options.indent || '';
  const enableColors = options.enableColors || false;

  let output = '\n' + indent + '======== SMOKE TEST SUMMARY ========\n';

  const metrics = data.metrics;
  if (metrics.http_reqs) {
    output += indent + `Total Requests: ${metrics.http_reqs.values.count}\n`;
  }
  if (metrics.http_req_duration) {
    output += indent + `Avg Duration: ${metrics.http_req_duration.values.avg.toFixed(2)}ms\n`;
    output += indent + `95th Percentile: ${metrics.http_req_duration.values['p(95)'].toFixed(2)}ms\n`;
  }
  if (metrics.http_req_failed) {
    const failRate = (metrics.http_req_failed.values.rate * 100).toFixed(2);
    output += indent + `Failed Requests: ${failRate}%\n`;
  }

  output += indent + '====================================\n';

  return output;
}
