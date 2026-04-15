import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';
import { authenticateUser, createTestProduct, generateRandomProduct, defaultChecks, creationChecks, recordMetrics, randomSleep, BASE_URL } from '../../utils/helpers.js';

const errorRate = new Rate('errors');

export let options = {
    stages: [
        { duration: '2m', target: 30 },   // Ramp up to 30 users
        { duration: '5m', target: 75 },   // Ramp up to 75 users
        { duration: '8m', target: 150 },  // Ramp up to 150 users
        { duration: '5m', target: 150 }, // Stay at 150 users
        { duration: '3m', target: 0 },   // Ramp down
    ],
    thresholds: {
        http_req_duration: ['p(95)<400'],  // 95% of requests < 400ms
        http_req_failed: ['rate<0.03'],    // Error rate < 3%
        errors: ['rate<0.03'],             // Custom error rate < 3%
    },
};

// Test data setup
let authToken = null;
let createdProducts = [];

export function setup() {
    console.log('Setting up products load test...');
    
    // Authenticate as test user
    authToken = authenticateUser('testuser', 'password123');
    
    if (!authToken) {
        // Create test user if doesn't exist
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
        
        // Create some initial products for listing tests
        for (let i = 0; i < 20; i++) {
            const product = createTestProduct(authToken);
            if (product) {
                createdProducts.push(product);
            }
            sleep(0.1);
        }
        
        console.log(`Created ${createdProducts.length} initial products`);
    } else {
        console.log('Failed to authenticate');
    }
    
    return { authToken, createdProducts };
}

export default function(data) {
    const token = data.authToken;
    const products = data.createdProducts;
    
    if (!token) {
        console.log('No authentication token available');
        return;
    }
    
    // Mix of different operations
    const operation = Math.random();
    
    if (operation < 0.4) {
        // 40% - List products
        listProducts(token);
    } else if (operation < 0.7) {
        // 30% - Get product by ID
        if (products.length > 0) {
            getProductById(token, products[Math.floor(Math.random() * products.length)].id);
        }
    } else if (operation < 0.85) {
        // 15% - Search products
        searchProducts(token);
    } else {
        // 15% - Create product
        createProduct(token);
    }
    
    // Random sleep to simulate real user behavior
    randomSleep(0.3, 1.5);
}

function listProducts(token) {
    const params = {
        headers: {
            'Authorization': `Bearer ${token}`
        },
    };
    
    const response = http.get(`${BASE_URL}/api/products`, params);
    
    const checks = defaultChecks(response);
    checks['products array returned'] = (r) => Array.isArray(r.json());
    checks['array not empty'] = (r) => r.json().length > 0;
    
    const success = Object.values(checks).every(Boolean);
    recordMetrics(success, response);
    errorRate.add(!success);
}

function getProductById(token, productId) {
    const params = {
        headers: {
            'Authorization': `Bearer ${token}`
        },
    };
    
    const response = http.get(`${BASE_URL}/api/products/${productId}`, params);
    
    const checks = defaultChecks(response);
    checks['product id matches'] = (r) => r.json('id') === productId;
    checks['product name present'] = (r) => r.json('name') !== undefined;
    
    const success = Object.values(checks).every(Boolean);
    recordMetrics(success, response);
    errorRate.add(!success);
}

function searchProducts(token) {
    const searchTerms = ['Test', 'Product', 'System', 'Stock', 'Item'];
    const searchTerm = searchTerms[Math.floor(Math.random() * searchTerms.length)];
    
    const params = {
        headers: {
            'Authorization': `Bearer ${token}`
        },
    };
    
    const response = http.get(`${BASE_URL}/api/products/search?name=${searchTerm}`, params);
    
    const checks = defaultChecks(response);
    checks['search results array'] = (r) => Array.isArray(r.json());
    
    const success = Object.values(checks).every(Boolean);
    recordMetrics(success, response);
    errorRate.add(!success);
}

function createProduct(token) {
    const product = generateRandomProduct();
    const payload = JSON.stringify(product);
    
    const params = {
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
    };
    
    const response = http.post(`${BASE_URL}/api/products`, payload, params);
    
    const checks = creationChecks(response);
    checks['product name matches'] = (r) => r.json('name') === product.name;
    checks['price matches'] = (r) => r.json('price') === product.price;
    
    const success = Object.values(checks).every(Boolean);
    recordMetrics(success, response);
    errorRate.add(!success);
    
    // Add to created products list for subsequent operations
    if (success && response.status === 201) {
        createdProducts.push({ ...product, id: response.json('id') });
    }
}

export function teardown(data) {
    console.log('Products load test completed');
    console.log(`Final products count: ${data.createdProducts.length}`);
    console.log(`Authentication token: ${data.authToken ? 'Valid' : 'Invalid'}`);
}
