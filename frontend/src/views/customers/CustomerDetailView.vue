<template>
  <div class="space-y-6">
    <div class="flex items-center gap-3">
      <RouterLink to="/customers" class="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300">← Customers</RouterLink>
      <span class="text-gray-300 dark:text-gray-600">/</span>
      <h1 class="page-title">{{ customer?.name ?? 'Loading…' }}</h1>
    </div>

    <div v-if="loading" class="text-sm text-gray-400 dark:text-gray-500">Loading…</div>

    <template v-else-if="customer">
      <div class="card p-6 grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
        <div><p class="text-gray-500 dark:text-gray-400">Email</p><p class="font-medium">{{ customer.email }}</p></div>
        <div><p class="text-gray-500 dark:text-gray-400">External ID</p><p class="font-mono">{{ customer.externalId || '—' }}</p></div>
        <div><p class="text-gray-500 dark:text-gray-400">Joined</p><p>{{ formatDate(customer.createdAt) }}</p></div>
        <div class="flex items-end">
          <RouterLink :to="`/subscriptions?customerId=${customer.id}`" class="btn-primary text-sm">New Subscription</RouterLink>
        </div>
      </div>

      <div class="flex gap-1 border-b border-gray-200 dark:border-gray-700">
        <button
          v-for="t in tabs"
          :key="t"
          class="px-4 py-2 text-sm font-medium transition-colors border-b-2"
          :class="activeTab === t ? 'border-brand-600 text-brand-600' : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'"
          @click="activeTab = t; loadTab(t)"
        >
          {{ t }}
        </button>
      </div>

      <div v-if="activeTab === 'Subscriptions'">
        <div v-if="!subs.length" class="card p-8 text-center text-sm text-gray-400 dark:text-gray-500">No subscriptions.</div>
        <div v-else class="space-y-3">
          <div v-for="s in subs" :key="s.id" class="card p-4 flex items-center justify-between">
            <div>
              <p class="text-sm font-medium">{{ s.plan?.name }}</p>
              <p class="text-xs text-gray-500 dark:text-gray-400">{{ s.plan?.billingCycle }} · Renews {{ formatDate(s.currentPeriodEnd) }}</p>
            </div>
            <StatusBadge :status="s.status" />
          </div>
        </div>
      </div>

      <div v-if="activeTab === 'Licenses'">
        <div v-if="!licenses.length" class="card p-8 text-center text-sm text-gray-400 dark:text-gray-500">No licenses.</div>
        <div v-else class="space-y-3">
          <div v-for="l in licenses" :key="l.id" class="card p-4 flex items-center justify-between">
            <div>
              <p class="text-sm font-mono font-medium">{{ l.keyPrefix }}…</p>
              <p class="text-xs text-gray-500 dark:text-gray-400">{{ l.type }} · {{ l.activationCount }}/{{ l.maxActivations }} activations</p>
            </div>
            <StatusBadge :status="l.status" />
          </div>
        </div>
      </div>

      <div v-if="activeTab === 'Invoices'">
        <div v-if="!invoices.length" class="card p-8 text-center text-sm text-gray-400 dark:text-gray-500">No invoices.</div>
        <div v-else class="space-y-3">
          <div
            v-for="inv in invoices"
            :key="inv.id"
            class="card p-4 flex items-center justify-between cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50"
            @click="router.push(`/invoices/${inv.id}`)"
          >
            <div>
              <p class="text-sm font-mono font-medium">{{ inv.invoiceNumber }}</p>
              <p class="text-xs text-gray-500 dark:text-gray-400">{{ formatDate(inv.createdAt) }}</p>
            </div>
            <div class="flex items-center gap-3">
              <span class="text-sm font-semibold">{{ formatCurrency(inv.total) }}</span>
              <StatusBadge :status="inv.status" />
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import StatusBadge from '@/components/common/StatusBadge.vue'
import { customersApi } from '@/api/customers.api'
import { subscriptionsApi } from '@/api/subscriptions.api'
import { licensesApi } from '@/api/licenses.api'
import { billingApi } from '@/api/billing.api'
import type { Customer, Subscription, LicenseKey, Invoice } from '@/types'

const route = useRoute()
const router = useRouter()
const id = route.params.id as string

const customer = ref<Customer | null>(null)
const subs = ref<Subscription[]>([])
const licenses = ref<LicenseKey[]>([])
const invoices = ref<Invoice[]>([])
const loading = ref(true)
const tabs = ['Subscriptions', 'Licenses', 'Invoices']
const activeTab = ref('Subscriptions')

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
function formatCurrency(v: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v / 100)
}

async function loadTab(tab: string) {
  if (tab === 'Subscriptions' && !subs.value.length) {
    const { data } = await subscriptionsApi.list({ customerId: id, limit: 20 })
    subs.value = data.data ?? []
  }
  if (tab === 'Licenses' && !licenses.value.length) {
    const { data } = await licensesApi.list({ customerId: id, limit: 20 })
    licenses.value = data.data ?? []
  }
  if (tab === 'Invoices' && !invoices.value.length) {
    const { data } = await billingApi.listInvoices({ customerId: id, limit: 20 })
    invoices.value = data.data ?? []
  }
}

onMounted(async () => {
  const { data } = await customersApi.get(id)
  customer.value = data
  loading.value = false
  await loadTab('Subscriptions')
})
</script>
