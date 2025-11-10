#!/bin/bash

echo "Running Breakpoint Test..."
echo "Gradually increasing load to find system limits..."
docker-compose run --rm \
  -e K6_PROMETHEUS_RW_SERVER_URL=http://prometheus:9090/api/v1/write \
  -e BASE_URL=http://app:8080 \
  k6 run --out experimental-prometheus-rw /scripts/breakpoint.js
