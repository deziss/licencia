# Licencia — Backend

NestJS 11 API for the Licencia multi-tenant licensing & subscription platform.

## Stack

| | |
|---|---|
| Framework | NestJS 11 + TypeScript |
| ORM | Prisma 5 + PostgreSQL 16 |
| Cache | Redis 7 (ioredis) |
| Queue | RabbitMQ 3.13 (amqplib) |
| Auth | JWT + API Keys (SHA-256 lookup + bcrypt verify) |
| Payments | Stripe Connect, Razorpay |
| License signing | Ed25519 (per-tenant keypairs) |
| Encryption | AES-256-GCM (scrypt key derivation) |
| Docs | Swagger at `/api/docs` |

## Project Structure

```
src/
├── account/         Tenant self-service (profile, billing, plan upgrade, invoices)
├── admin/           SUPERADMIN endpoints (platform metrics, tenant detail, user list)
├── audit/           Paginated audit log controller
├── auth/            JWT + API key auth, register, login, refresh
├── billing/         Invoice generation cron, payment retry, dunning
├── common/          Guards, decorators, services (Redis, Encryption, Audit, Email)
├── customers/       Customer CRUD
├── licenses/        License key lifecycle (generate, validate, activate, revoke)
├── machines/        Machine/activation management
├── plans/           Plan + entitlement + price component CRUD
├── portal/          Customer self-serve portal (licenses, subscriptions)
├── prisma/          PrismaService
├── products/        Product + feature CRUD
├── queue/           RabbitMqService
├── subscriptions/   Subscription lifecycle (create, change-plan, cancel, pause, resume)
├── tenants/         Tenant CRUD, member management, invite flow
├── usage/           Usage event ingestion + aggregation
└── webhooks/        Webhook endpoint management + delivery

tests/
├── unit/            Jest unit tests (flat — one file per service/controller)
└── e2e/             Supertest end-to-end tests
```

## Scripts

```bash
npm run start:dev      # watch mode
npm run build          # compile
npm test               # unit tests  (tests/unit/)
npm run test:e2e       # e2e tests   (tests/e2e/)
npm run test:cov       # coverage report
npm run schema:build   # merge prisma/modules/*.prisma → schema.prisma
npm run prisma:generate
npm run db:seed
```

## Environment

Copy `.env.example` to `.env` and fill in:

| Variable | Required |
|----------|----------|
| `DATABASE_URL` | yes |
| `DIRECT_DATABASE_URL` | yes (migrations) |
| `REDIS_URL` | yes |
| `RABBITMQ_URL` | yes |
| `JWT_SECRET` | yes |
| `JWT_REFRESH_SECRET` | yes |
| `ENCRYPTION_KEY` | yes |
| `STRIPE_SECRET_KEY` | optional |
| `RAZORPAY_KEY_ID` | optional |

## Testing

Unit tests live in `tests/unit/` and use Jest with `modulePaths: ['src']` so imports resolve directly against the source tree (e.g. `import { AdminService } from 'admin/admin.service'`).

```bash
npm test               # run all unit tests
npm run test:cov       # with coverage
npm run test:e2e       # e2e via jest --config tests/e2e/jest-e2e.json
```
