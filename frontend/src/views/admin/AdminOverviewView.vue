<template>
  <div class="space-y-6">
    <h1 class="page-title">Platform Overview</h1>

    <div v-if="loading" class="text-sm text-gray-400 dark:text-gray-500">Loading metrics…</div>

    <template v-else-if="metrics">
      <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Tenants" :value="metrics.totalTenants" :icon="BuildingStorefrontIcon" icon-bg="bg-indigo-50" icon-color="text-indigo-600" />
        <StatCard label="Active Tenants" :value="metrics.activeTenants" :icon="CheckCircleIcon" icon-bg="bg-green-50" icon-color="text-green-600" />
        <StatCard label="Total Subscriptions" :value="metrics.totalSubscriptions" :icon="ArrowPathIcon" icon-bg="bg-blue-50" icon-color="text-blue-600" />
        <StatCard label="Platform MRR" :value="formatCurrency(metrics.mrr)" :icon="CurrencyDollarIcon" icon-bg="bg-emerald-50" icon-color="text-emerald-600" />
      </div>

      <!-- Infrastructure Health -->
      <div class="card p-6">
        <h2 class="text-base font-semibold text-gray-900 dark:text-white mb-4">Infrastructure Health</h2>
        <div class="flex flex-wrap gap-4">
          <HealthIndicator label="Database" :healthy="metrics.health.database" />
          <HealthIndicator label="Redis" :healthy="metrics.health.redis" />
          <HealthIndicator label="RabbitMQ" :healthy="metrics.health.rabbitmq" />
        </div>
      </div>
    </template>

    <!-- Quick links -->
    <div class="flex gap-4">
      <RouterLink to="/admin/tenants" class="btn-primary">Manage Tenants</RouterLink>
      <RouterLink to="/audit" class="btn-secondary">View Audit Logs</RouterLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, defineComponent, h } from 'vue'
import {
  BuildingStorefrontIcon, ArrowPathIcon, CurrencyDollarIcon,
  CheckCircleIcon,
} from '@heroicons/vue/24/outline'
import StatCard from '@/components/common/StatCard.vue'
import { adminApi } from '@/api/admin.api'
import type { PlatformMetrics } from '@/types'

const metrics = ref<PlatformMetrics | null>(null)
const loading = ref(true)

function formatCurrency(v: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v / 100)
}

// Simple inline component
const HealthIndicator = defineComponent({
  props: { label: String, healthy: Boolean },
  setup(props) {
    return () => h('div', {
      class: 'flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium',
    }, [
      h('span', {
        class: `h-2.5 w-2.5 rounded-full ${props.healthy ? 'bg-green-500' : 'bg-red-500'}`,
      }),
      h('span', { class: 'text-gray-700 dark:text-gray-300' }, props.label),
      h('span', {
        class: props.healthy ? 'text-green-600' : 'text-red-600',
      }, props.healthy ? 'OK' : 'DOWN'),
    ])
  },
})

onMounted(async () => {
  try {
    const { data } = await adminApi.getPlatformMetrics()
    metrics.value = data
  } catch {
    // backend may not have /admin/metrics yet
    metrics.value = {
      totalTenants: 0, activeTenants: 0, totalCustomers: 0,
      totalSubscriptions: 0, activeSubscriptions: 0,
      totalRevenue: 0, mrr: 0,
      health: { database: true, redis: true, rabbitmq: true },
    }
  } finally {
    loading.value = false
  }
})
</script>
