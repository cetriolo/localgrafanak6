# K6 Load Testing with Grafana Alloy

A comprehensive load testing setup using k6, Grafana Alloy, Prometheus, and Grafana for monitoring and visualizing test results locally.

## Overview

This project provides:
- **Go API Application** - A sample API with various endpoints for testing
- **K6 Test Scripts** - Four types of load tests (smoke, load, stress, performance)
- **Grafana Alloy** - Collects and forwards metrics from k6 and the application
- **Prometheus** - Stores time-series metrics data
- **Grafana** - Visualizes metrics with pre-configured dashboards

## Architecture

```
┌─────────┐     ┌──────────────┐     ┌────────────┐     ┌───────────┐
│   k6    │────▶│ Grafana Alloy│────▶│ Prometheus │────▶│  Grafana  │
└─────────┘     └──────────────┘     └────────────┘     └───────────┘
     │                 ▲
     │                 │
     └────▶ ┌──────────┴───┐
            │   Go App     │
            │  (Port 8080) │
            └──────────────┘
```

## Prerequisites

- Docker
- Docker Compose

## Quick Start

### 1. Start the Infrastructure

```bash
# Start all services (Go app, Grafana Alloy, Prometheus, Grafana)
docker-compose up -d
```

This will start:
- **Go App**: http://localhost:8080
- **Grafana**: http://localhost:3000 (admin/admin)
- **Prometheus**: http://localhost:9091
- **Alloy UI**: http://localhost:12345

### 2. Verify Services

```bash
# Check if all services are running
docker-compose ps

# Check the Go app
curl http://localhost:8080
```

### 3. Run Load Tests

#### Smoke Test (Quick verification, 1 minute)
```bash
./run-smoke-test.sh
```

#### Load Test (Normal load, 9 minutes)
```bash
./run-load-test.sh
```

#### Stress Test (High load to find limits, 24 minutes)
```bash
./run-stress-test.sh
```

#### Performance Test (Sustained load, 16 minutes)
```bash
./run-performance-test.sh
```

### 4. View Results

#### Option 1: Grafana Dashboard
1. Open http://localhost:3000
2. Login with `admin/admin`
3. Navigate to the "K6 Load Testing Dashboard"
4. View real-time metrics during tests

#### Option 2: Application Results API
```bash
# View test results collected by the application
curl http://localhost:8080/api/results | jq

# Reset test results
curl -X POST http://localhost:8080/api/results/reset
```

#### Option 3: Prometheus
1. Open http://localhost:9091
2. Query metrics like:
   - `http_requests_total`
   - `http_request_duration_seconds`
   - `rate(http_requests_total[1m])`

## API Endpoints

The Go application exposes the following endpoints:

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | Home endpoint with API info |
| `/api/fast` | GET | Fast response (~10ms) |
| `/api/slow` | GET | Slow response (~500ms) |
| `/api/random` | GET | Random response time (50-500ms) |
| `/api/heavy` | POST | Heavy computation endpoint |
| `/api/error` | GET | Random errors (30% failure rate) |
| `/api/results` | GET | View aggregated test results |
| `/api/results/reset` | POST | Reset test results |
| `/metrics` | GET | Prometheus metrics endpoint |

## Test Types Explained

### Smoke Test
- **Purpose**: Minimal load to verify the system works
- **Duration**: 1 minute
- **Load**: 1 virtual user
- **Use Case**: Quick sanity check before running larger tests

### Load Test
- **Purpose**: Test normal expected load
- **Duration**: 9 minutes (2m ramp-up, 5m steady, 2m ramp-down)
- **Load**: 10 virtual users
- **Use Case**: Verify system handles typical traffic

### Stress Test
- **Purpose**: Find system breaking points
- **Duration**: 24 minutes with increasing load
- **Load**: Ramps from 20 → 50 → 100 virtual users
- **Use Case**: Identify maximum capacity and failure modes

### Performance Test
- **Purpose**: Evaluate stability under sustained load
- **Duration**: 16 minutes (3m ramp-up, 10m steady, 3m ramp-down)
- **Load**: 15 virtual users
- **Use Case**: Check for memory leaks, performance degradation

## Metrics Collected

### Application Metrics
- `http_requests_total` - Total HTTP requests by endpoint and status
- `http_request_duration_seconds` - Request duration histogram

### k6 Metrics (via Prometheus Remote Write)
- Request rate
- Response times (p50, p90, p95, p99)
- Error rate
- Virtual users
- Iterations

## Project Structure

```
.
├── main.go                    # Go application
├── go.mod                     # Go dependencies
├── Dockerfile                 # Docker build for Go app
├── docker-compose.yml         # All services configuration
├── k6-tests/                  # k6 test scripts
│   ├── smoke.js
│   ├── load.js
│   ├── stress.js
│   └── performance.js
├── alloy/
│   └── config.alloy           # Grafana Alloy configuration
├── prometheus/
│   └── prometheus.yml         # Prometheus configuration
├── grafana/
│   └── provisioning/          # Grafana datasources and dashboards
└── run-*-test.sh             # Test runner scripts
```

## Customization

### Modify Test Parameters

Edit the k6 test files in `k6-tests/` to adjust:
- Virtual users (`vus`)
- Test duration (`duration`)
- Load stages (`stages`)
- Thresholds
- Test scenarios

### Add Custom Endpoints

1. Add new endpoints in `main.go`
2. Rebuild the Docker image: `docker-compose up -d --build app`
3. Update k6 tests to include new endpoints

### Adjust Metrics Collection

Modify `alloy/config.alloy` to:
- Change scrape intervals
- Add new metric sources
- Configure metric transformations

## Troubleshooting

### Services won't start
```bash
# Check logs
docker-compose logs

# Restart services
docker-compose down
docker-compose up -d
```

### k6 tests fail to connect
```bash
# Ensure app is healthy
docker-compose ps
curl http://localhost:8080

# Check network connectivity
docker-compose exec k6 wget -O- http://app:8080
```

### Metrics not appearing in Grafana
1. Check Prometheus is scraping: http://localhost:9091/targets
2. Verify Alloy is receiving metrics: http://localhost:12345
3. Check Grafana datasource configuration

## Clean Up

```bash
# Stop all services
docker-compose down

# Remove volumes (deletes all data)
docker-compose down -v
```

## Performance Tips

1. **For accurate results**: Run tests when the system is idle
2. **Warm-up**: Run a quick test first to warm up the services
3. **Resource limits**: Monitor Docker resource usage during stress tests
4. **Test duration**: Longer tests provide more accurate performance data

## Next Steps

- Add custom dashboards in Grafana
- Implement more complex test scenarios
- Add alerting rules in Prometheus
- Export test results for CI/CD integration
- Scale the application and run comparative tests

## License

MIT

## Contributing

Feel free to open issues or submit pull requests!
