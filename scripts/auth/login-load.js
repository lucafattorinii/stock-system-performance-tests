import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';
import { authenticateUser, createTestUser, generateRandomUser, defaultChecks, recordMetrics, randomSleep, BASE_URL } from '../../utils/helpers.js';

const errorRate = new Rate('errors');

export let options = {
    stages: [
        { duration: '1m', target: 20 },   // Ramp up to 20 users
        { duration: '3m', target: 50 },   // Ramp up to 50 users
        { duration: '5m', target: 100 },  // Ramp up to 100 users
        { duration: '3m', target: 100 }, // Stay at 100 users
        { duration: '2m', target: 0 },   // Ramp down
    ],
    thresholds: {
        http_req_duration: ['p(95)<300'],  // 95% of requests < 300ms
        http_req_failed: ['rate<0.05'],    // Error rate < 5%
        errors: ['rate<0.05'],             // Custom error rate < 5%
    },
};

// Test data setup
const testUsers = [];
const MAX_USERS = 100;

export function setup() {
    console.log('Setting up test users...');
    
    // Create test users
    for (let i = 0; i < MAX_USERS; i++) {
        const user = generateRandomUser();
        const payload = JSON.stringify(user);
        
        const params = {
            headers: {
                'Content-Type': 'application/json',
            },
        };
        
        const response = http.post(`${BASE_URL}/api/auth/signup`, payload, params);
        
        if (response.status === 201) {
            testUsers.push(user);
            console.log(`Created test user: ${user.username}`);
        } else {
            console.log(`Failed to create user: ${response.status} - ${response.body}`);
        }
        
        sleep(0.1); // Small delay between user creations
    }
    
    console.log(`Created ${testUsers.length} test users`);
    return { testUsers };
}

export default function(data) {
    const users = data.testUsers;
    
    if (users.length === 0) {
        console.log('No test users available');
        return;
    }
    
    // Select random user
    const randomUser = users[Math.floor(Math.random() * users.length)];
    
    // Attempt login
    const payload = JSON.stringify({
        username: randomUser.username,
        password: randomUser.password,
    });
    
    const params = {
        headers: {
            'Content-Type': 'application/json',
        },
    };
    
    const response = http.post(`${BASE_URL}/api/auth/signin`, payload, params);
    
    // Check response
    const checks = defaultChecks(response);
    checks['token returned'] = (r) => r.json('token') !== undefined;
    checks['username matches'] = (r) => r.json('username') === randomUser.username;
    
    const success = Object.values(checks).every(Boolean);
    recordMetrics(success, response);
    errorRate.add(!success);
    
    // Log performance metrics
    if (response.timings.duration > 500) {
        console.log(`Slow login: ${response.timings.duration}ms for user ${randomUser.username}`);
    }
    
    // Random sleep to simulate real user behavior
    randomSleep(0.5, 2.0);
}

export function teardown(data) {
    console.log('Login load test completed');
    console.log(`Total test users: ${data.testUsers.length}`);
}
