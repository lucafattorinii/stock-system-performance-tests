// Helper functions for performance testing

export const BASE_URL = 'http://localhost:8080';
export const API_BASE = `${BASE_URL}/api`;

// Test data generators
export function generateRandomUser() {
    const timestamp = Date.now();
    const randomNum = Math.floor(Math.random() * 10000);
    return {
        username: `testuser_${timestamp}_${randomNum}`,
        email: `test_${timestamp}_${randomNum}@example.com`,
        password: 'password123',
        firstName: 'Test',
        lastName: 'User'
    };
}

export function generateRandomProduct() {
    const timestamp = Date.now();
    const randomNum = Math.floor(Math.random() * 10000);
    return {
        name: `Test Product ${timestamp}_${randomNum}`,
        description: `Test product description ${timestamp}`,
        price: parseFloat((Math.random() * 1000 + 10).toFixed(2)),
        stockQuantity: Math.floor(Math.random() * 1000 + 10),
        minStockLevel: Math.floor(Math.random() * 50 + 5),
        sku: `TEST-${timestamp}-${randomNum}`
    };
}

export function generateRandomSupplier() {
    const timestamp = Date.now();
    const randomNum = Math.floor(Math.random() * 10000);
    return {
        name: `Test Supplier ${timestamp}_${randomNum}`,
        email: `supplier_${timestamp}_${randomNum}@example.com`,
        phone: `123-456-${randomNum.toString().padStart(4, '0')}`,
        address: `Test Address ${randomNum}, Test City`
    };
}

export function generateRandomPurchaseOrder(supplierId, productId) {
    const quantity = Math.floor(Math.random() * 50 + 1);
    const unitPrice = parseFloat((Math.random() * 500 + 10).toFixed(2));
    
    return {
        supplierId: supplierId,
        items: [{
            productId: productId,
            quantity: quantity,
            unitPrice: unitPrice
        }],
        notes: `Test purchase order ${Date.now()}`
    };
}

// Authentication helpers
export function authenticateUser(username, password) {
    const payload = JSON.stringify({
        username: username,
        password: password
    });
    
    const params = {
        headers: {
            'Content-Type': 'application/json',
        },
    };
    
    const response = http.post(`${API_BASE}/auth/signin`, payload, params);
    
    if (response.status === 200) {
        return response.json('token');
    }
    
    return null;
}

export function createTestUser() {
    const user = generateRandomUser();
    const payload = JSON.stringify(user);
    
    const params = {
        headers: {
            'Content-Type': 'application/json',
        },
    };
    
    const response = http.post(`${API_BASE}/auth/signup`, payload, params);
    
    if (response.status === 201) {
        return user;
    }
    
    return null;
}

// Resource creation helpers
export function createTestProduct(authToken) {
    const product = generateRandomProduct();
    const payload = JSON.stringify(product);
    
    const params = {
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authToken}`
        },
    };
    
    const response = http.post(`${API_BASE}/products`, payload, params);
    
    if (response.status === 201) {
        return { ...product, id: response.json('id') };
    }
    
    return null;
}

export function createTestSupplier(authToken) {
    const supplier = generateRandomSupplier();
    const payload = JSON.stringify(supplier);
    
    const params = {
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authToken}`
        },
    };
    
    const response = http.post(`${API_BASE}/suppliers`, payload, params);
    
    if (response.status === 201) {
        return { ...supplier, id: response.json('id') };
    }
    
    return null;
}

export function createTestPurchaseOrder(authToken, supplierId, productId) {
    const order = generateRandomPurchaseOrder(supplierId, productId);
    const payload = JSON.stringify(order);
    
    const params = {
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authToken}`
        },
    };
    
    const response = http.post(`${API_BASE}/purchase-orders`, payload, params);
    
    if (response.status === 201) {
        return { ...order, id: response.json('id') };
    }
    
    return null;
}

// Check helpers
export function checkResponse(response, checks) {
    const results = {};
    
    for (const [name, checkFn] of Object.entries(checks)) {
        results[name] = checkFn(response);
    }
    
    return results;
}

export function defaultChecks(response) {
    return checkResponse(response, {
        'status is 200': (r) => r.status === 200,
        'response time < 500ms': (r) => r.timings.duration < 500,
        'response body is not empty': (r) => r.body && r.body.length > 0
    });
}

export function creationChecks(response) {
    return checkResponse(response, {
        'status is 201': (r) => r.status === 201,
        'response time < 1000ms': (r) => r.timings.duration < 1000,
        'id returned': (r) => r.json('id') !== undefined
    });
}

// Metrics helpers
export const errorRate = new Rate('errors');
export const successRate = new Rate('success');

export function recordMetrics(success, response) {
    successRate.add(success);
    errorRate.add(!success);
    
    if (response) {
        // Add custom metrics if needed
        console.log(`Response time: ${response.timings.duration}ms`);
        console.log(`Status: ${response.status}`);
    }
}

// Sleep helper
export function randomSleep(min = 0.5, max = 2.0) {
    const sleepTime = Math.random() * (max - min) + min;
    sleep(sleepTime);
}
