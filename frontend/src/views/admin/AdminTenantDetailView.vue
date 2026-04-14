<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex items-center gap-4">
      <RouterLink to="/admin/tenants" class="text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 flex items-center gap-1">
        <ArrowLeftIcon class="h-4 w-4" />
        Tenants
      </RouterLink>
    </div>

    <div v-if="loading" class="text-sm text-gray-400 dark:text-gray-500">Loading tenant…</div>

    <div v-else-if="error" class="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
      {{ error }}
    </div>

    <template v-else-if="tenant">
      <!-- Title row -->
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-3">
          <h1 class="page-title">{{ tenant.name }}</h1>
          <StatusBadge :status="tenant.status" />
        </div>
        <p class="text-xs text-gray-400 dark:text-gray-500">Updated {{ formatDate(tenant.updatedAt) }}</p>
      </div>

      <!-- Stats grid -->
      <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Customers" :value="tenant.counts.customers" :icon="UsersIcon" icon-bg="bg-blue-50 dark:bg-blue-900/30" icon-color="text-blue-600 dark:text-blue-400" />
        <StatCard label="Members" :value="tenant.counts.members" :icon="UserGroupIcon" icon-bg="bg-indigo-50 dark:bg-indigo-900/30" icon-color="text-indigo-600 dark:text-indigo-400" />
        <StatCard
          label="Subscriptions"
          :value="tenant.counts.activeSubscriptions"
          :sub="`${tenant.counts.subscriptions} total`"
          :icon="ArrowPathIcon"
          icon-bg="bg-emerald-50 dark:bg-emerald-900/30"
          icon-color="text-emerald-600 dark:text-emerald-400"
        />
        <StatCard label="License Keys" :value="tenant.counts.licenseKeys" :icon="KeyIcon" icon-bg="bg-amber-50 dark:bg-amber-900/30" icon-color="text-amber-600 dark:text-amber-400" />
        <StatCard label="Products" :value="tenant.counts.products" :icon="CubeIcon" icon-bg="bg-purple-50 dark:bg-purple-900/30" icon-color="text-purple-600 dark:text-purple-400" />
        <StatCard label="Plans" :value="tenant.counts.plans" :icon="ClipboardDocumentListIcon" icon-bg="bg-sky-50 dark:bg-sky-900/30" icon-color="text-sky-600 dark:text-sky-400" />
        <StatCard label="Revenue" :value="formatCurrency(tenant.revenue)" :icon="CurrencyDollarIcon" icon-bg="bg-green-50 dark:bg-green-900/30" icon-color="text-green-600 dark:text-green-400" />
      </div>

      <!-- Two-column detail + members -->
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <!-- Profile card -->
        <div class="card p-6 space-y-4">
          <h2 class="text-base font-semibold text-gray-900 dark:text-white">Profile</h2>
          <dl class="space-y-3 text-sm">
            <div class="flex justify-between">
              <dt class="text-gray-500 dark:text-gray-400">Slug</dt>
              <dd class="font-mono text-gray-900 dark:text-white">{{ tenant.slug }}</dd>
            </div>
            <div v-if="tenant.customDomain" class="flex justify-between">
              <dt class="text-gray-500 dark:text-gray-400">Custom Domain</dt>
              <dd class="text-gray-900 dark:text-white">{{ tenant.customDomain }}</dd>
            </div>
            <div v-if="tenant.billingEmail" class="flex justify-between">
              <dt class="text-gray-500 dark:text-gray-400">Billing Email</dt>
              <dd class="text-gray-900 dark:text-white">{{ tenant.billingEmail }}</dd>
            </div>
            <div v-if="billingAddress" class="flex justify-between gap-4">
              <dt class="text-gray-500 dark:text-gray-400 shrink-0">Billing Address</dt>
              <dd class="text-gray-900 dark:text-white text-right">{{ billingAddress }}</dd>
            </div>
            <div v-if="tenant.taxId" class="flex justify-between">
              <dt class="text-gray-500 dark:text-gray-400">Tax ID</dt>
              <dd class="font-mono text-gray-900 dark:text-white">{{ tenant.taxId }}</dd>
            </div>
            <div v-if="tenant.stripeAccountId" class="flex justify-between">
              <dt class="text-gray-500 dark:text-gray-400">Stripe Account</dt>
              <dd class="font-mono text-gray-500 dark:text-gray-400 text-xs">{{ tenant.stripeAccountId }}</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-gray-500 dark:text-gray-400">Created</dt>
              <dd class="text-gray-900 dark:text-white">{{ formatDate(tenant.createdAt) }}</dd>
            </div>
          </dl>
        </div>

        <!-- Members table -->
        <div class="card p-6 space-y-4">
          <h2 class="text-base font-semibold text-gray-900 dark:text-white">Members ({{ tenant.members.length }})</h2>
          <div v-if="tenant.members.length === 0" class="text-sm text-gray-400 dark:text-gray-500">No members yet.</div>
          <table v-else class="w-full text-sm">
            <thead>
              <tr class="text-left text-xs text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-gray-700">
                <th class="pb-2 font-medium">User</th>
                <th class="pb-2 font-medium">Role</th>
                <th class="pb-2 font-medium">Joined</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-50 dark:divide-gray-700/50">
              <tr v-for="m in tenant.members" :key="m.id">
                <td class="py-2 pr-4">
                  <p class="font-medium text-gray-900 dark:text-white truncate max-w-[180px]">{{ m.user.displayName || m.user.email }}</p>
                  <p class="text-xs text-gray-400 dark:text-gray-500 truncate max-w-[180px]">{{ m.user.email }}</p>
                </td>
                <td class="py-2 pr-4">
                  <span class="inline-flex items-center rounded px-2 py-0.5 text-xs font-medium" :class="roleClass(m.role)">{{ m.role }}</span>
                </td>
                <td class="py-2 text-gray-500 dark:text-gray-400 whitespace-nowrap">{{ formatDate(m.joinedAt) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import {
  ArrowLeftIcon, UsersIcon, ArrowPathIcon, KeyIcon, CurrencyDollarIcon,
  CubeIcon, ClipboardDocumentListIcon,
} from '@heroicons/vue/24/outline'
import { UserGroupIcon } from '@heroicons/vue/24/outline'
import StatCard from '@/components/common/StatCard.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import { adminApi } from '@/api/admin.api'
import { useToast } from '@/composables/useToast'
import type { TenantDetail, PlatformRole } from '@/types'

const route = useRoute()
const toast = useToast()

const tenant = ref<TenantDetail | null>(null)
const loading = ref(true)
const error = ref('')

const billingAddress = computed(() => {
  if (!tenant.value) return ''
  const { billingAddress, billingCity, billingState, billingPostcode, billingCountry } = tenant.value
  return [billingAddress, billingCity, billingState, billingPostcode, billingCountry]
    .filter(Boolean)
    .join(', ')
})

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function formatCurrency(cents: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100)
}

function roleClass(role: PlatformRole) {
  const map: Record<PlatformRole, string> = {
    SUPERADMIN: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400',
    TENANT_ADMIN: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-400',
    TENANT_MEMBER: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
    CUSTOMER: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400',
  }
  return map[role] ?? map.TENANT_MEMBER
}

onMounted(async () => {
  try {
    const { data } = await adminApi.getTenantDetail(route.params.id as string)
    tenant.value = data
  } catch {
    error.value = 'Failed to load tenant details.'
    toast.error('Failed to load tenant details')
  } finally {
    loading.value = false
  }
})
</script>
