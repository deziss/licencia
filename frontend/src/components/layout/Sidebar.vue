<template>
  <div
    class="flex h-full flex-col bg-gray-900 text-white"
    :class="ui.sidebarOpen ? 'w-64' : 'w-16'"
  >
    <!-- Logo -->
    <div class="flex h-16 shrink-0 items-center gap-3 px-4 border-b border-gray-700">
      <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-600 font-bold text-sm">
        L
      </div>
      <span v-if="ui.sidebarOpen" class="font-semibold text-lg">Licencia</span>
    </div>

    <!-- Nav -->
    <nav class="flex-1 overflow-y-auto px-2 py-4 space-y-1">
      <!-- SUPERADMIN section -->
      <template v-if="auth.isSuperAdmin">
        <NavGroup v-if="ui.sidebarOpen" label="Platform" />
        <NavItem to="/admin" :icon="BuildingOfficeIcon" label="Overview" :collapsed="!ui.sidebarOpen" />
        <NavItem to="/admin/tenants" :icon="BuildingStorefrontIcon" label="Tenants" :collapsed="!ui.sidebarOpen" />
        <NavItem to="/admin/users" :icon="UsersIcon" label="Users" :collapsed="!ui.sidebarOpen" />
        <div class="my-2 border-t border-gray-700" />
      </template>

      <!-- Tenant section — only when user actually belongs to a tenant -->
      <template v-if="auth.hasTenantContext">
        <NavGroup v-if="ui.sidebarOpen" label="Workspace" />
        <NavItem to="/dashboard" :icon="HomeIcon" label="Dashboard" :collapsed="!ui.sidebarOpen" />
        <NavItem to="/products" :icon="CubeIcon" label="Products" :collapsed="!ui.sidebarOpen" />
        <NavItem to="/plans" :icon="RectangleStackIcon" label="Plans" :collapsed="!ui.sidebarOpen" />
        <NavItem to="/customers" :icon="UsersIcon" label="Customers" :collapsed="!ui.sidebarOpen" />
        <NavItem to="/subscriptions" :icon="ArrowPathIcon" label="Subscriptions" :collapsed="!ui.sidebarOpen" />
        <NavItem to="/licenses" :icon="KeyIcon" label="Licenses" :collapsed="!ui.sidebarOpen" />
        <div class="my-2 border-t border-gray-700" />
        <NavGroup v-if="ui.sidebarOpen" label="Monetization" />
        <NavItem to="/usage" :icon="ChartBarIcon" label="Usage" :collapsed="!ui.sidebarOpen" />
        <NavItem to="/billing" :icon="PresentationChartBarIcon" label="Billing" :collapsed="!ui.sidebarOpen" />
        <NavItem to="/invoices" :icon="DocumentTextIcon" label="Invoices" :collapsed="!ui.sidebarOpen" />
        <NavItem to="/payments" :icon="CreditCardIcon" label="Payments" :collapsed="!ui.sidebarOpen" />
        <div class="my-2 border-t border-gray-700" />
        <NavGroup v-if="ui.sidebarOpen" label="Developer" />
        <NavItem to="/webhooks" :icon="BoltIcon" label="Webhooks" :collapsed="!ui.sidebarOpen" />
        <NavItem to="/api-keys" :icon="CodeBracketIcon" label="API Keys" :collapsed="!ui.sidebarOpen" />
        <NavItem to="/audit" :icon="ClipboardDocumentListIcon" label="Audit Log" :collapsed="!ui.sidebarOpen" />
        <NavItem to="/settings" :icon="Cog6ToothIcon" label="Settings" :collapsed="!ui.sidebarOpen" />
      </template>
    </nav>

    <!-- User -->
    <div class="shrink-0 border-t border-gray-700 p-3 space-y-1">
      <!-- SUPERADMIN: no /account (they aren't a tenant customer) — show as non-interactive block -->
      <div
        v-if="auth.isSuperAdmin"
        class="flex items-center gap-3 rounded-lg p-2"
      >
        <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-medium uppercase">
          {{ userInitials }}
        </div>
        <div v-if="ui.sidebarOpen" class="flex-1 min-w-0">
          <p class="truncate text-sm font-medium">{{ auth.user?.name || auth.user?.email }}</p>
          <p class="truncate text-xs text-gray-400">{{ auth.user?.role }}</p>
        </div>
      </div>
      <!-- Tenant users: user info links to /account -->
      <RouterLink
        v-else
        to="/account"
        class="flex items-center gap-3 rounded-lg p-2 hover:bg-gray-800 transition-colors"
        :title="ui.sidebarOpen ? '' : 'Account'"
      >
        <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-medium uppercase">
          {{ userInitials }}
        </div>
        <div v-if="ui.sidebarOpen" class="flex-1 min-w-0">
          <p class="truncate text-sm font-medium">{{ auth.user?.name || auth.user?.email }}</p>
          <p class="truncate text-xs text-gray-400">{{ auth.user?.role }}</p>
        </div>
      </RouterLink>
      <button
        class="w-full flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs text-gray-400 hover:bg-gray-800 hover:text-white transition-colors"
        :class="ui.sidebarOpen ? 'justify-start' : 'justify-center px-2'"
        :title="ui.sidebarOpen ? '' : 'Sign out'"
        @click="handleLogout"
      >
        <ArrowRightOnRectangleIcon class="h-4 w-4 shrink-0" />
        <span v-if="ui.sidebarOpen">Sign out</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import {
  HomeIcon, CubeIcon, RectangleStackIcon, UsersIcon, ArrowPathIcon,
  KeyIcon, ChartBarIcon, DocumentTextIcon, CreditCardIcon, BoltIcon,
  CodeBracketIcon, ClipboardDocumentListIcon, Cog6ToothIcon,
  BuildingOfficeIcon, BuildingStorefrontIcon, ArrowRightOnRectangleIcon,
  PresentationChartBarIcon,
} from '@heroicons/vue/24/outline'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'
import NavItem from './NavItem.vue'
import NavGroup from './NavGroup.vue'

const auth = useAuthStore()
const ui = useUiStore()
const router = useRouter()

const userInitials = computed(() => {
  const name = auth.user?.name || auth.user?.email || '?'
  return name.slice(0, 2).toUpperCase()
})

async function handleLogout() {
  await auth.logout()
  router.push('/login')
}
</script>
