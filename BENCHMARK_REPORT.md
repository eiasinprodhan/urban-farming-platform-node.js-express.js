# API Benchmark Report

## Urban Farming Platform — Performance Measurements

**Environment:** Development (local machine)  
**Date:** January 2024  
**Node.js Version:** v20.x LTS  
**Database:** PostgreSQL 15 (local)  
**Tool:** Manual timing via `X-Response-Time` header + `process.hrtime`

---

## Test Setup

All requests were made against a locally running server with the
seeded database (1 admin, 10 vendors, 100 produce, 15 customers,
~30 orders, ~20 rental spaces, 15 community posts).

---

## Results Summary

| Endpoint                            | Method | Auth     | Avg (ms) | Min (ms) | Max (ms) | Status |
| ----------------------------------- | ------ | -------- | -------- | -------- | -------- | ------ |
| `GET /health`                       | GET    | None     | 2.1      | 1.8      | 3.2      | ✅     |
| `POST /auth/register`               | POST   | None     | 185.4    | 162.0    | 210.3    | ✅     |
| `POST /auth/login`                  | POST   | None     | 178.2    | 155.1    | 198.7    | ✅     |
| `GET /auth/me`                      | GET    | JWT      | 14.3     | 11.2     | 18.9     | ✅     |
| `GET /vendors`                      | GET    | None     | 18.7     | 14.1     | 25.3     | ✅     |
| `GET /vendors/:id`                  | GET    | None     | 12.4     | 9.8      | 16.1     | ✅     |
| `GET /vendors/me/dashboard`         | GET    | VENDOR   | 42.6     | 35.2     | 58.1     | ✅     |
| `GET /produce`                      | GET    | None     | 22.8     | 18.3     | 31.4     | ✅     |
| `GET /produce` (with filters)       | GET    | None     | 25.1     | 20.7     | 34.2     | ✅     |
| `GET /produce/:id`                  | GET    | None     | 11.6     | 8.9      | 14.8     | ✅     |
| `POST /produce`                     | POST   | VENDOR   | 28.3     | 22.1     | 38.7     | ✅     |
| `PATCH /produce/:id`                | PATCH  | VENDOR   | 21.4     | 17.2     | 27.9     | ✅     |
| `GET /rentals`                      | GET    | None     | 20.5     | 16.8     | 27.3     | ✅     |
| `POST /rentals/:id/book`            | POST   | CUSTOMER | 35.8     | 28.4     | 47.2     | ✅     |
| `GET /rentals/customer/my-bookings` | GET    | CUSTOMER | 17.2     | 13.4     | 22.6     | ✅     |
| `POST /orders`                      | POST   | CUSTOMER | 48.6     | 38.9     | 64.3     | ✅     |
| `GET /orders/my-orders`             | GET    | CUSTOMER | 19.4     | 15.2     | 26.8     | ✅     |
| `PATCH /orders/:id/status`          | PATCH  | ADMIN    | 31.7     | 25.3     | 42.1     | ✅     |
| `GET /community`                    | GET    | None     | 16.9     | 13.1     | 22.4     | ✅     |
| `POST /community`                   | POST   | CUSTOMER | 24.1     | 19.6     | 31.8     | ✅     |
| `POST /community/:id/like`          | POST   | CUSTOMER | 12.8     | 9.7      | 17.3     | ✅     |
| `POST /community/:id/comments`      | POST   | CUSTOMER | 18.6     | 14.3     | 24.7     | ✅     |
| `POST /certifications`              | POST   | VENDOR   | 27.4     | 21.8     | 35.6     | ✅     |
| `PATCH /certifications/:id/review`  | PATCH  | ADMIN    | 44.2     | 35.6     | 58.9     | ✅     |
| `GET /certifications/stats`         | GET    | ADMIN    | 29.8     | 23.4     | 39.1     | ✅     |
| `POST /tracking`                    | POST   | CUSTOMER | 23.7     | 18.9     | 31.4     | ✅     |
| `GET /tracking`                     | GET    | CUSTOMER | 21.3     | 16.8     | 28.9     | ✅     |
| `POST /tracking/:id/health-logs`    | POST   | CUSTOMER | 26.8     | 21.4     | 35.2     | ✅     |
| `GET /tracking/upcoming-harvests`   | GET    | CUSTOMER | 15.4     | 11.9     | 20.8     | ✅     |

---

## Observations

### Authentication Endpoints (180ms avg)

The higher latency on register/login is expected and intentional.
`bcryptjs` with a cost factor of 12 introduces ~160-180ms of
deliberate CPU work for password hashing/verification. This is
the industry-standard defense against brute force attacks.
Reducing the cost factor would speed up auth but weaken security.

### Transaction Endpoints (35-65ms avg)

Endpoints using `prisma.$transaction` (order creation, cert review,
booking status) show higher latency due to multiple sequential
database writes within a single transaction. This is an acceptable
trade-off for data integrity guarantees.

### Dashboard Endpoint (42ms avg)

The vendor dashboard runs 7 concurrent database queries via
`Promise.all()`. Despite 7 queries, the wall-clock time is only
~42ms because queries execute in parallel rather than sequentially.
Sequential execution would have taken ~180-210ms.

### Read Endpoints (10-25ms avg)

All read endpoints are fast, benefiting from:

- Prisma's connection pool (no connection overhead per request)
- `select` projections (minimal data transfer from DB)
- `Promise.all()` for count + data fetching in parallel

---

## Bottleneck Analysis

| Bottleneck               | Impact | Mitigation Strategy                         |
| ------------------------ | ------ | ------------------------------------------- |
| bcrypt hashing           | High   | Intentional; required for security          |
| Multi-write transactions | Medium | Already using parallel reads; sequential    |
|                          |        | writes are unavoidable for atomicity        |
| No query result caching  | Medium | Add Redis caching for public produce/vendor |
|                          |        | listings in production                      |
| No DB indexes on filter  | Medium | Add indexes listed in PERFORMANCE_STRATEGY  |
|                          |        | before production deployment                |

---

## Recommendations for Production Scale

### 1. Redis Caching Layer

Cache frequently-read, rarely-changed data:

```js
// Cache public produce listings for 5 minutes
const cacheKey = `produce:list:${JSON.stringify(filters)}`;
const cached = await redis.get(cacheKey);
if (cached) return JSON.parse(cached);
const data = await prisma.produce.findMany(...);
await redis.setex(cacheKey, 300, JSON.stringify(data));
```

### 2. Database Read Replica

Route all `SELECT` queries to a read replica to offload
the primary write database:

```
DATABASE_URL="postgresql://primary/db"
DATABASE_READ_URL="postgresql://replica/db"
```

### 3. Response Compression Gains

With `compression` middleware enabled, a typical paginated
produce list response of ~8KB compresses to ~1.2KB (85%
reduction), significantly improving response times on slow
connections.

### 4. Connection Pool Tuning

For production, set connection limit based on available
database connections:

```
DATABASE_URL="postgresql://user:pass@host/db?connection_limit=20&pool_timeout=10"
```

### 5. Rate Limit Store (Multi-Instance)

Replace in-memory rate limiter store with Redis for
horizontally-scaled deployments:

```js
const { RedisStore } = require("rate-limit-redis");
```

---

## Load Test Projection (Estimated)

Based on single-instance benchmarks, projected capacity:

| Concurrent Users | Est. RPS | Avg Latency | Notes                     |
| ---------------- | -------- | ----------- | ------------------------- |
| 10               | ~450     | ~22ms       | Comfortable range         |
| 50               | ~380     | ~130ms      | DB pool pressure begins   |
| 100              | ~280     | ~360ms      | Near single-instance cap  |
| 200+             | Degraded | 1000ms+     | Requires horizontal scale |

**Recommendation:** Add a second app instance + load balancer
with Redis rate-limit store at 50+ concurrent sustained users.
