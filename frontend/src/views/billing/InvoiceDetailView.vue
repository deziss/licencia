<template>
  <div class="space-y-6">
    <div class="flex items-center gap-3">
      <RouterLink to="/invoices" class="text-sm text-gray-500 hover:text-gray-700">← Invoices</RouterLink>
      <span class="text-gray-300">/</span>
      <h1 class="page-title font-mono">{{ invoice?.invoiceNumber ?? 'Loading…' }}</h1>
      <StatusBadge v-if="invoice" :status="invoice.status" />
    </div>

    <div v-if="loading" class="text-sm text-gray-400">Loading…</div>

    <template v-else-if="invoice">
      <!-- Header -->
      <div class="card p-6 grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
        <div><p class="text-gray-500">Customer</p><p class="font-medium">{{ invoice.customer?.email }}</p></div>
        <div><p class="text-gray-500">Subtotal</p><p class="font-medium">{{ formatCurrency(invoice.subtotal) }}</p></div>
        <div><p class="text-gray-500">Tax</p><p>{{ formatCurrency(invoice.tax) }}</p></div>
        <div><p class="text-gray-500">Total</p><p class="font-bold text-lg">{{ formatCurrency(invoice.total) }}</p></div>
        <div><p class="text-gray-500">Due Date</p><p>{{ invoice.dueDate ? formatDate(invoice.dueDate) : '—' }}</p></div>
        <div><p class="text-gray-500">Paid At</p><p>{{ invoice.paidAt ? formatDate(invoice.paidAt) : '—' }}</p></div>
      </div>

      <!-- Actions -->
      <div class="flex gap-3">
        <button
          v-if="invoice.status === 'DRAFT'"
          class="btn-primary"
          @click="handleFinalize"
        >
          Finalize Invoice
        </button>
        <button
          v-if="['DRAFT', 'OPEN'].includes(invoice.status)"
          class="btn-danger"
          @click="handleVoid"
        >
          Void Invoice
        </button>
      </div>

      <!-- Line Items -->
      <div class="card overflow-hidden">
        <div class="border-b border-gray-100 px-6 py-4">
          <h2 class="text-base font-semibold">Line Items</h2>
        </div>
        <table class="min-w-full divide-y divide-gray-100">
          <thead class="bg-gray-50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500">Description</th>
              <th class="px-6 py-3 text-right text-xs font-semibold uppercase text-gray-500">Qty</th>
              <th class="px-6 py-3 text-right text-xs font-semibold uppercase text-gray-500">Unit Price</th>
              <th class="px-6 py-3 text-right text-xs font-semibold uppercase text-gray-500">Amount</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 bg-white">
            <tr v-if="!invoice.lineItems?.length">
              <td colspan="4" class="px-6 py-8 text-center text-sm text-gray-400">No line items.</td>
            </tr>
            <tr v-for="item in invoice.lineItems" :key="item.id">
              <td class="px-6 py-3 text-sm text-gray-700">{{ item.description }}</td>
              <td class="px-6 py-3 text-sm text-right text-gray-600">{{ item.quantity }}</td>
              <td class="px-6 py-3 text-sm text-right text-gray-600">{{ formatCurrency(item.unitPrice) }}</td>
              <td class="px-6 py-3 text-sm font-medium text-right">{{ formatCurrency(item.amount) }}</td>
            </tr>
          </tbody>
          <tfoot class="bg-gray-50">
            <tr>
              <td colspan="3" class="px-6 py-3 text-sm font-semibold text-right text-gray-700">Total</td>
              <td class="px-6 py-3 text-sm font-bold text-right">{{ formatCurrency(invoice.total) }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import StatusBadge from '@/components/common/StatusBadge.vue'
import { billingApi } from '@/api/billing.api'
import { useToast } from '@/composables/useToast'
import type { Invoice } from '@/types'

const route = useRoute()
const toast = useToast()
const id = route.params.id as string

const invoice = ref<Invoice | null>(null)
const loading = ref(true)

function formatCurrency(v: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v / 100)
}
function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

async function handleFinalize() {
  await billingApi.finalizeInvoice(id)
  toast.success('Invoice finalized')
  const { data } = await billingApi.getInvoice(id)
  invoice.value = data
}

async function handleVoid() {
  await billingApi.voidInvoice(id)
  toast.success('Invoice voided')
  const { data } = await billingApi.getInvoice(id)
  invoice.value = data
}

onMounted(async () => {
  const { data } = await billingApi.getInvoice(id)
  invoice.value = data
  loading.value = false
})
</script>
