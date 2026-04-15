import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';
import { authenticateUser, createTestSupplier, createTestProduct, createTestPurchaseOrder, generateRandomSupplier, generateRandomProduct, defaultChecks, creationChecks, recordMetrics, randomSleep, BASE_URL } from '../../utils/helpers.js';

const errorRate = new Rate('errors');

export let options = {
    stages: [
        { duration: '2m', target: 15 },   // Ramp up to 15 users
        { duration: '4m', target: 35 },   // Ramp up to 35 users
        { duration: '6m', target: 50 },   // Ramp up to 50 users
        { duration: '4m', target: 50 },   // Stay at 50 users
        { duration: '2m', target: 0 },    // Ramp down
    ],
    thresholds: {
        http_req_duration: ['p(95)<500'],  // 95% of requests < 500ms
        http_req_failed: ['rate<0.05'],    // Error rate < 5%
        errors: ['rate<0.05'],             // Custom error rate < 5%
    },
};

// Test data setup
let authToken = null;
let testSuppliers = [];
let testProducts = [];
let createdOrders = [];

export function setup() {
    console.log('Setting up purchase orders load test...');
    
    // Authenticate
    authToken = authenticateUser('testuser', 'password123');
    
    if (!authToken) {
        // Create test user
        const payload = JSON.stringify({
            username: 'testuser',
            email: 'test@example.com',
            password: 'password123',
            firstName: 'Test',
            lastName: 'User'
        });
        
        const params = {
            headers: {
                'Content-Type': 'application/json',
            },
        };
        
        const response = http.post(`${BASE_URL}/api/auth/signup`, payload, params);
        
        if (response.status === 201) {
            authToken = authenticateUser('testuser', 'password123');
        }
    }
    
    if (authToken) {
        console.log('Authentication successful');
        
        // Create test suppliers
        for (let i = 0; i < 10; i++) {
            const supplier = createTestSupplier(authToken);
            if (supplier) {
                testSuppliers.push(supplier);
            }
            sleep(0.1);
        }
        
        // Create test products
        for (let i = 0; i < 15; i++) {
            const product = createTestProduct(authToken);
            if (product) {
                testProducts.push(product);
            }
            sleep(0.1);
        }
        
        // Create some initial orders
        for (let i = 0; i < 5; i++) {
            if (testSuppliers.length > 0 && testProducts.length > 0) {
                const supplier = testSuppliers[Math.floor(Math.random() * testSuppliers.length)];
                const product = testProducts[Math.floor(Math.random() * testProducts.length)];
                
                const order = createTestPurchaseOrder(authToken, supplier.id, product.id);
                if (order) {
                    createdOrders.push(order);
                }
            }
            sleep(0.2);
        }
        
        console.log(`Setup complete: ${testSuppliers.length} suppliers, ${testProducts.length} products, ${createdOrders.length} orders`);
    } else {
        console.log('Failed to authenticate');
    }
    
    return { authToken, testSuppliers, testProducts, createdOrders };
}

export default function(data) {
    const token = data.authToken;
    const suppliers = data.testSuppliers;
    const products = data.testProducts;
    const orders = data.createdOrders;
    
    if (!token || suppliers.length === 0 || products.length === 0) {
        console.log('Insufficient test data available');
        return;
    }
    
    // Mix of different operations
    const operation = Math.random();
    
    if (operation < 0.35) {
        // 35% - List orders
        listOrders(token);
    } else if (operation < 0.55) {
        // 20% - Get order by ID
        if (orders.length > 0) {
            getOrderById(token, orders[Math.floor(Math.random() * orders.length)].id);
        }
    } else if (operation < 0.70) {
        // 15% - Get orders by supplier
        const supplier = suppliers[Math.floor(Math.random() * suppliers.length)];
        getOrdersBySupplier(token, supplier.id);
    } else if (operation < 0.80) {
        // 10% - Get orders by status
        getOrdersByStatus(token);
    } else if (operation < 0.95) {
        // 15% - Create order
        createOrder(token, suppliers, products);
    } else {
        // 5% - Update order status
        if (orders.length > 0) {
            updateOrderStatus(token, orders[Math.floor(Math.random() * orders.length)].id);
        }
    }
    
    // Random sleep to simulate real user behavior
    randomSleep(0.5, 2.0);
}

function listOrders(token) {
    const params = {
        headers: {
            'Authorization': `Bearer ${token}`
        },
    };
    
    const response = http.get(`${BASE_URL}/api/purchase-orders`, params);
    
    const checks = defaultChecks(response);
    checks['orders array returned'] = (r) => Array.isArray(r.json());
    
    const success = Object.values(checks).every(Boolean);
    recordMetrics(success, response);
    errorRate.add(!success);
}

function getOrderById(token, orderId) {
    const params = {
        headers: {
            'Authorization': `Bearer ${token}`
        },
    };
    
    const response = http.get(`${BASE_URL}/api/purchase-orders/${orderId}`, params);
    
    const checks = defaultChecks(response);
    checks['order id matches'] = (r) => r.json('id') === orderId;
    checks['order number present'] = (r) => r.json('orderNumber') !== undefined;
    
    const success = Object.values(checks).every(Boolean);
    recordMetrics(success, response);
    errorRate.add(!success);
}

function getOrdersBySupplier(token, supplierId) {
    const params = {
        headers: {
            'Authorization': `Bearer ${token}`
        },
    };
    
    const response = http.get(`${BASE_URL}/api/purchase-orders/supplier/${supplierId}`, params);
    
    const checks = defaultChecks(response);
    checks['supplier orders array'] = (r) => Array.isArray(r.json());
    
    const success = Object.values(checks).every(Boolean);
    recordMetrics(success, response);
    errorRate.add(!success);
}

function getOrdersByStatus(token) {
    const statuses = ['PENDING', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED'];
    const status = statuses[Math.floor(Math.random() * statuses.length)];
    
    const params = {
        headers: {
            'Authorization': `Bearer ${token}`
        },
    };
    
    const response = http.get(`${BASE_URL}/api/purchase-orders/status/${status}`, params);
    
    const checks = defaultChecks(response);
    checks['status orders array'] = (r) => Array.isArray(r.json());
    
    const success = Object.values(checks).every(Boolean);
    recordMetrics(success, response);
    errorRate.add(!success);
}

function createOrder(token, suppliers, products) {
    const supplier = suppliers[Math.floor(Math.random() * suppliers.length)];
    const product = products[Math.floor(Math.random() * products.length)];
    
    const order = {
        supplierId: supplier.id,
        items: [{
            productId: product.id,
            quantity: Math.floor(Math.random() * 20 + 1),
            unitPrice: parseFloat((Math.random() * 200 + 10).toFixed(2))
        }],
        notes: `Load test order ${Date.now()}`
    };
    
    const payload = JSON.stringify(order);
    
    const params = {
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
    };
    
    const response = http.post(`${BASE_URL}/api/purchase-orders`, payload, params);
    
    const checks = creationChecks(response);
    checks['supplier id matches'] = (r) => r.json('supplier.id') === supplier.id;
    checks['order number generated'] = (r) => r.json('orderNumber') !== undefined;
    
    const success = Object.values(checks).every(Boolean);
    recordMetrics(success, response);
    errorRate.add(!success);
    
    // Add to created orders list
    if (success && response.status === 201) {
        createdOrders.push({ ...order, id: response.json('id') });
    }
}

function updateOrderStatus(token, orderId) {
    const statuses = ['CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED'];
    const newStatus = statuses[Math.floor(Math.random() * statuses.length)];
    
    const params = {
        headers: {
            'Authorization': `Bearer ${token}`
        },
    };
    
    const response = http.put(`${BASE_URL}/api/purchase-orders/${orderId}/status?status=${newStatus}`, null, params);
    
    const checks = defaultChecks(response);
    checks['status updated'] = (r) => r.json('status') === newStatus;
    
    const success = Object.values(checks).every(Boolean);
    recordMetrics(success, response);
    errorRate.add(!success);
}

export function teardown(data) {
    console.log('Purchase orders load test completed');
    console.log(`Final counts: ${data.testSuppliers.length} suppliers, ${data.testProducts.length} products, ${data.createdOrders.length} orders`);
    console.log(`Authentication token: ${data.authToken ? 'Valid' : 'Invalid'}`);
}
