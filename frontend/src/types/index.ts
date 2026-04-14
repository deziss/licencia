// ─── Enums ────────────────────────────────────────────────────────────────────

export type PlatformRole = 'SUPERADMIN' | 'TENANT_ADMIN' | 'TENANT_MEMBER' | 'CUSTOMER'
export type TenantStatus = 'ACTIVE' | 'SUSPENDED' | 'PENDING' | 'ARCHIVED' | 'TRIAL' | 'CHURNED'
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'BANNED' | 'PENDING_VERIFICATION'
export type ApiKeyStatus = 'ACTIVE' | 'REVOKED' | 'EXPIRED'
export type ProductStatus = 'ACTIVE' | 'ARCHIVED' | 'DRAFT'
export type FeatureType = 'BOOLEAN' | 'LIMIT' | 'METERED'
export type PlanStatus = 'ACTIVE' | 'ARCHIVED' | 'DRAFT'
export type BillingCycle = 'MONTHLY' | 'ANNUAL' | 'WEEKLY' | 'ONE_TIME'
export type PriceModel = 'FLAT' | 'PER_UNIT' | 'TIERED' | 'VOLUME' | 'PACKAGE'
export type SubscriptionStatus = 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'PAUSED' | 'EXPIRED'
export type LicenseKeyStatus = 'ACTIVE' | 'REVOKED' | 'EXPIRED' | 'SUSPENDED'
export type LicenseKeyType = 'ONLINE' | 'OFFLINE' | 'PERPETUAL'
export type InvoiceStatus = 'DRAFT' | 'OPEN' | 'PAID' | 'VOID' | 'UNCOLLECTIBLE'
export type PaymentStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED' | 'CANCELED'
export type PaymentGateway = 'STRIPE' | 'RAZORPAY' | 'MANUAL'
export type WebhookEventType =
  | 'subscription.created' | 'subscription.renewed' | 'subscription.canceled'
  | 'subscription.expired' | 'subscription.upgraded' | 'subscription.downgraded'
  | 'license.created' | 'license.activated' | 'license.revoked' | 'license.expired'
  | 'invoice.created' | 'invoice.paid' | 'invoice.overdue'
  | 'payment.succeeded' | 'payment.failed'
  | 'usage.threshold_reached' | 'customer.created'

// ─── Auth ─────────────────────────────────────────────────────────────────────

export interface User {
  id: string
  email: string
  displayName: string
  name?: string
  role: PlatformRole
  tenantId?: string
  tenantRole?: string
  status?: string
  createdAt?: string
  updatedAt?: string
}

export interface JwtPayload {
  sub: string
  email: string
  role: PlatformRole
  tenantId?: string
  tenantRole?: string
}

export interface AuthTokens {
  accessToken: string
  refreshToken: string
}

export interface LoginResponse extends AuthTokens {
  user: User
}

// ─── Tenant ───────────────────────────────────────────────────────────────────

export interface Tenant {
  id: string
  name: string
  slug: string
  status: TenantStatus
  billingEmail: string
  stripeAccountId?: string
  createdAt: string
  updatedAt: string
}

export interface TenantMember {
  id: string
  userId: string
  tenantId: string
  role: string
  user: Pick<User, 'id' | 'email' | 'displayName'>
  createdAt: string
}

// ─── Product & Feature ────────────────────────────────────────────────────────

export interface Product {
  id: string
  tenantId: string
  name: string
  slug: string
  status: ProductStatus
  description?: string
  createdAt: string
  updatedAt: string
  features?: Feature[]
}

export interface Feature {
  id: string
  productId: string
  key: string
  name: string
  type: FeatureType
  resetCycle?: string
  createdAt: string
}

// ─── Plan ─────────────────────────────────────────────────────────────────────

export interface Plan {
  id: string
  tenantId: string
  productId: string
  name: string
  slug: string
  description?: string
  status: PlanStatus
  billingCycle: BillingCycle
  basePrice: number
  trialDays: number
  sortOrder?: number
  isPublic?: boolean
  createdAt: string
  updatedAt: string
  product?: Pick<Product, 'id' | 'name'>
  entitlements?: PlanEntitlement[]
  priceComponents?: PriceComponent[]
}

export interface PlanEntitlement {
  id: string
  planId: string
  featureId: string
  booleanValue?: boolean
  limitValue?: number
  meteredFree?: number
  softLimit?: boolean
  feature?: Feature
}

export interface PriceComponent {
  id: string
  planId: string
  name: string
  priceModel: PriceModel
  unitPrice: number
  tiers?: PriceTier[]
  featureKey?: string
}

export interface PriceTier {
  upTo: number | null
  unitPrice: number
  flatPrice?: number
}

// ─── Customer ─────────────────────────────────────────────────────────────────

export interface Customer {
  id: string
  tenantId: string
  externalId?: string
  email: string
  name: string
  metadata?: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

// ─── Subscription ─────────────────────────────────────────────────────────────

export interface Subscription {
  id: string
  tenantId: string
  customerId: string
  planId: string
  status: SubscriptionStatus
  quantity: number
  currentPeriodStart: string
  currentPeriodEnd: string
  cancelAtPeriodEnd: boolean
  trialEnd?: string
  canceledAt?: string
  createdAt: string
  updatedAt: string
  customer?: Pick<Customer, 'id' | 'email' | 'name'>
  plan?: Pick<Plan, 'id' | 'name' | 'billingCycle' | 'basePrice'>
}

// ─── License Key ──────────────────────────────────────────────────────────────

export interface LicenseKey {
  id: string
  tenantId: string
  customerId: string
  key?: string          // only present immediately after generation
  keyPrefix: string     // first 12 chars, always present
  type: LicenseKeyType
  status: LicenseKeyStatus
  maxActivations: number
  activationCount: number
  entitlements?: Record<string, unknown>
  expiresAt?: string
  createdAt: string
  updatedAt: string
  customer?: Pick<Customer, 'id' | 'email' | 'name'>
}

export interface LicenseActivation {
  id: string
  licenseKeyId: string
  hardwareId: string
  deviceName?: string
  os?: string
  appVersion?: string
  lastSeenAt: string
  createdAt: string
}

// ─── Usage ────────────────────────────────────────────────────────────────────

export interface UsageAggregate {
  id: string
  tenantId: string
  customerId: string
  featureId: string
  periodStart: string
  periodEnd: string
  totalQuantity: number
  customer?: Pick<Customer, 'id' | 'email' | 'name'>
  feature?: Feature
}

export interface UsageSummary {
  featureId: string
  featureKey: string
  featureName: string
  totalQuantity: number
  periodStart: string
  periodEnd: string
}

// ─── Billing ──────────────────────────────────────────────────────────────────

export interface Invoice {
  id: string
  tenantId: string
  customerId: string
  subscriptionId?: string
  invoiceNumber: string
  status: InvoiceStatus
  currency?: string
  subtotal: number
  taxRate?: number
  taxAmount?: number
  tax: number       // alias for taxAmount
  totalAmount?: number
  total: number     // alias for totalAmount
  amountDue: number
  amountPaid: number
  dueDate?: string
  paidAt?: string
  voidedAt?: string
  billingPeriodStart?: string
  billingPeriodEnd?: string
  createdAt: string
  updatedAt: string
  customer?: Pick<Customer, 'id' | 'email' | 'name'>
  lineItems?: InvoiceLineItem[]
  payments?: Payment[]
}

export interface BillingAnalytics {
  mrr: number
  arr: number
  thisMonthRevenue: number
  totalRevenue: number
  openInvoicesCount: number
  openInvoicesTotal: number
  overdueInvoicesCount: number
  overdueInvoicesTotal: number
  activeSubscriptions: number
  revenueByMonth: { month: string; amount: number }[]
}

export interface RecordPaymentInput {
  amount: number
  notes?: string
  reference?: string
}

export interface InvoiceLineItem {
  id: string
  invoiceId: string
  description: string
  quantity: number
  unitPrice: number
  amount: number
  featureKey?: string
}

export interface Payment {
  id: string
  tenantId: string
  invoiceId: string
  gateway: PaymentGateway
  status: PaymentStatus
  amount: number
  currency: string
  gatewayPaymentId?: string
  attemptCount: number
  nextRetryAt?: string
  createdAt: string
  invoice?: Pick<Invoice, 'id' | 'invoiceNumber'>
}

// ─── Webhooks ─────────────────────────────────────────────────────────────────

export interface WebhookEndpoint {
  id: string
  tenantId: string
  url: string
  events: WebhookEventType[]
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface WebhookDelivery {
  id: string
  endpointId: string
  event: WebhookEventType
  responseStatus?: number
  success: boolean
  attempts: number
  createdAt: string
}

// ─── API Key ──────────────────────────────────────────────────────────────────

export interface ApiKey {
  id: string
  tenantId?: string
  name: string
  keyPrefix: string
  scopes: string[]
  status: ApiKeyStatus
  rateLimit?: number
  expiresAt?: string
  lastUsedAt?: string
  createdAt: string
  key?: string // only returned on creation
}

// ─── Audit Log ────────────────────────────────────────────────────────────────

export interface AuditLog {
  id: string
  tenantId?: string
  userId?: string
  action: string
  resource: string
  resourceId?: string
  metadata?: Record<string, unknown>
  ipAddress?: string
  createdAt: string
  user?: Pick<User, 'id' | 'email'>
}

// ─── Admin / Platform ─────────────────────────────────────────────────────────

export interface PlatformMetrics {
  totalTenants: number
  activeTenants: number
  totalCustomers: number
  totalSubscriptions: number
  activeSubscriptions: number
  totalRevenue: number
  mrr: number
  health: {
    database: boolean
    redis: boolean
    rabbitmq: boolean
  }
}

// ─── Admin (SUPERADMIN cross-tenant views) ───────────────────────────────────

export interface AdminUserTenantMembership {
  id?: string
  role: PlatformRole | string
  joinedAt?: string
  tenant: { id: string; name: string; slug: string; status?: TenantStatus; isPlatform?: boolean }
}

export interface AdminUser {
  id: string
  email: string
  displayName: string
  avatar?: string
  role: PlatformRole
  status: UserStatus
  emailVerified: boolean
  lastLoginAt?: string
  timezone?: string
  createdAt: string
  updatedAt?: string
  tenantMembers: AdminUserTenantMembership[]
}

export interface TenantStats {
  tenant: {
    id: string
    name: string
    slug: string
    status: TenantStatus
    billingEmail?: string
    createdAt: string
  }
  counts: {
    customers: number
    products: number
    plans: number
    subscriptions: number
    activeSubscriptions: number
    licenseKeys: number
    members: number
  }
  revenue: number
}

export interface TenantDetailMember {
  id: string
  role: PlatformRole
  joinedAt: string
  user: { id: string; email: string; displayName: string; role: PlatformRole; status: UserStatus }
}

export interface TenantDetail {
  id: string
  name: string
  slug: string
  status: TenantStatus
  logoUrl?: string
  primaryColor?: string
  customDomain?: string
  billingEmail?: string
  billingAddress?: string
  billingCity?: string
  billingState?: string
  billingPostcode?: string
  billingCountry?: string
  taxId?: string
  stripeAccountId?: string
  isPlatform: boolean
  createdAt: string
  updatedAt: string
  members: TenantDetailMember[]
  counts: {
    customers: number
    products: number
    plans: number
    subscriptions: number
    activeSubscriptions: number
    licenseKeys: number
    members: number
  }
  revenue: number
}

// ─── Dunning Config ───────────────────────────────────────────────────────────

export interface DunningConfig {
  dunningWarningDays: number
  dunningFinalDays: number
  dunningCancelDays: number
}

// ─── Account / Platform Billing ───────────────────────────────────────────────

export interface TenantProfile {
  id: string
  name: string
  slug: string
  status: TenantStatus
  logoUrl?: string
  billingEmail?: string
  billingAddress?: string
  billingCity?: string
  billingState?: string
  billingPostcode?: string
  billingCountry?: string
  taxId?: string
  createdAt: string
  updatedAt: string
}

export interface PaymentMethod {
  brand: string
  last4: string
}

export interface UpcomingInvoice {
  amount: number
  dueDate: string
}

export interface AccountBilling {
  subscription: (Subscription & { cancelAtPeriodEnd: boolean; cancelReason?: string }) | null
  plan: (Plan & { entitlements?: PlanEntitlement[]; priceComponents?: PriceComponent[] }) | null
  upcomingInvoice: UpcomingInvoice | null
  paymentMethod: PaymentMethod | null
}

// ─── Pagination ───────────────────────────────────────────────────────────────

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  limit: number
  hasMore: boolean
}

export interface PaginationParams {
  page?: number
  limit?: number
  search?: string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}
