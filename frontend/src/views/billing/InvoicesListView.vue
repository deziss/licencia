<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="page-title">Invoices</h1>
      <RouterLink to="/billing" class="text-sm text-brand-600 hover:underline">Billing Overview</RouterLink>
    </div>

    <!-- Status filter tabs -->
    <div class="border-b border-gray-200 dark:border-gray-700">
      <nav class="-mb-px flex gap-4">
        <button
          v-for="tab in tabs"
          :key="tab.value"
          class="shrink-0 border-b-2 pb-3 text-sm font-medium transition-colors"
          :class="
            activeStatus === tab.value
              ? 'border-brand-600 text-brand-600'
              : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600'
          "
          @click="setStatus(tab.value)"
        >
          {{ tab.label }}
        </button>
      </nav>
    </div>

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
        <h2 class="text-base font-semibold text-gray-900 dark:text-white">
          {{ activeTab?.label ?? 'All' }} Invoices
          <span v-if="!loading" class="ml-1 text-sm font-normal text-gray-400 dark:text-gray-500">({{ total }})</span>
        </h2>
      </template>
      <template #default="{ row }">
        <td class="px-6 py-3 text-sm font-mono text-gray-900 dark:text-white">{{ (row as Invoice).invoiceNumber }}</td>
        <td class="px-6 py-3 text-sm text-gray-600 dark:text-gray-400">{{ (row as Invoice).customer?.email }}</td>
        <td class="px-6 py-3 text-sm font-semibold text-gray-900 dark:text-white">{{ formatCurrency((row as Invoice).total) }}</td>
        <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ formatCurrency((row as Invoice).amountDue) }} due</td>
        <td class="px-6 py-3"><StatusBadge :status="(row as Invoice).status" /></td>
        <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">
          {{ (row as Invoice).dueDate ? formatDate((row as Invoice).dueDate!) : '—' }}
        </td>
        <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ formatDate((row as Invoice).createdAt) }}</td>
      </template>
    </DataTable>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import DataTable from '@/components/common/DataTable.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import { billingApi } from '@/api/billing.api'
import type { Invoice } from '@/types'

const router = useRouter()

const tabs = [
  { label: 'All',      value: '' },
  { label: 'Open',     value: 'OPEN' },
  { label: 'Paid',     value: 'PAID' },
  { label: 'Overdue',  value: 'OVERDUE' },
  { label: 'Draft',    value: 'DRAFT' },
  { label: 'Void',     value: 'VOID' },
]

const columns = [
  { key: 'invoiceNumber', label: '#' },
  { key: 'customer',      label: 'Customer' },
  { key: 'total',         label: 'Total' },
  { key: 'amountDue',     label: 'Due' },
  { key: 'status',        label: 'Status' },
  { key: 'dueDate',       label: 'Due Date' },
  { key: 'createdAt',     label: 'Created' },
]

const invoices = ref<Invoice[]>([])
const total = ref(0)
const page = ref(1)
const loading = ref(true)
const activeStatus = ref('')

const activeTab = computed(() => tabs.find(t => t.value === activeStatus.value && t.value !== ''))

function formatCurrency(v: number | undefined) {
  if (v == null) return '—'
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v / 100)
}
function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

async function load() {
  loading.value = true
  const params: Record<string, unknown> = { page: page.value, limit: 20 }
  if (activeStatus.value) params.status = activeStatus.value
  const { data } = await billingApi.listInvoices(params)
  invoices.value = data.data ?? []
  total.value = data.total ?? 0
  loading.value = false
}

function setStatus(status: string) {
  activeStatus.value = status
  page.value = 1
  load()
}

function onPage(p: number) { page.value = p; load() }
onMounted(load)
</script>
