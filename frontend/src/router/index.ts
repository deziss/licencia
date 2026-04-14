import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'

const routes: RouteRecordRaw[] = [
  // ── Public ────────────────────────────────────────────────────────────────
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/auth/LoginView.vue'),
    meta: { public: true },
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('@/views/auth/RegisterView.vue'),
    meta: { public: true },
  },

  // ── Invite — public, skip all guards ─────────────────────────────────────
  {
    path: '/invite',
    name: 'invite',
    component: () => import('@/views/auth/InviteView.vue'),
    meta: { public: true },
  },

  // ── Onboarding — authenticated but no tenant yet ──────────────────────────
  {
    path: '/onboarding',
    name: 'onboarding',
    component: () => import('@/views/auth/OnboardingView.vue'),
  },

  // ── App shell ─────────────────────────────────────────────────────────────
  {
    path: '/',
    component: () => import('@/components/layout/AppLayout.vue'),
    children: [
      {
        path: '',
        redirect: '/dashboard',
      },
      {
        path: 'dashboard',
        name: 'dashboard',
        component: () => import('@/views/dashboard/DashboardView.vue'),
      },

      // ── SUPERADMIN ──────────────────────────────────────────────────────
      {
        path: 'admin',
        name: 'admin-overview',
        component: () => import('@/views/admin/AdminOverviewView.vue'),
        meta: { requireRole: 'SUPERADMIN' },
      },
      {
        path: 'admin/tenants',
        name: 'admin-tenants',
        component: () => import('@/views/admin/AdminTenantsView.vue'),
        meta: { requireRole: 'SUPERADMIN' },
      },
      {
        path: 'admin/tenants/:id',
        name: 'admin-tenant-detail',
        component: () => import('@/views/admin/AdminTenantDetailView.vue'),
        meta: { requireRole: 'SUPERADMIN' },
      },
      {
        path: 'admin/users',
        name: 'admin-users',
        component: () => import('@/views/admin/AdminUsersView.vue'),
        meta: { requireRole: 'SUPERADMIN' },
      },

      // ── Products ─────────────────────────────────────────────────────────
      {
        path: 'products',
        name: 'products',
        component: () => import('@/views/products/ProductsListView.vue'),
        meta: { requireTenant: true },
      },
      {
        path: 'products/:id',
        name: 'product-detail',
        component: () => import('@/views/products/ProductDetailView.vue'),
        meta: { requireTenant: true },
      },

      // ── Plans ─────────────────────────────────────────────────────────────
      {
        path: 'plans',
        name: 'plans',
        component: () => import('@/views/plans/PlansListView.vue'),
        meta: { requireTenant: true },
      },
      {
        path: 'plans/:id',
        name: 'plan-detail',
        component: () => import('@/views/plans/PlanDetailView.vue'),
        meta: { requireTenant: true },
      },

      // ── Customers ─────────────────────────────────────────────────────────
      {
        path: 'customers',
        name: 'customers',
        component: () => import('@/views/customers/CustomersListView.vue'),
        meta: { requireTenant: true },
      },
      {
        path: 'customers/:id',
        name: 'customer-detail',
        component: () => import('@/views/customers/CustomerDetailView.vue'),
        meta: { requireTenant: true },
      },

      // ── Subscriptions ─────────────────────────────────────────────────────
      {
        path: 'subscriptions',
        name: 'subscriptions',
        component: () => import('@/views/subscriptions/SubscriptionsListView.vue'),
        meta: { requireTenant: true },
      },
      {
        path: 'subscriptions/:id',
        name: 'subscription-detail',
        component: () => import('@/views/subscriptions/SubscriptionDetailView.vue'),
        meta: { requireTenant: true },
      },

      // ── Licenses ─────────────────────────────────────────────────────────
      {
        path: 'licenses',
        name: 'licenses',
        component: () => import('@/views/licenses/LicensesListView.vue'),
        meta: { requireTenant: true },
      },
      {
        path: 'licenses/:id',
        name: 'license-detail',
        component: () => import('@/views/licenses/LicenseDetailView.vue'),
        meta: { requireTenant: true },
      },

      // ── Usage ─────────────────────────────────────────────────────────────
      {
        path: 'usage',
        name: 'usage',
        component: () => import('@/views/usage/UsageView.vue'),
        meta: { requireTenant: true },
      },

      // ── Billing ───────────────────────────────────────────────────────────
      {
        path: 'billing',
        name: 'billing-overview',
        component: () => import('@/views/billing/BillingOverviewView.vue'),
        meta: { requireTenant: true },
      },
      {
        path: 'invoices',
        name: 'invoices',
        component: () => import('@/views/billing/InvoicesListView.vue'),
        meta: { requireTenant: true },
      },
      {
        path: 'invoices/:id',
        name: 'invoice-detail',
        component: () => import('@/views/billing/InvoiceDetailView.vue'),
        meta: { requireTenant: true },
      },
      {
        path: 'payments',
        name: 'payments',
        component: () => import('@/views/billing/PaymentsListView.vue'),
        meta: { requireTenant: true },
      },

      // ── Webhooks ─────────────────────────────────────────────────────────
      {
        path: 'webhooks',
        name: 'webhooks',
        component: () => import('@/views/webhooks/WebhooksListView.vue'),
        meta: { requireTenant: true },
      },
      {
        path: 'webhooks/:id',
        name: 'webhook-detail',
        component: () => import('@/views/webhooks/WebhookDetailView.vue'),
        meta: { requireTenant: true },
      },

      // ── API Keys ──────────────────────────────────────────────────────────
      {
        path: 'api-keys',
        name: 'api-keys',
        component: () => import('@/views/api-keys/ApiKeysView.vue'),
        meta: { requireTenant: true },
      },

      // ── Audit ─────────────────────────────────────────────────────────────
      {
        path: 'audit',
        name: 'audit',
        component: () => import('@/views/audit/AuditLogsView.vue'),
        meta: { requireTenant: true },
      },

      // ── Settings ──────────────────────────────────────────────────────────
      {
        path: 'settings',
        name: 'settings',
        component: () => import('@/views/settings/TenantSettingsView.vue'),
        meta: { requireTenant: true },
      },

      // ── Account (tenant profile + platform billing) ──────────────────────
      {
        path: 'account',
        name: 'account',
        component: () => import('@/views/account/AccountView.vue'),
        meta: { requireTenant: true },
      },
      {
        path: 'account/billing/invoices/:id',
        name: 'account-invoice',
        component: () => import('@/views/account/AccountInvoiceView.vue'),
        meta: { requireTenant: true },
      },
    ],
  },

  // ── Customer Portal (no chrome, iframe-embeddable) ────────────────────────
  {
    path: '/portal',
    component: () => import('@/components/layout/PortalLayout.vue'),
    children: [
      {
        path: '',
        name: 'portal',
        component: () => import('@/views/portal/PortalMainView.vue'),
        meta: { requireRole: 'CUSTOMER' },
      },
    ],
  },

  // ── 404 ───────────────────────────────────────────────────────────────────
  {
    path: '/:pathMatch(.*)*',
    redirect: (_to) => {
      // Send SUPERADMINs to /admin; everyone else to /dashboard.
      const raw = localStorage.getItem('user')
      try {
        const u = raw ? JSON.parse(raw) : null
        if (u?.role === 'SUPERADMIN') return '/admin'
      } catch { /* ignore */ }
      return '/dashboard'
    },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach((to) => {
  const auth = useAuthStore()

  // Public routes always pass
  if (to.meta.public) return true

  // Must be authenticated
  if (!auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  // CUSTOMER with no tenant → must complete onboarding first
  if (auth.user?.role === 'CUSTOMER' && to.name !== 'onboarding' && to.name !== 'portal') {
    return { name: 'onboarding' }
  }

  // SUPERADMIN has no tenant of their own — /account is tenant-customer-only UI
  if (
    auth.isSuperAdmin &&
    (to.name === 'account' || to.name === 'account-invoice')
  ) {
    return { name: 'admin-overview' }
  }

  // Require SUPERADMIN
  if (to.meta.requireRole === 'SUPERADMIN' && !auth.isSuperAdmin) {
    return { name: 'dashboard' }
  }

  // Require CUSTOMER
  if (to.meta.requireRole === 'CUSTOMER' && auth.user?.role !== 'CUSTOMER') {
    return { name: 'dashboard' }
  }

  // Require tenant context — SUPERADMIN without a tenant must go to /admin,
  // not /dashboard (which itself has requireTenant and would loop).
  if (to.meta.requireTenant && !auth.hasTenantContext) {
    return { name: auth.isSuperAdmin ? 'admin-overview' : 'dashboard' }
  }

  return true
})

export default router
