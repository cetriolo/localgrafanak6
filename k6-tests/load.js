import http from 'k6/http';
import { check, sleep } from 'k6';

// Load Test: Normal load to verify system handles typical traffic
export const options = {
  stages: [
    { duration: '2m', target: 10 }, // Ramp up to 10 users over 2 minutes
    { duration: '5m', target: 10 }, // Stay at 10 users for 5 minutes
    { duration: '2m', target: 0 },  // Ramp down to 0 users
  ],
  thresholds: {
    http_req_duration: ['p(95)<1000'], // 95% of requests should be below 1s
    http_req_failed: ['rate<0.05'], // Error rate should be less than 5%
  },
  tags: {
    test_type: 'load',
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://app:8080';

export default function () {
  // Test multiple endpoints in sequence
  const endpoints = [
    { url: `${BASE_URL}/`, name: 'home' },
    { url: `${BASE_URL}/api/fast`, name: 'fast' },
    { url: `${BASE_URL}/api/slow`, name: 'slow' },
    { url: `${BASE_URL}/api/random`, name: 'random' },
    { url: `${BASE_URL}/api/error`, name: 'error' },
  ];

  // Random endpoint selection
  const endpoint = endpoints[Math.floor(Math.random() * endpoints.length)];

  const res = http.get(endpoint.url);
  check(res, {
    [`${endpoint.name} status is 2xx`]: (r) => r.status >= 200 && r.status < 300,
    [`${endpoint.name} response time < 2s`]: (r) => r.timings.duration < 2000,
  });

  // Test heavy endpoint occasionally
  if (Math.random() < 0.2) {
    const heavyRes = http.post(`${BASE_URL}/api/heavy`, JSON.stringify({}), {
      headers: { 'Content-Type': 'application/json' },
    });
    check(heavyRes, {
      'heavy status is 200': (r) => r.status === 200,
    });
  }

  sleep(1);
}

export function handleSummary(data) {
  return {
    '/tmp/k6-load-summary.json': JSON.stringify(data),
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
  };
}

function textSummary(data, options) {
  const indent = options.indent || '';

  let output = '\n' + indent + '======== LOAD TEST SUMMARY ========\n';

  const metrics = data.metrics;
  if (metrics.http_reqs) {
    output += indent + `Total Requests: ${metrics.http_reqs.values.count}\n`;
    output += indent + `Requests/sec: ${metrics.http_reqs.values.rate.toFixed(2)}\n`;
  }
  if (metrics.http_req_duration) {
    output += indent + `Avg Duration: ${metrics.http_req_duration.values.avg.toFixed(2)}ms\n`;
    output += indent + `Min Duration: ${metrics.http_req_duration.values.min.toFixed(2)}ms\n`;
    output += indent + `Max Duration: ${metrics.http_req_duration.values.max.toFixed(2)}ms\n`;
    output += indent + `90th Percentile: ${metrics.http_req_duration.values['p(90)'].toFixed(2)}ms\n`;
    output += indent + `95th Percentile: ${metrics.http_req_duration.values['p(95)'].toFixed(2)}ms\n`;
  }
  if (metrics.http_req_failed) {
    const failRate = (metrics.http_req_failed.values.rate * 100).toFixed(2);
    output += indent + `Failed Requests: ${failRate}%\n`;
  }
  if (metrics.vus) {
    output += indent + `Peak VUs: ${metrics.vus.values.max}\n`;
  }

  output += indent + '===================================\n';

  return output;
}
