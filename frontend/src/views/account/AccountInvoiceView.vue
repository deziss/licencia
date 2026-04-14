<template>
  <div class="space-y-6">
    <div class="flex items-center gap-3">
      <RouterLink to="/account" class="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300">← Account</RouterLink>
      <span class="text-gray-300 dark:text-gray-600">/</span>
      <h1 class="page-title font-mono">{{ invoice?.invoiceNumber ?? 'Invoice' }}</h1>
      <StatusBadge v-if="invoice" :status="invoice.status" />
    </div>

    <div v-if="loading" class="text-sm text-gray-400 dark:text-gray-500">Loading…</div>

    <template v-else-if="invoice">
      <!-- Summary -->
      <div class="card p-6 grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
        <div>
          <p class="text-gray-500 dark:text-gray-400">Issued</p>
          <p class="font-medium text-gray-900 dark:text-white">{{ formatDate(invoice.createdAt) }}</p>
        </div>
        <div>
          <p class="text-gray-500 dark:text-gray-400">Due</p>
          <p class="font-medium text-gray-900 dark:text-white">{{ invoice.dueDate ? formatDate(invoice.dueDate) : '—' }}</p>
        </div>
        <div>
          <p class="text-gray-500 dark:text-gray-400">Period</p>
          <p class="font-medium text-gray-900 dark:text-white">
            {{ invoice.billingPeriodStart ? formatDate(invoice.billingPeriodStart) : '—' }} –
            {{ invoice.billingPeriodEnd ? formatDate(invoice.billingPeriodEnd) : '—' }}
          </p>
        </div>
        <div>
          <p class="text-gray-500 dark:text-gray-400">Total</p>
          <p class="font-medium text-lg text-gray-900 dark:text-white">
            {{ formatCurrency(Number(invoice.totalAmount ?? invoice.total ?? 0)) }}
          </p>
        </div>
      </div>

      <!-- Line items -->
      <div class="card overflow-hidden">
        <div class="border-b border-gray-100 dark:border-gray-700 px-6 py-4">
          <h2 class="text-base font-semibold text-gray-900 dark:text-white">Line items</h2>
        </div>
        <table class="min-w-full divide-y divide-gray-100 dark:divide-gray-700">
          <thead class="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Description</th>
              <th class="px-6 py-3 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Qty</th>
              <th class="px-6 py-3 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Unit</th>
              <th class="px-6 py-3 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Amount</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-700 bg-white dark:bg-gray-800">
            <tr v-if="!invoice.lineItems?.length">
              <td colspan="4" class="px-6 py-8 text-center text-sm text-gray-400 dark:text-gray-500">No line items.</td>
            </tr>
            <tr v-for="li in invoice.lineItems" :key="li.id">
              <td class="px-6 py-3 text-sm text-gray-700 dark:text-gray-300">{{ li.description }}</td>
              <td class="px-6 py-3 text-sm text-right text-gray-600 dark:text-gray-400">{{ li.quantity }}</td>
              <td class="px-6 py-3 text-sm text-right text-gray-600 dark:text-gray-400">{{ formatCurrency(Number(li.unitPrice)) }}</td>
              <td class="px-6 py-3 text-sm text-right font-medium text-gray-900 dark:text-white">{{ formatCurrency(Number(li.amount)) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Payments -->
      <div v-if="invoice.payments?.length" class="card overflow-hidden">
        <div class="border-b border-gray-100 dark:border-gray-700 px-6 py-4">
          <h2 class="text-base font-semibold text-gray-900 dark:text-white">Payments</h2>
        </div>
        <table class="min-w-full divide-y divide-gray-100 dark:divide-gray-700">
          <thead class="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Date</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Status</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Gateway</th>
              <th class="px-6 py-3 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Amount</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-700 bg-white dark:bg-gray-800">
            <tr v-for="p in invoice.payments" :key="p.id">
              <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ formatDate(p.createdAt) }}</td>
              <td class="px-6 py-3"><StatusBadge :status="p.status" /></td>
              <td class="px-6 py-3 text-sm text-gray-600 dark:text-gray-400">{{ p.gateway }}</td>
              <td class="px-6 py-3 text-sm text-right font-medium text-gray-900 dark:text-white">{{ formatCurrency(Number(p.amount)) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import StatusBadge from '@/components/common/StatusBadge.vue'
import { accountApi } from '@/api/account.api'
import { useToast } from '@/composables/useToast'
import type { Invoice, InvoiceLineItem, Payment } from '@/types'

const route = useRoute()
const toast = useToast()
const id = route.params.id as string

const invoice = ref<(Invoice & { lineItems: InvoiceLineItem[]; payments: Payment[] }) | null>(null)
const loading = ref(true)

function formatCurrency(v: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v)
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

onMounted(async () => {
  try {
    const { data } = await accountApi.getInvoice(id)
    invoice.value = data
  } catch {
    toast.error('Could not load invoice')
  } finally {
    loading.value = false
  }
})
</script>
