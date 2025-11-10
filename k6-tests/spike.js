import http from 'k6/http';
import { check, sleep } from 'k6';

// Spike Test: Test system behavior under sudden extreme load
export const options = {
  stages: [
    { duration: '2m', target: 10 },   // Normal load
    { duration: '30s', target: 200 }, // Sudden spike!
    { duration: '3m', target: 200 },  // Sustained spike
    { duration: '2m', target: 10 },   // Recovery to normal
    { duration: '2m', target: 0 },    // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<5000'], // More lenient during spike
    http_req_failed: ['rate<0.3'], // Allow higher error rate during spike
  },
  tags: {
    test_type: 'spike',
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://app:8080';

export default function () {
  const endpoints = [
    { url: `${BASE_URL}/api/fast`, weight: 0.5 },
    { url: `${BASE_URL}/api/slow`, weight: 0.2 },
    { url: `${BASE_URL}/api/random`, weight: 0.2 },
    { url: `${BASE_URL}/api/error`, weight: 0.1 },
  ];

  // Weighted random selection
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
    'status is not 0': (r) => r.status !== 0,
  });

  // Very short sleep to maximize load during spike
  sleep(0.1);
}

export function handleSummary(data) {
  return {
    '/tmp/k6-spike-summary.json': JSON.stringify(data),
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
  };
}

function textSummary(data, options) {
  const indent = options.indent || '';

  let output = '\n' + indent + '========= SPIKE TEST SUMMARY =========\n';

  const metrics = data.metrics;
  if (metrics.http_reqs) {
    output += indent + `Total Requests: ${metrics.http_reqs.values.count}\n`;
    output += indent + `Requests/sec: ${metrics.http_reqs.values.rate.toFixed(2)}\n`;
  }
  if (metrics.http_req_duration) {
    output += indent + `Avg Duration: ${metrics.http_req_duration.values.avg.toFixed(2)}ms\n`;
    output += indent + `Max Duration: ${metrics.http_req_duration.values.max.toFixed(2)}ms\n`;
    output += indent + `95th Percentile: ${metrics.http_req_duration.values['p(95)'].toFixed(2)}ms\n`;
  }
  if (metrics.http_req_failed) {
    const failRate = (metrics.http_req_failed.values.rate * 100).toFixed(2);
    output += indent + `Failed Requests: ${failRate}%\n`;
  }
  if (metrics.vus) {
    output += indent + `Peak VUs: ${metrics.vus.values.max}\n`;
  }

  output += indent + '======================================\n';

  return output;
}
