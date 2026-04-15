# Stock System Performance Tests

Suite de Performance Testing que he desarrollado para el Stock Purchase Backend como parte de mi portfolio de QA Engineering.

## ð TecnologÃ­as

- **k6** - Modern load testing tool
- **JavaScript ES6+** - Scripting
- **Docker** - Containerization (opcional)
- **Grafana/K6 Cloud** - Result visualization

## ð Cobertura de Tests

### ð Authentication Performance Tests
- â Login load test - 100 usuarios concurrentes
- â Signup stress test - 50 usuarios simultÃ¡neos
- â Token validation performance

### ð¦ Products Performance Tests  
- â Products list load test - 200 usuarios
- â Product creation load test - 50 usuarios
- â Product search performance test
- â Stock update concurrent test

### ð­ Suppliers Performance Tests
- â Suppliers list load test - 100 usuarios
- â Supplier creation load test - 30 usuarios
- â Supplier search performance test

### ð Purchase Orders Performance Tests
- â Purchase order creation load test - 25 usuarios
- â Order status update performance
- â Order listing by supplier performance

## ðï¸ Arquitectura

```
stock-system-performance-tests/
âââ scripts/
âââ   auth/
âââ   âââ login-load.js
âââ   âââ signup-stress.js
âââ   products/
âââ   âââ products-load.js
âââ   âââ products-create.js
âââ   suppliers/
âââ   âââ suppliers-load.js
âââ   purchase-orders/
âââ       âââ orders-load.js
âââ utils/
âââ   âââ helpers.js
âââ   âââ data-generator.js
âââ results/
âââ reports/
âââ docker-compose.yml
âââ package.json
```

## ð Ejecutar Tests

### Prerrequisitos
- k6 instalado (`brew install k6` o `https://k6.io/docs/getting-started/installation/`)
- Stock Purchase Backend corriendo en `http://localhost:8080`

### EjecuciÃ³n de todos los tests
```bash
# Ejecutar todos los tests de carga
k6 run --out json=results/auth-load.json scripts/auth/login-load.js

# Ejecutar con configuraciÃ³n especÃ­fica
k6 run --vus 100 --duration 30s scripts/products/products-load.js

# Ejecutar suite completa
./run-all-tests.sh
```

### EjecuciÃ³n de tests especÃ­ficos
```bash
# Solo tests de autenticaciÃ³n
k6 run scripts/auth/login-load.js

# Solo tests de productos
k6 run scripts/products/products-load.js

# Solo tests de proveedores
k6 run scripts/suppliers/suppliers-load.js

# Solo tests de Ã³rdenes de compra
k6 run scripts/purchase-orders/orders-load.js
```

## ð MÃ©tricas y KPIs

### Performance Targets
- **Response Time**: < 200ms (p95)
- **Throughput**: > 100 requests/sec
- **Error Rate**: < 1%
- **CPU Usage**: < 80%
- **Memory Usage**: < 512MB

### Load Test Scenarios
- **Light Load**: 10 VUs, 1 minute
- **Medium Load**: 50 VUs, 5 minutes  
- **Heavy Load**: 100 VUs, 10 minutes
- **Stress Test**: 200 VUs, 2 minutes
- **Spike Test**: 500 VUs, 30 seconds

## ð§ª Ejemplo de Test Script

### Login Load Test
```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

const errorRate = new Rate('errors');

export let options = {
  stages: [
    { duration: '2m', target: 100 }, // Ramp up to 100 users
    { duration: '5m', target: 100 }, // Stay at 100 users
    { duration: '2m', target: 0 },   // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<200'], // 95% of requests < 200ms
    errors: ['rate<0.01'], // Error rate < 1%
  },
};

export default function () {
  const payload = JSON.stringify({
    username: `user${Math.floor(Math.random() * 1000)}`,
    password: 'password123',
  });

  const params = {
    headers: {
      'Content-Type': 'application/json',
    },
  };

  let response = http.post('http://localhost:8080/api/auth/signin', payload, params);
  
  let success = check(response, {
    'status is 200': (r) => r.status === 200,
    'response time < 200ms': (r) => r.timings.duration < 200,
    'token returned': (r) => r.json('token') !== undefined,
  });

  errorRate.add(!success);
  sleep(1);
}
```

## ðµ Propósito del Proyecto

He desarrollado este proyecto para demostrar mis capacidades en **Performance Testing**:

- â **Load Testing**: Pruebas de carga con k6
- â **Stress Testing**: Pruebas de estrÃ©s
- â **Spike Testing**: Pruebas de picos
- â **Metrics Collection**: RecolecciÃ³n de mÃ©tricas
- â **Performance Analysis**: AnÃ¡lisis de rendimiento
- â **Best Practices**: Scripts reutilizables y modularizados

## ð Estado del Proyecto

- â **Authentication Tests**: Completos
- â **Products Tests**: Completos
- â **Suppliers Tests**: Completos
- â **Purchase Orders Tests**: Completos
- â **Utilities**: Completos
- â **Documentation**: Completa

## ð IntegraciÃ³n con Backend

Este proyecto testea el rendimiento del backend: [stock-purchase-backend](https://github.com/lucafattorinii/stock-purchase-backend)

### Endpoints evaluados:
- **Authentication**: `/api/auth/signin`, `/api/auth/signup`
- **Products**: `/api/products/*`
- **Suppliers**: `/api/suppliers/*`  
- **Purchase Orders**: `/api/purchase-orders/*`

## ð Licencia

Este proyecto es para fines demostrativos y educativos.

---

**Parte del portfolio QA que incluye:**
- â **Backend**: [stock-purchase-backend](https://github.com/lucafattorinii/stock-purchase-backend)
- â **API Testing**: [stock-system-api-tests](https://github.com/lucafattorinii/stock-system-api-tests)
- â **UI Testing**: [stock-system-ui-tests](https://github.com/lucafattorinii/stock-system-ui-tests)
- â **Performance Testing**: Este repositorio
- â **QA Documentation**: [stock-system-test-cases](https://github.com/lucafattorinii/stock-system-test-cases)
