# Licencia

**Multi-tenant licensing & subscription management platform**

A standalone SaaS platform for software licensing, subscription management, and usage-based billing. Built to license your own products and to offer as a white-label service for other companies.

---

## Architecture Overview

```
Platform Owner (SUPERADMIN)
  └── Tenants  (companies using Licencia to license their software)
       ├── Products  (software being licensed)
       │    ├── Features  (boolean / limit / metered capabilities)
       │    └── Plans  (subscription tiers with entitlements & pricing)
       ├── Customers  (end users subscribing to tenant products)
       │    ├── Subscriptions  (active plans)
       │    ├── License Keys  (ONLINE / OFFLINE / PERPETUAL)
       │    └── Usage Records  (metered consumption)
       └── Invoices & Payments  (Stripe / Razorpay / Manual)
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| API | NestJS 11 + TypeScript |
| ORM | Prisma 5 + PostgreSQL 16 |
| Cache | Redis 7 |
| Queue | RabbitMQ 3.13 |
| Connection pool | PgBouncer (transaction mode) |
| Auth | JWT + API Keys (SHA-256 lookup + bcrypt) |
| License signing | Ed25519 |
| Encryption | AES-256-GCM |
| Payments | Stripe Connect + Razorpay |
| Docs | Swagger (OpenAPI 3) |

---

## Quick Start

### Prerequisites
- Docker & Docker Compose
- Node.js 18+ (for local development)

### Run with Docker

```bash
# Clone and enter the project
cd licencia

# Copy environment file and adjust secrets
cp backend/.env.example backend/.env

# Start all services (PostgreSQL, Redis, RabbitMQ, API)
docker compose up -d

# Run database migrations
docker compose exec api npx prisma migrate deploy

# API is available at:
# http://localhost:3001/api/v1
# Swagger: http://localhost:3001/api/docs
# RabbitMQ UI: http://localhost:15673  (licencia/devpassword)
```

### Local Development

```bash
cd backend
npm install

# Start infrastructure only
docker compose up -d postgres redis rabbitmq

# Copy and configure env
cp .env.example .env

# Generate Prisma client + run migrations
npm run prisma:generate
npx prisma migrate dev

# Start in watch mode
npm run start:dev
```

---

## Environment Variables

See [backend/.env.example](backend/.env.example) for the full list with descriptions.

**Required in production:**

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PgBouncer connection string |
| `DIRECT_DATABASE_URL` | Direct Postgres URL (for migrations) |
| `REDIS_URL` | Redis connection with password |
| `RABBITMQ_URL` | AMQP URL with vhost |
| `JWT_SECRET` | ≥32-char random secret |
| `JWT_REFRESH_SECRET` | ≥32-char random secret (different from above) |
| `ENCRYPTION_KEY` | ≥32-char key for AES-256-GCM at-rest encryption |

---

## API Endpoints

Full interactive documentation is available at `/api/docs` (Swagger UI).

| Group | Base Path | Description |
|-------|-----------|-------------|
| Auth | `/api/v1/auth` | Register, login, refresh, logout, API keys |
| Tenants | `/api/v1/tenants` | Tenant CRUD + member management |
| Products | `/api/v1/products` | Product and feature management |
| Plans | `/api/v1/plans` | Subscription tiers, entitlements, pricing |
| Customers | `/api/v1/customers` | Customer management |
| Subscriptions | `/api/v1/subscriptions` | Lifecycle: create, change-plan, cancel |
| Licenses | `/api/v1/licenses` | Generate, validate, activate, revoke |
| Usage | `/api/v1/usage` | Ingest events, view summaries |
| Billing | `/api/v1/billing` | Invoices and payments |
| Webhooks | `/api/v1/webhooks` | Endpoint management + delivery history |
| Health | `/api/v1/health` | Service health check |

---

## Authentication

### JWT (Bearer token)
```
Authorization: Bearer <access_token>
```

### API Key
```
X-Api-Key: lic_live_<32-hex>
```
API keys support hierarchical scopes: `*`, `license:*`, `license:validate`, `usage:report`, etc.

---

## License Key Types

| Type | Format | Use case |
|------|--------|----------|
| ONLINE | `LIC-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX` | Requires periodic server validation |
| OFFLINE | `header.payload.signature` (Ed25519 JWT) | Air-gapped environments, embedded entitlements |
| PERPETUAL | Same as ONLINE | No expiry, single activation |

### Webhook Signature Verification

All webhook deliveries include HMAC-SHA256 signatures:

```
X-Licencia-Signature: sha256=<hmac>
X-Licencia-Timestamp: <unix_timestamp>
X-Licencia-Event: subscription.created
X-Licencia-Delivery: <delivery_uuid>
```

Verify: `HMAC-SHA256(secret, "${timestamp}.${body}") === signature`

---

## Development

```bash
# Build
npm run build

# Unit tests
npm test

# Test coverage
npm run test:cov

# Lint
npm run lint

# Rebuild Prisma schema (merges prisma/modules/*.prisma)
npm run schema:build
```

### Prisma Schema

The schema is split into modules under `prisma/modules/` and merged by `prisma/build-schema.js`:

```
prisma/modules/
├── _base.prisma       # generator + datasource
├── enums.prisma
├── user.prisma
├── tenant.prisma
├── customer.prisma
├── product.prisma
├── plan.prisma
├── subscription.prisma
├── license.prisma
├── usage.prisma
├── billing.prisma
├── webhook.prisma
└── audit.prisma
```

---

## Versioning

App version is managed in a **single place**: `backend/package.json`.  
All other references (`APP_VERSION` in Swagger, logs, etc.) read from there automatically via `src/common/constants/app.constants.ts`.

To bump the version: edit `"version"` in `package.json`.
