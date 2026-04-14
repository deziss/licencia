<template>
  <div class="space-y-6">
    <h1 class="page-title">Audit Logs</h1>

    <DataTable
      :columns="columns"
      :rows="logs"
      :total="total"
      :page="page"
      :limit="20"
      :loading="loading"
      searchable
      @search="onSearch"
      @page-change="onPage"
    >
      <template #header>
        <h2 class="text-base font-semibold text-gray-900 dark:text-white">Audit Trail</h2>
      </template>
      <template #default="{ row }">
        <td class="px-6 py-3 text-sm font-mono text-gray-700 dark:text-gray-300">{{ (row as AuditLog).action }}</td>
        <td class="px-6 py-3 text-sm text-gray-600 dark:text-gray-400">{{ (row as AuditLog).resource }}</td>
        <td class="px-6 py-3 text-sm font-mono text-gray-500 dark:text-gray-400">{{ (row as AuditLog).resourceId?.slice(0, 8) ?? '—' }}</td>
        <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ (row as AuditLog).user?.email ?? '—' }}</td>
        <td class="px-6 py-3 text-sm text-gray-400 dark:text-gray-500">{{ (row as AuditLog).ipAddress ?? '—' }}</td>
        <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ formatDate((row as AuditLog).createdAt) }}</td>
      </template>
    </DataTable>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import DataTable from '@/components/common/DataTable.vue'
import { adminApi } from '@/api/admin.api'
import type { AuditLog } from '@/types'

const columns = [
  { key: 'action', label: 'Action' },
  { key: 'resource', label: 'Resource' },
  { key: 'resourceId', label: 'ID' },
  { key: 'user', label: 'Actor' },
  { key: 'ip', label: 'IP' },
  { key: 'createdAt', label: 'Time' },
]

const logs = ref<AuditLog[]>([])
const total = ref(0)
const page = ref(1)
const loading = ref(true)
const search = ref('')

function formatDate(d: string) {
  return new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

async function load() {
  loading.value = true
  try {
    const { data } = await adminApi.listAuditLogs({ page: page.value, limit: 20, action: search.value || undefined })
    logs.value = data.data ?? []
    total.value = data.total ?? 0
  } catch {
    logs.value = []
  }
  loading.value = false
}

function onSearch(q: string) { search.value = q; page.value = 1; load() }
function onPage(p: number) { page.value = p; load() }
onMounted(load)
</script>
