<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="page-title">Usage</h1>
      <button class="btn-secondary" @click="exportCsv">Export CSV</button>
    </div>

    <!-- Summary cards -->
    <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      <div v-for="s in summary" :key="s.featureId" class="card p-5">
        <p class="text-sm font-medium text-gray-500 dark:text-gray-400">{{ s.featureName }}</p>
        <p class="mt-2 text-3xl font-bold text-gray-900 dark:text-white">{{ s.totalQuantity.toLocaleString() }}</p>
        <p class="mt-1 text-xs text-gray-400 dark:text-gray-500 font-mono">{{ s.featureKey }}</p>
      </div>
      <div v-if="!summary.length" class="col-span-4 card p-8 text-center text-sm text-gray-400 dark:text-gray-500">
        No usage data yet.
      </div>
    </div>

    <!-- Aggregates table -->
    <div class="card overflow-hidden">
      <div class="flex items-center justify-between border-b border-gray-100 dark:border-gray-700 px-6 py-4">
        <h2 class="text-base font-semibold">Usage Aggregates</h2>
        <div class="flex items-center gap-3">
          <select v-model="selectedPeriod" class="input text-sm py-1" @change="loadAggregates">
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </select>
        </div>
      </div>
      <table class="min-w-full divide-y divide-gray-100 dark:divide-gray-700">
        <thead class="bg-gray-50 dark:bg-gray-700/50">
          <tr>
            <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Customer</th>
            <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Feature</th>
            <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Period</th>
            <th class="px-6 py-3 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Quantity</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100 dark:divide-gray-700 bg-white dark:bg-gray-800">
          <tr v-if="loadingAgg">
            <td colspan="4" class="px-6 py-8 text-center text-sm text-gray-400 dark:text-gray-500">Loading…</td>
          </tr>
          <tr v-else-if="!aggregates.length">
            <td colspan="4" class="px-6 py-8 text-center text-sm text-gray-400 dark:text-gray-500">No usage aggregates in this period.</td>
          </tr>
          <tr v-for="a in aggregates" :key="a.id" class="hover:bg-gray-50 dark:hover:bg-gray-700/50">
            <td class="px-6 py-3 text-sm text-gray-700 dark:text-gray-300">{{ a.customer?.email ?? '—' }}</td>
            <td class="px-6 py-3 text-sm font-mono text-gray-600 dark:text-gray-400">{{ a.feature?.key ?? a.featureId }}</td>
            <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ formatDate(a.periodStart) }} – {{ formatDate(a.periodEnd) }}</td>
            <td class="px-6 py-3 text-sm font-semibold text-right">{{ a.totalQuantity.toLocaleString() }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { usageApi } from '@/api/usage.api'
import { useToast } from '@/composables/useToast'
import type { UsageSummary, UsageAggregate } from '@/types'

const toast = useToast()
const summary = ref<UsageSummary[]>([])
const aggregates = ref<UsageAggregate[]>([])
const loadingAgg = ref(true)
const selectedPeriod = ref('30')

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function getPeriodDates() {
  const end = new Date()
  const start = new Date()
  start.setDate(start.getDate() - parseInt(selectedPeriod.value))
  return {
    periodStart: start.toISOString(),
    periodEnd: end.toISOString(),
  }
}

async function loadAggregates() {
  loadingAgg.value = true
  try {
    const { data } = await usageApi.getAggregates(getPeriodDates())
    aggregates.value = Array.isArray(data) ? data : []
  } catch {
    aggregates.value = []
  } finally {
    loadingAgg.value = false
  }
}

async function exportCsv() {
  try {
    const response = await usageApi.exportEvents({ ...getPeriodDates(), format: 'csv' })
    const url = URL.createObjectURL(response.data as Blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `usage-export-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  } catch {
    toast.error('Export failed')
  }
}

onMounted(async () => {
  const [sum] = await Promise.allSettled([usageApi.getSummary(getPeriodDates())])
  if (sum.status === 'fulfilled') summary.value = Array.isArray(sum.value.data) ? sum.value.data : []
  await loadAggregates()
})
</script>
