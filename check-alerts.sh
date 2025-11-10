#!/bin/bash

# Script to check active alerts from Prometheus

echo "=== Checking Prometheus Alerts ==="
echo ""

# Check if Prometheus is reachable
if ! curl -s http://localhost:9091/-/healthy > /dev/null 2>&1; then
    echo "ERROR: Cannot connect to Prometheus at localhost:9091"
    echo "Make sure Prometheus is running: docker-compose ps prometheus"
    exit 1
fi

# Get active alerts
ALERTS=$(curl -s http://localhost:9091/api/v1/alerts | jq -r '.data.alerts')

# Count alerts
FIRING_COUNT=$(echo "$ALERTS" | jq '[.[] | select(.state=="firing")] | length')
PENDING_COUNT=$(echo "$ALERTS" | jq '[.[] | select(.state=="pending")] | length')
TOTAL_COUNT=$(echo "$ALERTS" | jq 'length')

echo "Total Alerts: $TOTAL_COUNT"
echo "Firing: $FIRING_COUNT"
echo "Pending: $PENDING_COUNT"
echo ""

if [ "$FIRING_COUNT" -gt 0 ]; then
    echo "=== FIRING ALERTS ==="
    echo "$ALERTS" | jq -r '.[] | select(.state=="firing") |
        "[\(.labels.severity // "unknown")] \(.labels.alertname): \(.annotations.summary // .annotations.description)"'
    echo ""
fi

if [ "$PENDING_COUNT" -gt 0 ]; then
    echo "=== PENDING ALERTS ==="
    echo "$ALERTS" | jq -r '.[] | select(.state=="pending") |
        "[\(.labels.severity // "unknown")] \(.labels.alertname): \(.annotations.summary // .annotations.description)"'
    echo ""
fi

if [ "$TOTAL_COUNT" -eq 0 ]; then
    echo "✓ No active alerts"
fi

echo ""
echo "For detailed view:"
echo "  Prometheus: http://localhost:9091/alerts"
echo "  Alertmanager: http://localhost:9093"
echo "  Grafana: http://localhost:3000/d/alerts-overview"
