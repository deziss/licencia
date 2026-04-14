# Licencia — Architecture

## System Components

```
                        ┌─────────────────────────────────┐
  Client (Browser /     │           NestJS API             │
  SDK / cURL)  ────────►│  port 3001 → container :3000     │
                        │                                  │
                        │  Global pipeline:                │
                        │  1. Helmet + CORS                │
                        │  2. ThrottlerGuard               │
                        │  3. MultiAuthGuard               │
                        │     ├── JwtStrategy              │
                        │     └── ApiKeyStrategy           │
                        │  4. TenantContextGuard           │
                        │  5. RolesGuard / ScopesGuard     │
                        │  6. ValidationPipe               │
                        └────────┬───────────┬────────────┘
                                 │           │
              ┌──────────────────▼──┐   ┌────▼──────────────────┐
              │    PostgreSQL 16     │   │      Redis 7           │
              │  (via PgBouncer)     │   │                        │
              │  port 5433/6433      │   │  • API key cache       │
              │                      │   │  • License fast-reject │
              │  All tenant data     │   │  • Usage counters      │
              │  Ed25519 keys        │   │  • Rate limiting       │
              │  Encrypted secrets   │   │  • Idempotency NX      │
              └──────────────────────┘   └────────────────────────┘
                                                │
                        ┌───────────────────────▼────────────────┐
                        │           RabbitMQ 3.13                 │
                        │  Queues:                                │
                        │  • usage.aggregate    → UsageProcessor  │
                        │  • payment.collect    → BillingService  │
                        │  • payment.retry      → BillingService  │
                        │  • webhook.deliver    → WebhookProcessor│
                        └─────────────────────────────────────────┘
```

---

## Module Dependency Graph

```
AppModule
├── ConfigModule (global)
├── ScheduleModule
├── ThrottlerModule
├── PrismaModule (global)      ← PrismaService
├── CommonModule (global)      ← RedisService, EncryptionService, AuditService, EmailService
│                                 Guards, Decorators, Interceptors
├── QueueModule (global)       ← RabbitMqService
├── AuthModule                 ← JwtStrategy, ApiKeyStrategy, MultiAuthGuard
├── TenantsModule              ← invite flow, Ed25519 keypair generation
├── ProductsModule
├── PlansModule
├── CustomersModule
├── SubscriptionsModule        ← change-plan (proration), cancel, pause, resume
├── LicensesModule
├── MachinesModule             ← LicenseActivation management, force-deactivate
├── UsageModule                ← UsageProcessor (consumes usage.aggregate)
├── BillingModule              ← @Cron invoice generation + payment retry + dunning
├── WebhooksModule             ← WebhookProcessor (consumes webhook.deliver)
├── AuditModule                ← paginated audit log (controller only, uses PrismaService)
├── AccountModule              ← tenant self-service billing, plan upgrade, invoices
├── PortalModule               ← customer self-serve licenses & subscriptions
└── AdminModule                ← SUPERADMIN: platform metrics, tenant detail, user list
```

---

## Authentication & Authorization

### Strategy Priority
`MultiAuthGuard` tries strategies in order: `jwt` → `api-key`. First success wins.

### JWT Payload
```json
{ "sub": "<userId>", "email": "...", "role": "TENANT_ADMIN", "tenantId": "<tenantId>" }
```

### API Key Flow
1. Extract from `X-Api-Key` header or `?api_key=` query param
2. SHA-256 hash → Redis cache lookup (5min TTL) → PostgreSQL lookup
3. bcrypt verify (skipped on cache hit)
4. Attach `scopes[]` and `tenantId` to request

### Role Hierarchy
```
SUPERADMIN (100) > TENANT_ADMIN (80) > TENANT_MEMBER (60) > CUSTOMER (20)
```
Higher score satisfies lower requirements (SUPERADMIN can do everything TENANT_ADMIN can).

### Scope Matching
Hierarchical wildcard: `*` > `ns:*` > `ns:action`  
Example: a key with `license:*` satisfies `license:validate`.

---

## Data Isolation

Three-layer tenant isolation:

1. **Application layer** — `TenantContextGuard` resolves `tenantId` from JWT/header/API key; all service calls pass `tenantId` as a WHERE clause argument
2. **ORM layer** — Services use `findFirst({ where: { id, tenantId } })` pattern so a cross-tenant ID lookup returns null (not throws), preventing enumeration
3. **SUPERADMIN bypass** — Platform admins can pass `X-Tenant-Id` header to operate on any tenant

---

## License Key System

### ONLINE Keys
- Format: `LIC-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX` (base32, 4×8 chars)
- Stored as SHA-256 hash in DB; plaintext never stored after creation
- Validation: hash lookup → status check → activation tracking
- Redis fast-reject: invalid keys cached for 24h to avoid DB load

### OFFLINE Keys
- Format: `base64url(header).base64url(payload).base64url(signature)`
- Signed with tenant's Ed25519 private key (per-tenant keypair)
- Private key stored AES-256-GCM encrypted in `TenantSigningKey`
- Payload contains: `iss`, `sub` (key prefix), `tid`, `iat`, `exp`, `ent` (entitlements), `pid`
- Verification is fully offline — only public key needed

---

## Usage Metering Pipeline

```
POST /usage/events (batch up to 1000)
    │
    ├─ Idempotency check (Redis SETNX 7d TTL + DB unique constraint)
    │
    ├─ Redis INCR counter: usage:<tenantId>:<customerId>:<featureId>:<periodId>
    │
    └─ RabbitMQ: usage.aggregate queue
                    │
                    ▼
            UsageAggregationProcessor
                    │
                    ├─ Write UsageEvent to DB
                    └─ UPSERT UsageAggregate (totalQuantity += event.quantity)
```

**Period ID** is derived from feature's `resetCycle` (DAILY / WEEKLY / MONTHLY / YEARLY / NEVER).

---

## Billing Pipeline

```
@Cron (hourly) BillingService.generateDueInvoices()
    │
    ├─ Find subscriptions where currentPeriodEnd <= NOW()
    │
    ├─ Calculate charges:
    │   ├─ FLAT components → base price × quantity
    │   ├─ PER_UNIT components → unit price × quantity
    │   ├─ TIERED/VOLUME → lookup UsageAggregate, apply tier pricing
    │   └─ Proration → credit remaining days on plan change
    │
    ├─ Create Invoice + InvoiceLineItems
    │
    └─ Publish to payment.collect queue
                │
                ▼
        PaymentGatewayFactory (Strategy pattern)
        ├─ StripeGateway   (Stripe Connect, per-tenant account)
        └─ RazorpayGateway (per-tenant encrypted credentials)
```

**Retry schedule:** 4h → 24h → 72h → 168h → CANCELED (5 attempts max)  
After 1st failure: subscription → PAST_DUE  
After 5th failure: subscription → CANCELED

---

## Webhook Delivery

```
EventBusService.publish(event, payload, tenantId)
    │
    ├─ Find active endpoints subscribed to this event
    ├─ Create WebhookDelivery record (status: pending)
    └─ Publish to webhook.deliver queue
                │
                ▼
        WebhookProcessor.deliver()
            │
            ├─ Compute HMAC-SHA256: sign("${timestamp}.${body}", endpoint.secret)
            ├─ HTTP POST with X-Licencia-* headers
            ├─ Record response status + body (truncated to 500 chars)
            └─ On failure: schedule retry via setTimeout
               Backoff: 30s → 60s → 120s → 300s → 600s (max 5 attempts)
```

---

## Secrets at Rest

| Secret | Storage | Algorithm |
|--------|---------|-----------|
| User passwords | DB column `passwordHash` | bcrypt (rounds=12) |
| Refresh tokens | DB column `tokenHash` | SHA-256 |
| API key values | DB column `keyHash` | SHA-256 (lookup) + bcrypt (verify) |
| Webhook secrets | DB column `secret` | AES-256-GCM |
| Razorpay credentials | DB columns | AES-256-GCM |
| Ed25519 private keys | DB `TenantSigningKey.privateKeyEncrypted` | AES-256-GCM |

AES-256-GCM format: `iv(hex):tag(hex):ciphertext(hex)`  
Key derivation: `scrypt(ENCRYPTION_KEY, ENCRYPTION_SALT, 32)`

---

## Cron Jobs

| Schedule | Job | Description |
|----------|-----|-------------|
| `0 0 * * * *` | `generateDueInvoices` | Hourly invoice generation |
| `0 */10 * * * *` | `retryFailedPayments` | Every 10min payment retry |

---

## Infrastructure Ports

| Service | Host Port | Container Port |
|---------|-----------|----------------|
| API | 3001 | 3000 |
| PostgreSQL (direct) | 5433 | 5432 |
| PgBouncer | 6433 | 5432 |
| Redis | 6380 | 6379 |
| RabbitMQ AMQP | 5673 | 5672 |
| RabbitMQ Management | 15673 | 15672 |
