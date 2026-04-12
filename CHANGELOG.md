# Changelog

All notable changes to Licencia are documented here.

---

## [0.1.0] — 2026-04-12

### Initial Release

Complete multi-tenant licensing and subscription management platform.

### Added

#### Infrastructure & Scaffold
- NestJS 11 project with TypeScript, modular Prisma schema (`prisma/modules/`)
- Docker Compose stack: PostgreSQL 16, PgBouncer, Redis 7, RabbitMQ 3.13
- Dockerfile (multi-stage: deps → build → production)
- `prisma/build-schema.js` — merges 13 Prisma module files into `schema.prisma`

#### Database Schema (13 modules, 23 models)
- `User`, `RefreshToken` — platform-level auth
- `ApiKey` — SHA-256 lookup hash + bcrypt verify hash, scopes array
- `Tenant`, `TenantMember`, `TenantSigningKey` — multi-tenant hierarchy
- `Customer` — tenant's end-users with `externalId` mapping
- `Product`, `Feature` (BOOLEAN/LIMIT/METERED with `resetCycle`)
- `Plan`, `PlanEntitlement`, `PriceComponent` (FLAT/PER_UNIT/TIERED/VOLUME/PACKAGE)
- `Subscription`, `SubscriptionItem` — with current usage tracking
- `LicenseKey` (ONLINE/OFFLINE/PERPETUAL), `LicenseActivation`
- `UsageEvent` (idempotency key), `UsageAggregate`
- `Invoice`, `InvoiceLineItem`, `Payment` (with retry scheduling)
- `WebhookEndpoint`, `WebhookDelivery`
- `AuditLog`

#### Authentication & Authorization
- JWT strategy with payload `{ sub, email, role, tenantId }`
- API key strategy: `lic_live_<32-hex>` format, SHA-256 + bcrypt, Redis caching
- `MultiAuthGuard` — tries JWT then API key
- `TenantContextGuard` — resolves tenantId, enforces isolation
- `RolesGuard` — hierarchical RBAC: SUPERADMIN > TENANT_ADMIN > TENANT_MEMBER > CUSTOMER
- `ScopesGuard` — wildcard scope matching (`*`, `ns:*`, `ns:action`)
- `@Public()`, `@Roles()`, `@RequireScopes()`, `@CurrentUser()` decorators

#### Core Services
- `PrismaService` — global, with lifecycle hooks
- `RedisService` — graceful degradation, `get/set/del/setNx/incr/expire/ttl/isConnected`
- `EncryptionService` — AES-256-GCM (`iv:tag:ciphertext` format), scrypt key derivation
- `AuditService` — fire-and-forget audit logging
- `RabbitMqService` — auto-reconnect, prefetch(10), durable queues, retry with backoff

#### Domain Modules
- **AuthModule** — register, login, refresh, logout, API key creation
- **TenantsModule** — CRUD, member management, Ed25519 keypair generation per tenant
- **ProductsModule** — product + feature CRUD
- **PlansModule** — plan CRUD, entitlements (bulk set), price components
- **CustomersModule** — customer CRUD with externalId support
- **SubscriptionsModule** — create, list, change-plan (with proration), cancel, pause, resume
- **LicensesModule** — generate ONLINE/OFFLINE/PERPETUAL keys, validate, activate, revoke, deactivate
- **UsageModule** — batch ingest (up to 1000 events), idempotency, Redis counters, `UsageAggregationProcessor`
- **BillingModule** — hourly invoice generation cron, payment retry cron (every 10min), invoice/payment queries
- **WebhooksModule** — endpoint CRUD, delivery history, test endpoint, `WebhookProcessor` with HMAC-SHA256 + exponential backoff retry
- **HealthController** — public health check endpoint (DB + Redis status)

#### App Configuration
- `src/common/constants/app.constants.ts` — single source of truth for `APP_NAME`, `APP_VERSION` (from `package.json`), `API_PREFIX`, `API_VERSION`, `LICENSE_ISSUER`, `ENCRYPTION_SALT`, `WEBHOOK_HEADER_PREFIX`
- `src/main.ts` — Swagger (`/api/docs`), global validation pipe, URI versioning (`/api/v1`), Helmet, CORS

#### Security
- Ed25519 OFFLINE license signing (per-tenant keypairs)
- AES-256-GCM encryption for secrets at rest
- bcrypt for passwords and API key verification
- SHA-256 fast-path lookup for API keys
- Rate limiting via `ThrottlerModule` (20 req/s short, 300 req/min medium)
- API key per-key rate limiting via Redis

### Developer Experience
- `.env.example` with all required and optional variables documented
- `README.md` — quick start, API reference, architecture overview
- `ARCHITECTURE.md` — detailed system diagrams, module graph, data flow
- Unit tests for: `EncryptionService`, `app.constants`, `AuthService`, `LicensesService`, `BillingService`, `WebhooksService`
