# 🌱 Urban Farming Platform — Backend API

Interactive Urban Farming Platform connecting individuals, urban
farmers, and gardening enthusiasts in metropolitan areas.

---

## Tech Stack

| Layer      | Technology               |
| ---------- | ------------------------ |
| Framework  | Express.js 4.x           |
| ORM        | Prisma 5.x               |
| Database   | PostgreSQL 15            |
| Auth       | JWT + bcryptjs           |
| Validation | express-validator        |
| Docs       | Swagger UI / OpenAPI 3   |
| Security   | Helmet, CORS, Rate-Limit |
| Logging    | Morgan                   |

---

## Prerequisites

- Node.js >= 18.x
- PostgreSQL >= 14
- npm >= 9.x

---

## Installation

### 1. Clone and install dependencies

```bash
git clone https://github.com/your-org/urban-farming-platform.git
cd urban-farming-platform
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env` with your values:

```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/urban_farming_db"
JWT_SECRET=your_super_secret_key_at_least_32_chars
JWT_EXPIRES_IN=7d
PORT=3000
NODE_ENV=development
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
AUTH_RATE_LIMIT_MAX=10
```

### 3. Create database

```bash
psql -U postgres -c "CREATE DATABASE urban_farming_db;"
```

### 4. Run migrations

```bash
npx prisma migrate dev --name init
```

### 5. Generate Prisma client

```bash
npx prisma generate
```

### 6. Seed the database

```bash
npm run seed
```

### 7. Start the server

```bash
# Development (with hot reload)
npm run dev

# Production
npm start
```

---

## Available Endpoints

| Prefix                            | Description         |
| --------------------------------- | ------------------- |
| `POST /api/v1/auth`               | Authentication      |
| `GET/PATCH /api/v1/vendors`       | Vendor management   |
| `GET/POST /api/v1/produce`        | Produce marketplace |
| `GET/POST /api/v1/rentals`        | Rental space system |
| `GET/POST /api/v1/orders`         | Order management    |
| `GET/POST /api/v1/community`      | Community forum     |
| `GET/POST /api/v1/certifications` | Cert management     |
| `GET/POST /api/v1/tracking`       | Plant tracking      |
| `GET /health`                     | Health check        |
| `GET /api-docs`                   | Swagger UI          |

---

## Default Seeded Credentials

| Role     | Email                    | Password        |
| -------- | ------------------------ | --------------- |
| Admin    | admin@urbanfarming.com   | Admin@123456    |
| Vendor   | vendor1@urbanfarming.com | Vendor@123456   |
| Customer | customer1@example.com    | Customer@123456 |

---

## Useful Commands

```bash
npm run dev              # Start dev server with nodemon
npm run seed             # Seed database with sample data
npm run prisma:studio    # Open Prisma Studio GUI
npm run prisma:migrate   # Run new migrations
npm run benchmark        # View benchmark report
```

---

## Project Structure

```
urban-farming-platform/
├── prisma/
│   ├── schema.prisma        # Database schema
│   └── seed.js              # Seeder script
├── src/
│   ├── config/
│   │   ├── database.js      # Prisma client
│   │   └── swagger.js       # Swagger config
│   ├── controllers/         # Route handlers
│   ├── middleware/          # Auth, rate-limit, errors
│   ├── routes/              # Express routers
│   ├── utils/               # Helpers (pagination, response, benchmark)
│   └── app.js               # Express app setup
├── server.js                # Entry point
├── postman_collection.json  # Postman collection
├── PERFORMANCE_STRATEGY.md  # API design notes
├── BENCHMARK_REPORT.md      # Performance measurements
└── README.md
```

---

## API Documentation

Swagger UI is available at:

```
http://localhost:3000/api-docs
```

Import `postman_collection.json` into Postman for a ready-to-use
collection with pre-configured variables, test scripts, and
sample request/response bodies for all 50+ endpoints.

---

## Rate Limiting

| Route Group         | Limit            |
| ------------------- | ---------------- |
| Login / Register    | 10 req / 15 min  |
| Public reads        | 100 req / 15 min |
| Cert submission     | 20 req / hour    |
| Order / Marketplace | 50 req / 5 min   |

429 responses include `RateLimit-Reset` header indicating
when the limit resets.
