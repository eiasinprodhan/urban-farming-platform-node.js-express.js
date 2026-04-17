# API Response Control & Performance Strategy

## Urban Farming Platform — Backend Engineering Notes

---

## 1. Standardized API Response Structure

Every API endpoint returns a consistent JSON envelope to make
client-side parsing predictable and error handling uniform.

### Success Response Shape

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Human-readable message",
  "data": {},
  "meta": {
    "pagination": {
      "total": 100,
      "page": 1,
      "limit": 10,
      "totalPages": 10,
      "hasNextPage": true,
      "hasPreviousPage": false,
      "nextPage": 2,
      "previousPage": null
    }
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### Error Response Shape

```json
{
  "success": false,
  "statusCode": 422,
  "message": "Validation failed",
  "errors": [
    {
      "type": "field",
      "msg": "Password must contain uppercase, lowercase, and number",
      "path": "password",
      "location": "body"
    }
  ],
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### Design Decisions

- `success` boolean allows clients to branch logic without checking
  HTTP status codes redundantly
- `timestamp` on every response aids in debugging and log correlation
- `meta` only appears on paginated responses to keep single-resource
  responses lean
- `errors` field is `null` on success, never omitted, to prevent
  client-side null-check errors

---

## 2. Pagination Strategy

All list endpoints support cursor-friendly offset pagination via
query parameters:

| Parameter   | Default | Max | Description         |
| ----------- | ------- | --- | ------------------- |
| `page`      | 1       | —   | Current page number |
| `limit`     | 10      | 100 | Records per page    |
| `sortBy`    | varies  | —   | Field to sort by    |
| `sortOrder` | `desc`  | —   | `asc` or `desc`     |

The `Pagination` utility class centralizes all pagination logic,
ensuring consistent behavior across every listing endpoint. The
`skip` value is computed as `(page - 1) * limit` and passed
directly into Prisma's `skip` and `take` parameters.

### Why Offset Pagination?

- Simple for clients to implement (page numbers)
- Works well with Prisma's built-in `skip/take`
- Sufficient for the expected data volumes of this platform
- Cursor-based pagination would be considered if real-time
  feed ordering becomes a requirement

---

## 3. Rate Limiting Strategy

Rate limiting is applied at multiple tiers to protect against
abuse while allowing legitimate usage patterns.

| Limiter                  | Window     | Max Requests | Applied To                       |
| ------------------------ | ---------- | ------------ | -------------------------------- |
| `authRateLimiter`        | 15 minutes | 10           | POST /auth/register, /auth/login |
| `generalRateLimiter`     | 15 minutes | 100          | All public read endpoints        |
| `strictRateLimiter`      | 1 hour     | 20           | POST /certifications, /community |
| `marketplaceRateLimiter` | 5 minutes  | 50           | POST /orders, /produce           |

### Implementation Details

- Uses `express-rate-limit` with in-memory store (suitable for
  single-instance deployments)
- All limiters return standardized 429 responses via the
  `ApiResponse.tooManyRequests()` helper
- `X-RateLimit-Remaining` and `RateLimit-Reset` headers are
  exposed to clients via `standardHeaders: true`
- `skipSuccessfulRequests: false` on auth limiter ensures even
  successful logins count toward the limit (prevents enumeration)

### Production Upgrade Path

For multi-instance deployments, replace the default memory store
with `rate-limit-redis` to share state across all instances:

```js
const RedisStore = require("rate-limit-redis");
rateLimit({ store: new RedisStore({ client: redisClient }) });
```

---

## 4. Security Strategy

### Authentication

- JWT tokens signed with `HS256` and configurable expiry (default 7d)
- Tokens carry `id`, `email`, and `role` in the payload
- Every protected route re-validates the user against the database
  to catch account suspension/deletion mid-session
- Passwords hashed with `bcryptjs` at cost factor 12

### HTTP Security Headers (Helmet)

- `Content-Security-Policy` restricts script/style sources
- `X-Content-Type-Options: nosniff` prevents MIME sniffing
- `X-Frame-Options: DENY` prevents clickjacking
- `Strict-Transport-Security` enforces HTTPS in production

### Input Validation

- All mutation endpoints use `express-validator` before
  controller logic executes
- Validation errors are caught early and returned as 422 before
  any database interaction occurs

---

## 5. Database Performance Strategy

### Prisma Query Optimization

- `select` projections used on all queries to avoid over-fetching
  unused columns (e.g., password never returned after auth)
- `include` with nested `select` keeps JOIN depth shallow
- `Promise.all()` used for concurrent independent queries
  (e.g., fetching count alongside data on every list endpoint)
- Prisma transactions (`prisma.$transaction`) used for operations
  requiring atomicity (order creation, certification review,
  booking status update)

### Index Recommendations

The following fields should be indexed in production migrations
beyond Prisma's auto-generated primary key indexes:

```sql
CREATE INDEX idx_produce_vendor     ON produce(vendor_id);
CREATE INDEX idx_produce_category   ON produce(category);
CREATE INDEX idx_produce_active     ON produce(is_active);
CREATE INDEX idx_orders_user        ON orders(user_id);
CREATE INDEX idx_orders_status      ON orders(status);
CREATE INDEX idx_rental_location    ON rental_spaces(location);
CREATE INDEX idx_rental_availability ON rental_spaces(availability);
CREATE INDEX idx_posts_approved     ON community_posts(is_approved);
CREATE INDEX idx_tracking_user      ON plant_trackings(user_id);
CREATE INDEX idx_certs_vendor       ON sustainability_certs(vendor_id);
CREATE INDEX idx_certs_status       ON sustainability_certs(status);
```

---

## 6. Response Time Optimization

### Compression

`compression` middleware (gzip) is applied globally, reducing
response payload size by 60-80% for JSON responses over 1KB.

### Response Timer

Every response includes an `X-Response-Time` header showing
exact processing time in milliseconds, enabling:

- Client-side performance monitoring
- Load balancer logging
- SLA verification

### Connection Pooling

Prisma manages a built-in connection pool. The pool size is
controlled via the `connection_limit` parameter in `DATABASE_URL`:

```
postgresql://user:pass@host/db?connection_limit=10
```

---

## 7. Error Handling Architecture

Errors flow through a centralized `errorHandler` middleware
registered as the last Express middleware. This ensures:

- Prisma error codes (`P2002`, `P2025`, etc.) are translated to
  meaningful HTTP responses
- JWT errors map to 401 responses automatically
- Unhandled errors return 500 with stack traces only in
  `development` mode
- All errors use the same JSON envelope as success responses

Controllers use `next(error)` to delegate all error handling,
keeping controller code clean and ensuring no error escapes
the middleware chain.

---

## 8. Graceful Shutdown

The server handles `SIGTERM` and `SIGINT` signals by:

1. Stopping acceptance of new HTTP connections
2. Waiting for in-flight requests to complete
3. Disconnecting the Prisma database pool
4. Exiting cleanly

A 10-second force-shutdown timer prevents hanging processes
during deployment or container orchestration restarts.
