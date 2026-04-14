<template>
  <div class="space-y-6">
    <h1 class="page-title">Payments</h1>

    <DataTable
      :columns="columns"
      :rows="payments"
      :total="total"
      :page="page"
      :limit="20"
      :loading="loading"
      @page-change="onPage"
    >
      <template #header>
        <h2 class="text-base font-semibold text-gray-900 dark:text-white">Payment History</h2>
      </template>
      <template #default="{ row }">
        <td class="px-6 py-3 text-sm font-mono text-gray-500 dark:text-gray-400">{{ (row as Payment).invoice?.invoiceNumber }}</td>
        <td class="px-6 py-3 text-sm font-semibold text-gray-900 dark:text-white">{{ formatCurrency((row as Payment).amount) }}</td>
        <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ (row as Payment).gateway }}</td>
        <td class="px-6 py-3"><StatusBadge :status="(row as Payment).status" /></td>
        <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ (row as Payment).attemptCount }} attempt(s)</td>
        <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ formatDate((row as Payment).createdAt) }}</td>
      </template>
    </DataTable>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import DataTable from '@/components/common/DataTable.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import { billingApi } from '@/api/billing.api'
import type { Payment } from '@/types'

const columns = [
  { key: 'invoice', label: 'Invoice' },
  { key: 'amount', label: 'Amount' },
  { key: 'gateway', label: 'Gateway' },
  { key: 'status', label: 'Status' },
  { key: 'attempts', label: 'Attempts' },
  { key: 'createdAt', label: 'Date' },
]

const payments = ref<Payment[]>([])
const total = ref(0)
const page = ref(1)
const loading = ref(true)

function formatCurrency(v: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v / 100)
}
function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

async function load() {
  loading.value = true
  const { data } = await billingApi.listPayments({ page: page.value, limit: 20 })
  payments.value = data.data ?? []
  total.value = data.total ?? 0
  loading.value = false
}

function onPage(p: number) { page.value = p; load() }
onMounted(load)
</script>
