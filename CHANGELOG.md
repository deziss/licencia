# Changelog

All notable changes to Licencia are documented here.

---

## [0.3.0] — 2026-04-14

### Added

#### Backend
- **Webhook replay** — `POST /webhooks/deliveries/:id/replay` already existed; no new endpoint needed
- **Dunning config** — `GET /account/dunning` and `PATCH /account/dunning` (TENANT_ADMIN); thresholds stored as `dunningWarningDays / dunningFinalDays / dunningCancelDays` on the `Tenant` model (default 1/3/7)
- **Portal usage endpoint** — `GET /portal/usage` (CUSTOMER); returns per-customer `UsageAggregate` records with feature name/unit label

#### Frontend
- **Webhook Replay button** — "Actions" column added to `WebhookDetailView.vue` deliveries table; failed deliveries show a "Replay" button with in-flight state; list auto-refreshes after replay
- **Settings → Billing tab** — new tab in `TenantSettingsView.vue` with a 3-field dunning schedule form (Warning Day / Final Warning Day / Cancel Day); loads current tenant config on mount, saves via `PATCH /account/dunning`
- **Customer Portal** — `/portal` route using no-chrome `PortalLayout.vue` (thin header + sign out, no sidebar); `PortalMainView.vue` shows active subscriptions, license keys, and usage aggregates
- `frontend/src/api/portal.api.ts` — new API client (`getLicenses`, `getSubscriptions`, `getUsage`)

### Changed

#### Backend
- **`dunning.service.ts`** — replaced hardcoded Day 1/3/7 thresholds with per-tenant `dunningWarningDays / dunningFinalDays / dunningCancelDays` fields; defaults to 1/3/7 when null
- **`subscriptions.service.ts` `changePlan()`** — downgrade proration now extends `currentPeriodEnd` by equivalent credit days instead of being silently ignored; response includes `extensionDays`

#### Frontend
- **`router/index.ts`** — added `/portal` top-level route with `PortalLayout`; CUSTOMER guard updated to allow `portal` route; non-CUSTOMER blocked from `/portal`
- **`types/index.ts`** — added `DunningConfig` interface
- **`account.api.ts`** — added `getDunningConfig` and `updateDunningConfig`

### Database Migration
- `add_tenant_dunning_config` — adds `dunningWarningDays`, `dunningFinalDays`, `dunningCancelDays` (nullable int, defaults 1/3/7) to the `tenants` table

---

## [0.2.0] — 2026-04-14

### Added

#### Frontend (Vue 3)
- Full Vue 3 + Vite SPA with Pinia, Vue Router 4, Tailwind CSS, Headless UI, Heroicons
- Role-based routing: SUPERADMIN admin panel, TENANT_ADMIN dashboard, CUSTOMER portal
- `AppLayout` sidebar with dynamic nav groups per role (`hasTenantContext` guard)
- Admin panel: `AdminOverviewView` (platform metrics), `AdminTenantsView` (tenant list), `AdminTenantDetailView` (full tenant profile, member table, stat cards)
- Tenant dashboard: Products, Plans, Customers, Subscriptions, Licenses, Usage, Billing (invoices + payments), Webhooks, API Keys, Audit Logs, Settings
- Customer portal: licenses and subscriptions self-serve
- Account views: profile, billing overview, plan upgrade/cancel, payment method management
- Onboarding and invite-accept flows
- Toast notification system, ConfirmDialog, DataTable, StatCard, StatusBadge, Modal common components
- Dark mode with persisted preference

#### Backend — New Modules
- **AdminModule** — `GET /admin/metrics`, `GET /admin/users`, `GET /admin/users/:id`, `GET /admin/tenants/:id`, `GET /admin/tenants/:id/stats`; SUPERADMIN-only
- **AccountModule** — tenant self-service: profile CRUD, billing details, plan upgrade with proration invoice, cancel/resume, pay invoice, set/remove payment method
- **PortalModule** — customer self-serve: list own licenses, list own subscriptions, upgrade subscription
- **MachinesModule** — list activations, get activation detail, force-deactivate (decrements `activationCount` in transaction)
- **AuditModule** — paginated audit log with action/resource filters, scoped to tenant

#### Backend — Service Enhancements
- `AdminService.getTenantDetail()` — single-query tenant profile + members + parallel count aggregation
- `AuthService.generateTokens()` — `tenantId` now included in the response `user` object (fixes TENANT_ADMIN sidebar)
- `TenantsModule` — invite token flow (`InviteToken` model), email service integration
- `BillingModule` — dunning service (`dunning.service.ts`) for subscription payment failure escalation
- `SubscriptionsService` — improved proration on plan change

#### Testing
- Unit test suite reorganised under `backend/tests/`:
  - `tests/unit/` — 13 flat spec files (Jest `modulePaths: ['src']` for clean imports)
  - `tests/e2e/` — end-to-end specs (renamed from `test/`)
- New spec files: `admin.service.spec.ts`, `admin.controller.spec.ts`, `auth.service.spec.ts` (expanded), `machines.service.spec.ts`, `portal.service.spec.ts`, `account.service.spec.ts`, `audit.controller.spec.ts`
- `auth.service.spec.ts` — added 5 tests verifying `tenantId` propagation through `login()` and `refreshToken()`

### Fixed
- **TENANT_ADMIN sidebar not rendering** — `tenantId` was missing from the `user` object returned by `generateTokens()`; `hasTenantContext` computed was always `false`
- `App.vue` — replaced JWT base64 decode workaround with `auth.fetchMe()` on mount to reliably sync `tenantId` from the server

### Changed
- `App.vue` — on authenticated mount, calls `fetchMe()` to keep stored user in sync with server state
- `package.json` Jest config: `rootDir` changed to `.`, `testMatch` points to `tests/unit/`, `modulePaths` set to `['<rootDir>/src']`
- `test:e2e` script updated to `./tests/e2e/jest-e2e.json`
- NestJS route order: `GET /admin/tenants/:id` declared before `GET /admin/tenants/:id/stats` to prevent route shadowing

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
