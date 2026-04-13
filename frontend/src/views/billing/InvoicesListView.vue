<template>
  <div class="space-y-6">
    <h1 class="page-title">Invoices</h1>

    <DataTable
      :columns="columns"
      :rows="invoices"
      :total="total"
      :page="page"
      :limit="20"
      :loading="loading"
      clickable
      @page-change="onPage"
      @row-click="(r) => router.push(`/invoices/${(r as Invoice).id}`)"
    >
      <template #header>
        <h2 class="text-base font-semibold text-gray-900">All Invoices</h2>
      </template>
      <template #default="{ row }">
        <td class="px-6 py-3 text-sm font-mono text-gray-900">{{ (row as Invoice).invoiceNumber }}</td>
        <td class="px-6 py-3 text-sm text-gray-600">{{ (row as Invoice).customer?.email }}</td>
        <td class="px-6 py-3 text-sm font-semibold text-gray-900">{{ formatCurrency((row as Invoice).total) }}</td>
        <td class="px-6 py-3"><StatusBadge :status="(row as Invoice).status" /></td>
        <td class="px-6 py-3 text-sm text-gray-500">{{ formatDate((row as Invoice).createdAt) }}</td>
      </template>
    </DataTable>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import DataTable from '@/components/common/DataTable.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import { billingApi } from '@/api/billing.api'
import type { Invoice } from '@/types'

const router = useRouter()
const columns = [
  { key: 'invoiceNumber', label: '#' },
  { key: 'customer', label: 'Customer' },
  { key: 'total', label: 'Total' },
  { key: 'status', label: 'Status' },
  { key: 'createdAt', label: 'Date' },
]

const invoices = ref<Invoice[]>([])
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
  const { data } = await billingApi.listInvoices({ page: page.value, limit: 20 })
  invoices.value = data.data ?? []
  total.value = data.total ?? 0
  loading.value = false
}

function onPage(p: number) { page.value = p; load() }
onMounted(load)
</script>
