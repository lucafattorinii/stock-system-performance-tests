import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';
import { authenticateUser, createTestSupplier, generateRandomSupplier, defaultChecks, creationChecks, recordMetrics, randomSleep, BASE_URL } from '../../utils/helpers.js';

const errorRate = new Rate('errors');

export let options = {
    stages: [
        { duration: '1m', target: 20 },   // Ramp up to 20 users
        { duration: '3m', target: 50 },   // Ramp up to 50 users
        { duration: '5m', target: 80 },   // Ramp up to 80 users
        { duration: '3m', target: 80 },   // Stay at 80 users
        { duration: '2m', target: 0 },    // Ramp down
    ],
    thresholds: {
        http_req_duration: ['p(95)<350'],  // 95% of requests < 350ms
        http_req_failed: ['rate<0.04'],    // Error rate < 4%
        errors: ['rate<0.04'],             // Custom error rate < 4%
    },
};

// Test data setup
let authToken = null;
let createdSuppliers = [];

export function setup() {
    console.log('Setting up suppliers load test...');
    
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
        
        // Create some initial suppliers for listing tests
        for (let i = 0; i < 15; i++) {
            const supplier = createTestSupplier(authToken);
            if (supplier) {
                createdSuppliers.push(supplier);
            }
            sleep(0.1);
        }
        
        console.log(`Created ${createdSuppliers.length} initial suppliers`);
    } else {
        console.log('Failed to authenticate');
    }
    
    return { authToken, createdSuppliers };
}

export default function(data) {
    const token = data.authToken;
    const suppliers = data.createdSuppliers;
    
    if (!token) {
        console.log('No authentication token available');
        return;
    }
    
    // Mix of different operations
    const operation = Math.random();
    
    if (operation < 0.45) {
        // 45% - List suppliers
        listSuppliers(token);
    } else if (operation < 0.65) {
        // 20% - Get supplier by ID
        if (suppliers.length > 0) {
            getSupplierById(token, suppliers[Math.floor(Math.random() * suppliers.length)].id);
        }
    } else if (operation < 0.80) {
        // 15% - Search suppliers
        searchSuppliers(token);
    } else if (operation < 0.95) {
        // 15% - Create supplier
        createSupplier(token);
    } else {
        // 5% - Update supplier
        if (suppliers.length > 0) {
            updateSupplier(token, suppliers[Math.floor(Math.random() * suppliers.length)].id);
        }
    }
    
    // Random sleep to simulate real user behavior
    randomSleep(0.3, 1.2);
}

function listSuppliers(token) {
    const params = {
        headers: {
            'Authorization': `Bearer ${token}`
        },
    };
    
    const response = http.get(`${BASE_URL}/api/suppliers`, params);
    
    const checks = defaultChecks(response);
    checks['suppliers array returned'] = (r) => Array.isArray(r.json());
    checks['array not empty'] = (r) => r.json().length > 0;
    
    const success = Object.values(checks).every(Boolean);
    recordMetrics(success, response);
    errorRate.add(!success);
}

function getSupplierById(token, supplierId) {
    const params = {
        headers: {
            'Authorization': `Bearer ${token}`
        },
    };
    
    const response = http.get(`${BASE_URL}/api/suppliers/${supplierId}`, params);
    
    const checks = defaultChecks(response);
    checks['supplier id matches'] = (r) => r.json('id') === supplierId;
    checks['supplier name present'] = (r) => r.json('name') !== undefined;
    checks['supplier email present'] = (r) => r.json('email') !== undefined;
    
    const success = Object.values(checks).every(Boolean);
    recordMetrics(success, response);
    errorRate.add(!success);
}

function searchSuppliers(token) {
    const searchTerms = ['Test', 'Supplier', 'Company', 'Business', 'Corp'];
    const searchTerm = searchTerms[Math.floor(Math.random() * searchTerms.length)];
    
    const params = {
        headers: {
            'Authorization': `Bearer ${token}`
        },
    };
    
    const response = http.get(`${BASE_URL}/api/suppliers/search?name=${searchTerm}`, params);
    
    const checks = defaultChecks(response);
    checks['search results array'] = (r) => Array.isArray(r.json());
    
    const success = Object.values(checks).every(Boolean);
    recordMetrics(success, response);
    errorRate.add(!success);
}

function createSupplier(token) {
    const supplier = generateRandomSupplier();
    const payload = JSON.stringify(supplier);
    
    const params = {
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
    };
    
    const response = http.post(`${BASE_URL}/api/suppliers`, payload, params);
    
    const checks = creationChecks(response);
    checks['supplier name matches'] = (r) => r.json('name') === supplier.name;
    checks['supplier email matches'] = (r) => r.json('email') === supplier.email;
    checks['supplier phone matches'] = (r) => r.json('phone') === supplier.phone;
    
    const success = Object.values(checks).every(Boolean);
    recordMetrics(success, response);
    errorRate.add(!success);
    
    // Add to created suppliers list for subsequent operations
    if (success && response.status === 201) {
        createdSuppliers.push({ ...supplier, id: response.json('id') });
    }
}

function updateSupplier(token, supplierId) {
    const updatedSupplier = generateRandomSupplier();
    updatedSupplier.name = `Updated ${updatedSupplier.name}`;
    
    const payload = JSON.stringify(updatedSupplier);
    
    const params = {
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
    };
    
    const response = http.put(`${BASE_URL}/api/suppliers/${supplierId}`, payload, params);
    
    const checks = defaultChecks(response);
    checks['supplier name updated'] = (r) => r.json('name').includes('Updated');
    checks['supplier id matches'] = (r) => r.json('id') === supplierId;
    
    const success = Object.values(checks).every(Boolean);
    recordMetrics(success, response);
    errorRate.add(!success);
}

export function teardown(data) {
    console.log('Suppliers load test completed');
    console.log(`Final suppliers count: ${data.createdSuppliers.length}`);
    console.log(`Authentication token: ${data.authToken ? 'Valid' : 'Invalid'}`);
}
