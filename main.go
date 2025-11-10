package main

import (
	"encoding/json"
	"fmt"
	"log"
	"math/rand"
	"net/http"
	"sync"
	"time"

	"github.com/gorilla/mux"
	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/promauto"
	"github.com/prometheus/client_golang/prometheus/promhttp"
)

var (
	// Prometheus metrics
	httpRequestsTotal = promauto.NewCounterVec(
		prometheus.CounterOpts{
			Name: "http_requests_total",
			Help: "Total number of HTTP requests",
		},
		[]string{"method", "endpoint", "status"},
	)

	httpRequestDuration = promauto.NewHistogramVec(
		prometheus.HistogramOpts{
			Name:    "http_request_duration_seconds",
			Help:    "HTTP request duration in seconds",
			Buckets: prometheus.DefBuckets,
		},
		[]string{"method", "endpoint"},
	)

	// Store test results
	testResults = &TestResults{
		Results: make(map[string]*TestMetrics),
	}
	testResultsMux sync.RWMutex
)

type TestMetrics struct {
	TotalRequests   int64     `json:"total_requests"`
	SuccessRequests int64     `json:"success_requests"`
	FailedRequests  int64     `json:"failed_requests"`
	AvgDuration     float64   `json:"avg_duration_ms"`
	MinDuration     float64   `json:"min_duration_ms"`
	MaxDuration     float64   `json:"max_duration_ms"`
	LastUpdated     time.Time `json:"last_updated"`
}

type TestResults struct {
	Results map[string]*TestMetrics
}

func main() {
	r := mux.NewRouter()

	// Test endpoints
	r.HandleFunc("/", homeHandler).Methods("GET")
	r.HandleFunc("/api/fast", fastEndpoint).Methods("GET")
	r.HandleFunc("/api/slow", slowEndpoint).Methods("GET")
	r.HandleFunc("/api/random", randomEndpoint).Methods("GET")
	r.HandleFunc("/api/heavy", heavyEndpoint).Methods("POST")
	r.HandleFunc("/api/error", errorEndpoint).Methods("GET")

	// Results endpoint
	r.HandleFunc("/api/results", resultsHandler).Methods("GET")
	r.HandleFunc("/api/results/reset", resetResultsHandler).Methods("POST")

	// Prometheus metrics endpoint
	r.Handle("/metrics", promhttp.Handler())

	// Middleware
	r.Use(metricsMiddleware)
	r.Use(loggingMiddleware)

	port := ":8080"
	log.Printf("Server starting on port %s", port)
	log.Fatal(http.ListenAndServe(port, r))
}

func metricsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()

		// Create a custom response writer to capture status code
		crw := &customResponseWriter{ResponseWriter: w, statusCode: http.StatusOK}

		next.ServeHTTP(crw, r)

		duration := time.Since(start)

		// Record Prometheus metrics
		route := mux.CurrentRoute(r)
		path, _ := route.GetPathTemplate()
		if path == "" {
			path = r.URL.Path
		}

		httpRequestsTotal.WithLabelValues(
			r.Method,
			path,
			fmt.Sprintf("%d", crw.statusCode),
		).Inc()

		httpRequestDuration.WithLabelValues(
			r.Method,
			path,
		).Observe(duration.Seconds())

		// Update test results
		updateTestResults(path, crw.statusCode, duration)
	})
}

func loggingMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		log.Printf("%s %s", r.Method, r.URL.Path)
		next.ServeHTTP(w, r)
	})
}

type customResponseWriter struct {
	http.ResponseWriter
	statusCode int
}

func (crw *customResponseWriter) WriteHeader(statusCode int) {
	crw.statusCode = statusCode
	crw.ResponseWriter.WriteHeader(statusCode)
}

func updateTestResults(endpoint string, statusCode int, duration time.Duration) {
	testResultsMux.Lock()
	defer testResultsMux.Unlock()

	if testResults.Results[endpoint] == nil {
		testResults.Results[endpoint] = &TestMetrics{
			MinDuration: duration.Seconds() * 1000,
			MaxDuration: duration.Seconds() * 1000,
		}
	}

	metrics := testResults.Results[endpoint]
	metrics.TotalRequests++

	if statusCode >= 200 && statusCode < 300 {
		metrics.SuccessRequests++
	} else {
		metrics.FailedRequests++
	}

	durationMs := duration.Seconds() * 1000

	// Update duration stats
	if durationMs < metrics.MinDuration {
		metrics.MinDuration = durationMs
	}
	if durationMs > metrics.MaxDuration {
		metrics.MaxDuration = durationMs
	}

	// Calculate running average
	metrics.AvgDuration = (metrics.AvgDuration*float64(metrics.TotalRequests-1) + durationMs) / float64(metrics.TotalRequests)
	metrics.LastUpdated = time.Now()
}

func homeHandler(w http.ResponseWriter, r *http.Request) {
	response := map[string]interface{}{
		"message": "K6 Load Testing API",
		"endpoints": []string{
			"/api/fast - Fast response (~10ms)",
			"/api/slow - Slow response (~500ms)",
			"/api/random - Random response time (50-500ms)",
			"/api/heavy - Heavy computation (POST)",
			"/api/error - Random errors (30% failure rate)",
			"/api/results - View test results",
			"/metrics - Prometheus metrics",
		},
	}
	json.NewEncoder(w).Encode(response)
}

func fastEndpoint(w http.ResponseWriter, r *http.Request) {
	time.Sleep(10 * time.Millisecond)
	json.NewEncoder(w).Encode(map[string]string{
		"status": "success",
		"type":   "fast",
	})
}

func slowEndpoint(w http.ResponseWriter, r *http.Request) {
	time.Sleep(500 * time.Millisecond)
	json.NewEncoder(w).Encode(map[string]string{
		"status": "success",
		"type":   "slow",
	})
}

func randomEndpoint(w http.ResponseWriter, r *http.Request) {
	delay := time.Duration(rand.Intn(450)+50) * time.Millisecond
	time.Sleep(delay)
	json.NewEncoder(w).Encode(map[string]string{
		"status": "success",
		"type":   "random",
		"delay":  delay.String(),
	})
}

func heavyEndpoint(w http.ResponseWriter, r *http.Request) {
	// Simulate heavy computation
	result := 0
	for i := 0; i < 1000000; i++ {
		result += i
	}
	time.Sleep(100 * time.Millisecond)

	json.NewEncoder(w).Encode(map[string]interface{}{
		"status": "success",
		"type":   "heavy",
		"result": result,
	})
}

func errorEndpoint(w http.ResponseWriter, r *http.Request) {
	// 30% chance of error
	if rand.Float32() < 0.3 {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{
			"status": "error",
			"error":  "Random error occurred",
		})
		return
	}

	time.Sleep(50 * time.Millisecond)
	json.NewEncoder(w).Encode(map[string]string{
		"status": "success",
		"type":   "error_endpoint",
	})
}

func resultsHandler(w http.ResponseWriter, r *http.Request) {
	testResultsMux.RLock()
	defer testResultsMux.RUnlock()

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(testResults)
}

func resetResultsHandler(w http.ResponseWriter, r *http.Request) {
	testResultsMux.Lock()
	testResults.Results = make(map[string]*TestMetrics)
	testResultsMux.Unlock()

	json.NewEncoder(w).Encode(map[string]string{
		"status":  "reset",
		"message": "Test results have been reset",
	})
}
