import http from 'k6/http';
import { check, sleep } from 'k6';

// Performance Test: Sustained load to evaluate system stability over time
export const options = {
  stages: [
    { duration: '3m', target: 15 },  // Ramp up to 15 users
    { duration: '10m', target: 15 }, // Stay at 15 users for extended period
    { duration: '3m', target: 0 },   // Ramp down to 0 users
  ],
  thresholds: {
    http_req_duration: ['p(95)<800', 'p(99)<1500'], // Performance thresholds
    http_req_failed: ['rate<0.05'], // Error rate should be less than 5%
    http_reqs: ['rate>10'], // Should handle at least 10 requests per second
  },
  tags: {
    test_type: 'performance',
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://app:8080';

export default function () {
  // Simulate realistic user behavior with different scenarios
  const scenario = Math.random();

  if (scenario < 0.3) {
    // Scenario 1: Fast operations (30%)
    const res = http.get(`${BASE_URL}/api/fast`);
    check(res, {
      'fast status is 200': (r) => r.status === 200,
      'fast duration < 100ms': (r) => r.timings.duration < 100,
    });
    sleep(0.5);
  } else if (scenario < 0.6) {
    // Scenario 2: Mixed operations (30%)
    const batch = http.batch([
      ['GET', `${BASE_URL}/api/fast`],
      ['GET', `${BASE_URL}/api/random`],
    ]);

    batch.forEach((response, index) => {
      check(response, {
        [`batch[${index}] status is 200`]: (r) => r.status === 200,
      });
    });
    sleep(1);
  } else if (scenario < 0.85) {
    // Scenario 3: Slow operations (25%)
    const res = http.get(`${BASE_URL}/api/slow`);
    check(res, {
      'slow status is 200': (r) => r.status === 200,
      'slow duration < 1000ms': (r) => r.timings.duration < 1000,
    });
    sleep(1.5);
  } else {
    // Scenario 4: Heavy operations (15%)
    const res = http.post(`${BASE_URL}/api/heavy`, JSON.stringify({}), {
      headers: { 'Content-Type': 'application/json' },
    });
    check(res, {
      'heavy status is 200': (r) => r.status === 200,
      'heavy completed': (r) => r.body.includes('result'),
    });
    sleep(2);
  }

  // Check results endpoint periodically
  if (Math.random() < 0.1) {
    const resultsRes = http.get(`${BASE_URL}/api/results`);
    check(resultsRes, {
      'results endpoint accessible': (r) => r.status === 200,
      'results has data': (r) => {
        try {
          const data = JSON.parse(r.body);
          return data.Results !== null;
        } catch {
          return false;
        }
      },
    });
  }
}

export function handleSummary(data) {
  return {
    '/tmp/k6-performance-summary.json': JSON.stringify(data),
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
  };
}

function textSummary(data, options) {
  const indent = options.indent || '';

  let output = '\n' + indent + '======== PERFORMANCE TEST SUMMARY ========\n';

  const metrics = data.metrics;
  if (metrics.http_reqs) {
    output += indent + `Total Requests: ${metrics.http_reqs.values.count}\n`;
    output += indent + `Requests/sec: ${metrics.http_reqs.values.rate.toFixed(2)}\n`;
  }
  if (metrics.http_req_duration) {
    output += indent + `Avg Duration: ${metrics.http_req_duration.values.avg.toFixed(2)}ms\n`;
    output += indent + `Med Duration: ${metrics.http_req_duration.values.med.toFixed(2)}ms\n`;
    output += indent + `Min Duration: ${metrics.http_req_duration.values.min.toFixed(2)}ms\n`;
    output += indent + `Max Duration: ${metrics.http_req_duration.values.max.toFixed(2)}ms\n`;
    output += indent + `90th Percentile: ${metrics.http_req_duration.values['p(90)'].toFixed(2)}ms\n`;
    output += indent + `95th Percentile: ${metrics.http_req_duration.values['p(95)'].toFixed(2)}ms\n`;
    output += indent + `99th Percentile: ${metrics.http_req_duration.values['p(99)'].toFixed(2)}ms\n`;
  }
  if (metrics.http_req_failed) {
    const failRate = (metrics.http_req_failed.values.rate * 100).toFixed(2);
    const failedCount = metrics.http_req_failed.values.passes || 0;
    output += indent + `Failed Requests: ${failRate}% (${failedCount} requests)\n`;
  }
  if (metrics.vus) {
    output += indent + `Virtual Users: ${metrics.vus.values.max}\n`;
  }
  if (metrics.iterations) {
    output += indent + `Total Iterations: ${metrics.iterations.values.count}\n`;
  }

  output += indent + '==========================================\n';

  return output;
}
