# K6 Load Testing Enhancements

This document describes the enhancements added to the k6 load testing setup.

## 1. Custom Grafana Dashboards

Three new professional dashboards have been added:

### Performance Analysis Dashboard
**Access:** http://localhost:3000/d/performance-analysis

**Features:**
- Request rate by endpoint with success/error breakdown
- Response time percentiles (p50, p95, p99) by endpoint
- Real-time metrics: Current RPS, p95 Latency, Error Rate, Total Requests
- Response time distribution heatmap
- Request distribution pie chart by endpoint
- Status code distribution

**Use Cases:**
- Deep dive into performance characteristics
- Identify slow endpoints
- Monitor latency trends
- Analyze request patterns

### Error Tracking Dashboard
**Access:** http://localhost:3000/d/error-tracking

**Features:**
- Error rate by status code (4xx, 5xx) with stacked area chart
- Error rate percentage by endpoint with threshold warnings
- Error counts for last hour (4xx and 5xx)
- Success rate gauge (SLA monitoring)
- Error rate table by endpoint with color coding
- Errors over time (1-hour buckets)
- Top 10 errors bar gauge

**Use Cases:**
- Monitor error rates and patterns
- Identify problematic endpoints
- Track SLA compliance
- Debug issues during load tests

### Real-time Test Monitoring Dashboard
**Access:** http://localhost:3000/d/realtime-test-monitoring

**Features:**
- Large stat panels for: Current RPS, p95 Latency, Error Rate, Requests (last 5m)
- Real-time request rate graph (30s window)
- Live response times (p50, p95)
- Live error tracking with stacked chart
- Endpoint summary table with RPS, p95 latency, and error rate
- 5-second auto-refresh

**Use Cases:**
- Monitor tests in real-time
- Quick overview during active tests
- Identify issues as they happen
- Present results to stakeholders

### Alerts Overview Dashboard
**Access:** http://localhost:3000/d/alerts-overview

**Features:**
- Active alert counts (total, critical, warning, info)
- Active alerts table with severity color coding
- Alert history over time
- Auto-refresh every 10 seconds

**Use Cases:**
- Monitor active alerts during tests
- Track alert history
- Identify recurring issues

## 2. Complex Test Scenarios

Four new advanced test scenarios have been added:

### Spike Test (`spike.js`)
**Run:** `./run-spike-test.sh`

**Profile:**
- 2m: Normal load (10 VUs)
- 30s: Sudden spike to 200 VUs
- 3m: Sustained spike (200 VUs)
- 2m: Recovery to normal (10 VUs)
- 2m: Ramp down

**Purpose:** Test system behavior under sudden extreme load spikes

**Thresholds:**
- p95 < 5000ms (lenient during spike)
- Error rate < 30%

### Soak Test (`soak.js`)
**Run:** `./run-soak-test.sh`

**Profile:**
- 5m: Ramp up to 20 VUs
- 3h: Sustained load at 20 VUs
- 5m: Ramp down

**Purpose:** Find memory leaks and performance degradation over extended periods

**Thresholds:**
- p95 < 1000ms, p99 < 2000ms
- Error rate < 5%
- Monitor for degradation over time

**Note:** This is a long-running test (3+ hours)

### Breakpoint Test (`breakpoint.js`)
**Run:** `./run-breakpoint-test.sh`

**Profile:**
- Gradually increases from 20 to 200 VUs in 20 VU increments
- 2 minutes per stage
- Identifies system breaking point

**Purpose:** Find maximum capacity and failure modes

**Thresholds:**
- p95 < 10000ms (very lenient)
- Error rate < 50%

**Analysis:** Review graphs to identify where errors spike and response times degrade

### User Journey Test (`user-journey.js`)
**Run:** `./run-user-journey-test.sh`

**Profile:**
- Simulates realistic user behavior with 6 steps
- 10 concurrent users
- 9-minute duration

**User Journey Steps:**
1. Browse Homepage
2. Quick Navigation (fast endpoints)
3. View Details (slow endpoint)
4. Perform Action (heavy computation)
5. Check Results (30% of users)
6. Error Handling (20% of users)

**Custom Metrics:**
- `journey_completed` - Track successful journey completion
- `journey_failed` - Track failed journeys
- `journey_duration` - End-to-end journey time

**Purpose:** Test realistic user workflows and measure end-to-end experience

## 3. Prometheus Alerting Rules

Comprehensive alerting rules have been added across multiple categories:

### Alert Categories

#### API Performance Alerts
- **HighErrorRate**: Error rate > 5% for 2 minutes (Warning)
- **CriticalErrorRate**: Error rate > 15% for 1 minute (Critical)
- **HighResponseTime**: p95 > 1s for 3 minutes (Warning)
- **VeryHighResponseTime**: p95 > 3s for 1 minute (Critical)
- **EndpointHighErrorRate**: Per-endpoint error rate > 10% (Warning)
- **ServerErrors**: 5xx errors detected (Critical)
- **EndpointPerformanceDegradation**: 50% slower than 1-hour average (Warning)

#### System Health Alerts
- **ServiceDown**: Service unavailable for 1 minute (Critical)
- **PrometheusScrapeFailure**: Scrape failures for 2 minutes (Warning)
- **HighScrapeDuration**: Scrape taking > 1s (Warning)

#### Load Testing Alerts
- **LoadTestThresholdBreached**: p95 > 2s during tests (Info)
- **LoadTestHighConcurrency**: RPS > 100 (Info)
- **LoadTestErrorSpike**: Error rate > 20% during tests (Info)

#### Business Metrics Alerts
- **SuddenTrafficDrop**: Traffic drops below 50% of average (Warning)
- **TrafficSpike**: Traffic 3x higher than average (Info)
- **SuccessRateBelowSLA**: Success rate < 95% (Critical)

### Alert Severities
- **Critical**: Immediate action required
- **Warning**: Needs attention
- **Info**: Informational, no action needed

### Checking Alerts

#### Command Line
```bash
./check-alerts.sh
```

#### Web Interfaces
- **Prometheus Alerts**: http://localhost:9091/alerts
- **Alertmanager**: http://localhost:9093
- **Grafana Dashboard**: http://localhost:3000/d/alerts-overview

## Infrastructure Updates

### New Services

#### Alertmanager
- **Port**: 9093
- **Purpose**: Alert routing and management
- **Config**: `alertmanager/alertmanager.yml`
- **Data**: Persistent volume `alertmanager-data`

### Updated Configurations

#### Prometheus
- Added alert rules: `/etc/prometheus/alert-rules.yml`
- Configured Alertmanager integration
- Enabled native histograms for k6 metrics

#### Docker Compose
- Added Alertmanager service
- Updated Prometheus volumes to include alert rules
- Added alertmanager-data volume
- Fixed dependency chain (Prometheus depends on Alertmanager)

## Quick Start Guide

### 1. Start All Services
```bash
docker-compose up -d
```

### 2. Verify Services
```bash
docker-compose ps
```

All services should be running:
- app (k6-test-app): http://localhost:8080
- grafana: http://localhost:3000
- prometheus: http://localhost:9091
- alloy: http://localhost:12345
- alertmanager: http://localhost:9093

### 3. Run Tests

#### Basic Tests
```bash
./run-smoke-test.sh        # 1 minute validation
./run-load-test.sh         # 9 minutes normal load
./run-stress-test.sh       # 24 minutes high load
./run-performance-test.sh  # 16 minutes sustained load
```

#### Advanced Tests
```bash
./run-spike-test.sh        # Sudden traffic spike
./run-breakpoint-test.sh   # Find system limits
./run-user-journey-test.sh # Realistic user behavior
./run-soak-test.sh        # 3+ hours endurance test
```

### 4. Monitor Results

#### Real-time Monitoring
Open Grafana dashboards:
1. **Real-time Test Monitoring**: http://localhost:3000/d/realtime-test-monitoring
2. **Performance Analysis**: http://localhost:3000/d/performance-analysis
3. **Error Tracking**: http://localhost:3000/d/error-tracking
4. **Alerts Overview**: http://localhost:3000/d/alerts-overview

#### Check Alerts
```bash
./check-alerts.sh
```

#### API Results
```bash
curl http://localhost:8080/api/results | jq
```

## File Structure

```
.
├── main.go                           # Go application
├── go.mod, go.sum                    # Go dependencies
├── Dockerfile                        # App container build
├── docker-compose.yml                # All services orchestration
│
├── k6-tests/                         # k6 test scripts
│   ├── smoke.js                      # Quick validation
│   ├── load.js                       # Normal load test
│   ├── stress.js                     # High load test
│   ├── performance.js                # Sustained load test
│   ├── spike.js                      # NEW: Spike test
│   ├── soak.js                       # NEW: Endurance test
│   ├── breakpoint.js                 # NEW: Capacity test
│   └── user-journey.js               # NEW: User flow test
│
├── run-*-test.sh                     # Test runner scripts
│
├── prometheus/
│   ├── prometheus.yml                # Prometheus config
│   └── alert-rules.yml               # NEW: Alert rules
│
├── alertmanager/                     # NEW: Alertmanager
│   └── alertmanager.yml              # Alertmanager config
│
├── alloy/
│   └── config.alloy                  # Grafana Alloy config
│
├── grafana/
│   └── provisioning/
│       ├── datasources/
│       │   └── datasource.yml
│       └── dashboards/
│           ├── dashboard.yml
│           ├── k6-dashboard.json
│           ├── performance-analysis.json     # NEW
│           ├── error-tracking.json           # NEW
│           ├── realtime-test-monitoring.json # NEW
│           └── alerts-overview.json          # NEW
│
├── check-alerts.sh                   # NEW: Alert checker
├── README.md                         # Original documentation
└── ENHANCEMENTS.md                   # This file
```

## Alerting Configuration

### Alertmanager Routes

1. **Critical Alerts**: Sent to critical-alerts webhook
2. **Warning Alerts**: Sent to warning-alerts webhook
3. **Test Alerts**: Sent to test-alerts webhook (faster notification)
4. **Default**: All alerts sent to default webhook

### Alert Inhibition

- Critical alerts suppress warning alerts for the same endpoint
- Critical alerts suppress info alerts for the same alert

### Customization

To customize alerting:

1. **Edit alert rules**: `prometheus/alert-rules.yml`
2. **Edit routing**: `alertmanager/alertmanager.yml`
3. **Reload Prometheus**:
   ```bash
   curl -X POST http://localhost:9091/-/reload
   ```

## Best Practices

### Running Tests

1. **Start with smoke test**: Quick validation before longer tests
2. **Monitor in real-time**: Keep Grafana dashboard open
3. **Check alerts**: Use `./check-alerts.sh` during and after tests
4. **Reset results**: `curl -X POST http://localhost:8080/api/results/reset`

### Analyzing Results

1. **Performance Analysis Dashboard**: Deep dive into metrics
2. **Error Tracking Dashboard**: Investigate failures
3. **Alerts Overview**: Check what thresholds were breached
4. **Compare tests**: Run same test multiple times

### Alert Response

1. **Critical alerts**: Investigate immediately
2. **Warning alerts**: Review and plan remediation
3. **Info alerts**: Use for analysis and capacity planning

## Next Steps

1. **Configure Alertmanager receivers**: Add email, Slack, PagerDuty
2. **Tune alert thresholds**: Based on your SLAs
3. **Add custom metrics**: Instrument app with business metrics
4. **Create custom dashboards**: For your specific use cases
5. **Integrate with CI/CD**: Run tests in pipeline
6. **Add more test scenarios**: Based on real user patterns
7. **Set up long-term storage**: For historical analysis

## Troubleshooting

### Alerts Not Firing
```bash
# Check Prometheus rules
curl http://localhost:9091/api/v1/rules | jq

# Check Prometheus targets
curl http://localhost:9091/api/v1/targets | jq

# Check Alertmanager status
curl http://localhost:9093/api/v2/status | jq
```

### Test Failures
```bash
# Check service health
docker-compose ps

# Check app logs
docker-compose logs app

# Check Prometheus logs
docker-compose logs prometheus

# Verify connectivity
docker-compose exec k6 wget -O- http://app:8080
```

### Dashboard Not Showing Data
1. Check time range in Grafana
2. Verify Prometheus datasource
3. Check if metrics are being scraped: http://localhost:9091/targets
4. Verify k6 is sending metrics to Prometheus

## Support

For issues or questions:
1. Check service logs: `docker-compose logs [service]`
2. Verify configuration files
3. Review this documentation
4. Check Prometheus/Grafana documentation

## Credits

Built with:
- Go + Gorilla Mux + Prometheus Client
- k6 Load Testing Tool
- Grafana Alloy
- Prometheus
- Alertmanager
- Grafana
- Docker Compose
