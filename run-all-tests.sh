#!/bin/bash

# Stock System Performance Tests - All Tests Runner
# This script runs all performance test suites sequentially

echo "ð Starting Stock System Performance Tests"
echo "=========================================="

# Create results directory if it doesn't exist
mkdir -p results
mkdir -p reports

# Set timestamp for this run
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
REPORT_DIR="reports/run_${TIMESTAMP}"
mkdir -p "$REPORT_DIR"

echo "ð Results will be saved to: $REPORT_DIR"

# Function to run a test and save results
run_test() {
    local test_name=$1
    local script_path=$2
    local result_file="results/${test_name}_${TIMESTAMP}.json"
    
    echo ""
    echo "ð§ª Running $test_name..."
    echo "------------------------"
    
    # Run the test and capture output
    if k6 run --out json="$result_file" "$script_path" 2>&1 | tee "$REPORT_DIR/${test_name}_${TIMESTAMP}.log"; then
        echo "â ${test_name} completed successfully"
        echo "ð Results saved to: $result_file"
    else
        echo "â ï¸ ${test_name} failed"
        echo "ð Check logs: $REPORT_DIR/${test_name}_${TIMESTAMP}.log"
    fi
}

# Check if backend is running
echo "ð Checking if backend is running..."
if curl -s http://localhost:8080/api/test/health > /dev/null; then
    echo "â Backend is running â"
else
    echo "â Backend is not running! Please start the backend first:"
    echo "   cd stock-purchase-backend && mvn spring-boot:run"
    exit 1
fi

# Run all test suites
echo ""
echo "ð§ªâ£ Running Authentication Tests..."
run_test "auth-load" "scripts/auth/login-load.js"

echo ""
echo "ð§ªâ£ Running Products Tests..."
run_test "products-load" "scripts/products/products-load.js"

echo ""
echo "ð§ªâ£ Running Suppliers Tests..."
run_test "suppliers-load" "scripts/suppliers/suppliers-load.js"

echo ""
echo "ð§ªâ£ Running Purchase Orders Tests..."
run_test "orders-load" "scripts/purchase-orders/orders-load.js"

# Generate summary report
echo ""
echo "ð Generating summary report..."
cat > "$REPORT_DIR/summary.txt" << EOF
Stock System Performance Tests Summary
======================================
Run Date: $(date)
Timestamp: $TIMESTAMP

Tests Executed:
- Authentication Load Test
- Products Load Test  
- Suppliers Load Test
- Purchase Orders Load Test

Results Location: $PWD/results/
Logs Location: $PWD/$REPORT_DIR/

To view individual results:
  k6 report results/<test_file>.json

To generate HTML report:
  k6 report --out html=$REPORT_DIR/report.html results/*.json

EOF

echo ""
echo "â ï¸ Test Run Complete!"
echo "===================="
echo "ð Summary: $REPORT_DIR/summary.txt"
echo "ð Results: results/"
echo "ð Logs: $REPORT_DIR/"
echo ""
echo "ð To generate HTML report:"
echo "   k6 report --out html=$REPORT_DIR/report.html results/*.json"
echo ""
echo "ð To view results:"
echo "   ls -la results/"
echo "   k6 report results/auth-load_${TIMESTAMP}.json"
