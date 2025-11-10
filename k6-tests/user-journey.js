import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Counter, Trend } from 'k6/metrics';

// User Journey Test: Simulate realistic user behavior with multiple steps
export const options = {
  stages: [
    { duration: '2m', target: 10 },
    { duration: '5m', target: 10 },
    { duration: '2m', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'],
    http_req_failed: ['rate<0.05'],
    'journey_completed': ['rate>0.9'], // 90% of journeys should complete
  },
  tags: {
    test_type: 'user-journey',
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://app:8080';

// Custom metrics
const journeyCompleted = new Counter('journey_completed');
const journeyFailed = new Counter('journey_failed');
const journeyDuration = new Trend('journey_duration');

export default function () {
  const journeyStart = Date.now();
  let journeySuccess = true;

  // User Journey: Browse -> Search -> View Details -> Action

  // Step 1: Browse Homepage
  group('Browse Homepage', function () {
    const res = http.get(`${BASE_URL}/`);
    const success = check(res, {
      'homepage loaded': (r) => r.status === 200,
      'homepage has content': (r) => r.body.includes('K6 Load Testing API'),
    });
    if (!success) journeySuccess = false;

    sleep(2); // User reads the page
  });

  // Step 2: Quick Navigation (Fast endpoints)
  group('Quick Navigation', function () {
    const responses = http.batch([
      ['GET', `${BASE_URL}/api/fast`],
      ['GET', `${BASE_URL}/api/random`],
    ]);

    responses.forEach((res, index) => {
      const success = check(res, {
        [`navigation ${index} successful`]: (r) => r.status === 200,
      });
      if (!success) journeySuccess = false;
    });

    sleep(1.5);
  });

  // Step 3: View Detailed Content (Slow endpoint)
  group('View Details', function () {
    const res = http.get(`${BASE_URL}/api/slow`);
    const success = check(res, {
      'details loaded': (r) => r.status === 200,
      'details response time ok': (r) => r.timings.duration < 1000,
    });
    if (!success) journeySuccess = false;

    sleep(3); // User reads detailed content
  });

  // Step 4: Perform Action (Heavy operation)
  group('Perform Action', function () {
    const res = http.post(
      `${BASE_URL}/api/heavy`,
      JSON.stringify({ action: 'process' }),
      {
        headers: { 'Content-Type': 'application/json' },
      }
    );
    const success = check(res, {
      'action completed': (r) => r.status === 200,
      'action has result': (r) => {
        try {
          const body = JSON.parse(r.body);
          return body.result !== undefined;
        } catch {
          return false;
        }
      },
    });
    if (!success) journeySuccess = false;

    sleep(2);
  });

  // Step 5: Check Results (Optional - 30% of users)
  if (Math.random() < 0.3) {
    group('Check Results', function () {
      const res = http.get(`${BASE_URL}/api/results`);
      check(res, {
        'results accessible': (r) => r.status === 200,
      });
      sleep(1);
    });
  }

  // Step 6: Handle Errors (Random error endpoint - 20% of users)
  if (Math.random() < 0.2) {
    group('Error Handling', function () {
      const res = http.get(`${BASE_URL}/api/error`);
      check(res, {
        'error handled gracefully': (r) => r.status !== 0,
      });
      sleep(1);
    });
  }

  // Record journey completion
  const journeyEnd = Date.now();
  const totalDuration = journeyEnd - journeyStart;

  journeyDuration.add(totalDuration);

  if (journeySuccess) {
    journeyCompleted.add(1);
  } else {
    journeyFailed.add(1);
  }

  // Think time between journeys
  sleep(Math.random() * 3 + 2); // 2-5 seconds
}

export function handleSummary(data) {
  return {
    '/tmp/k6-user-journey-summary.json': JSON.stringify(data),
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
  };
}

function textSummary(data, options) {
  const indent = options.indent || '';

  let output = '\n' + indent + '====== USER JOURNEY TEST SUMMARY ======\n';

  const metrics = data.metrics;

  if (metrics.http_reqs) {
    output += indent + `Total Requests: ${metrics.http_reqs.values.count}\n`;
  }

  if (metrics.iterations) {
    output += indent + `User Journeys: ${metrics.iterations.values.count}\n`;
  }

  if (metrics.journey_completed) {
    const completed = metrics.journey_completed.values.count || 0;
    output += indent + `Completed Journeys: ${completed}\n`;
  }

  if (metrics.journey_failed) {
    const failed = metrics.journey_failed.values.count || 0;
    output += indent + `Failed Journeys: ${failed}\n`;
  }

  if (metrics.journey_duration) {
    output += indent + `Avg Journey Duration: ${metrics.journey_duration.values.avg.toFixed(2)}ms\n`;
    output += indent + `Min Journey Duration: ${metrics.journey_duration.values.min.toFixed(2)}ms\n`;
    output += indent + `Max Journey Duration: ${metrics.journey_duration.values.max.toFixed(2)}ms\n`;
  }

  if (metrics.http_req_duration) {
    output += indent + `Avg Request Duration: ${metrics.http_req_duration.values.avg.toFixed(2)}ms\n`;
    output += indent + `95th Percentile: ${metrics.http_req_duration.values['p(95)'].toFixed(2)}ms\n`;
  }

  if (metrics.http_req_failed) {
    const failRate = (metrics.http_req_failed.values.rate * 100).toFixed(2);
    output += indent + `Request Failure Rate: ${failRate}%\n`;
  }

  output += indent + '=======================================\n';
  output += indent + 'JOURNEY STEPS:\n';
  output += indent + '1. Browse Homepage\n';
  output += indent + '2. Quick Navigation\n';
  output += indent + '3. View Details\n';
  output += indent + '4. Perform Action\n';
  output += indent + '5. Check Results (30%)\n';
  output += indent + '6. Error Handling (20%)\n';

  return output;
}
