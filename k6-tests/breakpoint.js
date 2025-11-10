import http from 'k6/http';
import { check, sleep } from 'k6';

// Breakpoint Test: Gradually increase load until system breaks
export const options = {
  stages: [
    { duration: '2m', target: 20 },
    { duration: '2m', target: 40 },
    { duration: '2m', target: 60 },
    { duration: '2m', target: 80 },
    { duration: '2m', target: 100 },
    { duration: '2m', target: 120 },
    { duration: '2m', target: 140 },
    { duration: '2m', target: 160 },
    { duration: '2m', target: 180 },
    { duration: '2m', target: 200 },
    { duration: '5m', target: 200 }, // Sustain max load
    { duration: '3m', target: 0 },
  ],
  thresholds: {
    // No strict thresholds - we want to see where it breaks
    http_req_duration: ['p(95)<10000'],
    http_req_failed: ['rate<0.5'],
  },
  tags: {
    test_type: 'breakpoint',
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://app:8080';

export default function () {
  const endpoints = [
    `${BASE_URL}/api/fast`,
    `${BASE_URL}/api/random`,
    `${BASE_URL}/api/slow`,
  ];

  const selectedEndpoint = endpoints[Math.floor(Math.random() * endpoints.length)];

  const startTime = Date.now();
  const res = http.get(selectedEndpoint);
  const duration = Date.now() - startTime;

  check(res, {
    'status is success': (r) => r.status >= 200 && r.status < 300,
    'response time acceptable': () => duration < 5000,
    'not connection error': (r) => r.status !== 0,
  });

  // Shorter sleep to increase pressure
  sleep(0.3);
}

export function handleSummary(data) {
  return {
    '/tmp/k6-breakpoint-summary.json': JSON.stringify(data),
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
  };
}

function textSummary(data, options) {
  const indent = options.indent || '';

  let output = '\n' + indent + '======= BREAKPOINT TEST SUMMARY =======\n';

  const metrics = data.metrics;
  if (metrics.http_reqs) {
    output += indent + `Total Requests: ${metrics.http_reqs.values.count}\n`;
    output += indent + `Peak RPS: ${metrics.http_reqs.values.rate.toFixed(2)}\n`;
  }
  if (metrics.http_req_duration) {
    output += indent + `Avg Duration: ${metrics.http_req_duration.values.avg.toFixed(2)}ms\n`;
    output += indent + `Max Duration: ${metrics.http_req_duration.values.max.toFixed(2)}ms\n`;
    output += indent + `95th Percentile: ${metrics.http_req_duration.values['p(95)'].toFixed(2)}ms\n`;
    output += indent + `99th Percentile: ${metrics.http_req_duration.values['p(99)'].toFixed(2)}ms\n`;
  }
  if (metrics.http_req_failed) {
    const failRate = (metrics.http_req_failed.values.rate * 100).toFixed(2);
    const failedCount = metrics.http_req_failed.values.passes || 0;
    output += indent + `Failed Requests: ${failRate}% (${failedCount} requests)\n`;
  }
  if (metrics.vus) {
    output += indent + `Peak VUs: ${metrics.vus.values.max}\n`;
  }

  output += indent + '=======================================\n';
  output += indent + 'ANALYSIS: Review graphs to identify breakpoint\n';
  output += indent + '- Look for sudden increase in error rate\n';
  output += indent + '- Look for response time degradation\n';
  output += indent + '- Identify max sustainable load\n';

  return output;
}
