<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="page-title">Dashboard</h1>
      <div class="flex gap-3">
        <RouterLink to="/customers/new" class="btn-secondary text-sm">New Customer</RouterLink>
        <RouterLink to="/licenses" class="btn-primary text-sm">Generate License</RouterLink>
      </div>
    </div>

    <!-- KPI row -->
    <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        label="Active Subscriptions"
        :value="stats.activeSubscriptions"
        :icon="ArrowPathIcon"
        icon-bg="bg-blue-50"
        icon-color="text-blue-600"
      />
      <StatCard
        label="Monthly Revenue"
        :value="formatCurrency(stats.mrr)"
        :icon="CurrencyDollarIcon"
        icon-bg="bg-green-50"
        icon-color="text-green-600"
      />
      <StatCard
        label="License Keys"
        :value="stats.totalLicenses"
        :icon="KeyIcon"
        icon-bg="bg-purple-50"
        icon-color="text-purple-600"
      />
      <StatCard
        label="Customers"
        :value="stats.totalCustomers"
        :icon="UsersIcon"
        icon-bg="bg-orange-50"
        icon-color="text-orange-600"
      />
    </div>

    <!-- Recent invoices -->
    <div class="card">
      <div class="flex items-center justify-between border-b border-gray-100 dark:border-gray-700 px-6 py-4">
        <h2 class="text-base font-semibold text-gray-900 dark:text-white">Recent Invoices</h2>
        <RouterLink to="/invoices" class="text-sm text-brand-600 hover:underline">View all</RouterLink>
      </div>
      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-gray-100 dark:divide-gray-700">
          <thead class="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">#</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Customer</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Amount</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Status</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Date</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-700 bg-white dark:bg-gray-800">
            <tr v-if="loadingInvoices">
              <td colspan="5" class="px-6 py-8 text-center text-sm text-gray-400 dark:text-gray-500">Loading…</td>
            </tr>
            <tr v-else-if="!recentInvoices.length">
              <td colspan="5" class="px-6 py-8 text-center text-sm text-gray-400 dark:text-gray-500">No invoices yet.</td>
            </tr>
            <tr
              v-for="inv in recentInvoices"
              :key="inv.id"
              class="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50"
              @click="router.push(`/invoices/${inv.id}`)"
            >
              <td class="px-6 py-3 text-sm font-mono text-gray-900 dark:text-white">{{ inv.invoiceNumber }}</td>
              <td class="px-6 py-3 text-sm text-gray-600 dark:text-gray-400">{{ inv.customer?.email }}</td>
              <td class="px-6 py-3 text-sm font-medium text-gray-900 dark:text-white">{{ formatCurrency(inv.total) }}</td>
              <td class="px-6 py-3"><StatusBadge :status="inv.status" /></td>
              <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ formatDate(inv.createdAt) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowPathIcon, KeyIcon, UsersIcon, CurrencyDollarIcon } from '@heroicons/vue/24/outline'
import StatCard from '@/components/common/StatCard.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import { billingApi } from '@/api/billing.api'
import { customersApi } from '@/api/customers.api'
import { subscriptionsApi } from '@/api/subscriptions.api'
import { licensesApi } from '@/api/licenses.api'
import type { Invoice } from '@/types'

const router = useRouter()

const stats = ref({ activeSubscriptions: 0, mrr: 0, totalLicenses: 0, totalCustomers: 0 })
const recentInvoices = ref<Invoice[]>([])
const loadingInvoices = ref(true)

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount / 100)
}
function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

onMounted(async () => {
  const [invoicesRes, customersRes, subsRes, licensesRes] = await Promise.allSettled([
    billingApi.listInvoices({ limit: 5 }),
    customersApi.list({ limit: 1 }),
    subscriptionsApi.list({ status: 'ACTIVE', limit: 1 }),
    licensesApi.list({ limit: 1 }),
  ])

  if (invoicesRes.status === 'fulfilled') {
    recentInvoices.value = invoicesRes.value.data.data ?? []
    loadingInvoices.value = false
  }
  if (customersRes.status === 'fulfilled') stats.value.totalCustomers = customersRes.value.data.total
  if (subsRes.status === 'fulfilled') stats.value.activeSubscriptions = subsRes.value.data.total
  if (licensesRes.status === 'fulfilled') stats.value.totalLicenses = licensesRes.value.data.total
})
</script>
