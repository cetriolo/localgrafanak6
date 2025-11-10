import http from 'k6/http';
import { check, sleep } from 'k6';

// Soak Test: Extended test to find memory leaks and performance degradation
export const options = {
  stages: [
    { duration: '5m', target: 20 },   // Ramp up to moderate load
    { duration: '3h', target: 20 },   // Stay at load for 3 hours
    { duration: '5m', target: 0 },    // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<1000', 'p(99)<2000'],
    http_req_failed: ['rate<0.05'],
    // Check that response time doesn't degrade over time
    'http_req_duration{percentile:95}': ['value<1200'],
  },
  tags: {
    test_type: 'soak',
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://app:8080';

export default function () {
  const scenario = Math.random();

  if (scenario < 0.4) {
    // Fast operations (40%)
    const res = http.get(`${BASE_URL}/api/fast`);
    check(res, {
      'fast status is 200': (r) => r.status === 200,
    });
    sleep(1);
  } else if (scenario < 0.7) {
    // Random operations (30%)
    const res = http.get(`${BASE_URL}/api/random`);
    check(res, {
      'random status is 200': (r) => r.status === 200,
    });
    sleep(1.5);
  } else if (scenario < 0.9) {
    // Slow operations (20%)
    const res = http.get(`${BASE_URL}/api/slow`);
    check(res, {
      'slow status is 200': (r) => r.status === 200,
    });
    sleep(2);
  } else {
    // Heavy operations (10%)
    const res = http.post(`${BASE_URL}/api/heavy`, JSON.stringify({}), {
      headers: { 'Content-Type': 'application/json' },
    });
    check(res, {
      'heavy status is 200': (r) => r.status === 200,
    });
    sleep(2);
  }

  // Periodically check results endpoint
  if (Math.random() < 0.05) {
    const resultsRes = http.get(`${BASE_URL}/api/results`);
    check(resultsRes, {
      'results accessible': (r) => r.status === 200,
    });
  }
}

export function handleSummary(data) {
  return {
    '/tmp/k6-soak-summary.json': JSON.stringify(data),
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
  };
}

function textSummary(data, options) {
  const indent = options.indent || '';

  let output = '\n' + indent + '========= SOAK TEST SUMMARY ==========\n';

  const metrics = data.metrics;
  if (metrics.http_reqs) {
    output += indent + `Total Requests: ${metrics.http_reqs.values.count}\n`;
    output += indent + `Requests/sec: ${metrics.http_reqs.values.rate.toFixed(2)}\n`;
  }
  if (metrics.http_req_duration) {
    output += indent + `Avg Duration: ${metrics.http_req_duration.values.avg.toFixed(2)}ms\n`;
    output += indent + `Med Duration: ${metrics.http_req_duration.values.med.toFixed(2)}ms\n`;
    output += indent + `95th Percentile: ${metrics.http_req_duration.values['p(95)'].toFixed(2)}ms\n`;
    output += indent + `99th Percentile: ${metrics.http_req_duration.values['p(99)'].toFixed(2)}ms\n`;
  }
  if (metrics.http_req_failed) {
    const failRate = (metrics.http_req_failed.values.rate * 100).toFixed(2);
    output += indent + `Failed Requests: ${failRate}%\n`;
  }
  if (metrics.iterations) {
    output += indent + `Total Iterations: ${metrics.iterations.values.count}\n`;
  }

  output += indent + '======================================\n';
  output += indent + 'NOTE: Review metrics over time for degradation\n';

  return output;
}
