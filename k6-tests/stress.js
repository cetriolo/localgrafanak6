import http from 'k6/http';
import { check, sleep } from 'k6';

// Stress Test: Push system beyond normal load to find breaking points
export const options = {
  stages: [
    { duration: '2m', target: 20 },  // Ramp up to 20 users
    { duration: '5m', target: 20 },  // Stay at 20 users
    { duration: '2m', target: 50 },  // Spike to 50 users
    { duration: '5m', target: 50 },  // Stay at 50 users
    { duration: '2m', target: 100 }, // Spike to 100 users
    { duration: '5m', target: 100 }, // Stay at 100 users
    { duration: '3m', target: 0 },   // Ramp down to 0 users
  ],
  thresholds: {
    http_req_duration: ['p(95)<3000'], // 95% of requests should be below 3s
    http_req_failed: ['rate<0.2'], // Error rate should be less than 20%
  },
  tags: {
    test_type: 'stress',
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://app:8080';

export default function () {
  const endpoints = [
    { url: `${BASE_URL}/api/fast`, weight: 0.4 },
    { url: `${BASE_URL}/api/slow`, weight: 0.2 },
    { url: `${BASE_URL}/api/random`, weight: 0.2 },
    { url: `${BASE_URL}/api/error`, weight: 0.2 },
  ];

  // Weighted random endpoint selection
  const rand = Math.random();
  let cumWeight = 0;
  let selectedEndpoint = endpoints[0].url;

  for (const endpoint of endpoints) {
    cumWeight += endpoint.weight;
    if (rand <= cumWeight) {
      selectedEndpoint = endpoint.url;
      break;
    }
  }

  const res = http.get(selectedEndpoint);
  check(res, {
    'status is 2xx or 5xx': (r) => (r.status >= 200 && r.status < 300) || r.status >= 500,
  });

  // Stress test with multiple concurrent requests
  if (Math.random() < 0.3) {
    const batch = http.batch([
      ['GET', `${BASE_URL}/api/fast`],
      ['GET', `${BASE_URL}/api/random`],
      ['POST', `${BASE_URL}/api/heavy`, JSON.stringify({}), {
        headers: { 'Content-Type': 'application/json' },
      }],
    ]);

    batch.forEach((response, index) => {
      check(response, {
        [`batch[${index}] responded`]: (r) => r.status !== 0,
      });
    });
  }

  // Shorter sleep during stress test
  sleep(0.5);
}

export function handleSummary(data) {
  return {
    '/tmp/k6-stress-summary.json': JSON.stringify(data),
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
  };
}

function textSummary(data, options) {
  const indent = options.indent || '';

  let output = '\n' + indent + '======== STRESS TEST SUMMARY ========\n';

  const metrics = data.metrics;
  if (metrics.http_reqs) {
    output += indent + `Total Requests: ${metrics.http_reqs.values.count}\n`;
    output += indent + `Requests/sec: ${metrics.http_reqs.values.rate.toFixed(2)}\n`;
  }
  if (metrics.http_req_duration) {
    output += indent + `Avg Duration: ${metrics.http_req_duration.values.avg.toFixed(2)}ms\n`;
    output += indent + `Min Duration: ${metrics.http_req_duration.values.min.toFixed(2)}ms\n`;
    output += indent + `Max Duration: ${metrics.http_req_duration.values.max.toFixed(2)}ms\n`;
    output += indent + `95th Percentile: ${metrics.http_req_duration.values['p(95)'].toFixed(2)}ms\n`;
    output += indent + `99th Percentile: ${metrics.http_req_duration.values['p(99)'].toFixed(2)}ms\n`;
  }
  if (metrics.http_req_failed) {
    const failRate = (metrics.http_req_failed.values.rate * 100).toFixed(2);
    output += indent + `Failed Requests: ${failRate}%\n`;
  }
  if (metrics.vus) {
    output += indent + `Peak VUs: ${metrics.vus.values.max}\n`;
  }

  output += indent + '=====================================\n';

  return output;
}
