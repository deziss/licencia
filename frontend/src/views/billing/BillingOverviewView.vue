<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="page-title">Billing Overview</h1>
      <div class="flex gap-3">
        <RouterLink to="/invoices" class="btn-secondary text-sm">View Invoices</RouterLink>
        <RouterLink to="/payments" class="btn-secondary text-sm">View Payments</RouterLink>
      </div>
    </div>

    <!-- KPI cards -->
    <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      <div class="card p-5">
        <div class="flex items-center gap-3">
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-900/30">
            <ArrowTrendingUpIcon class="h-5 w-5 text-blue-600" />
          </div>
          <div>
            <p class="text-xs text-gray-500 dark:text-gray-400 font-medium uppercase tracking-wide">MRR</p>
            <p class="text-xl font-bold text-gray-900 dark:text-white">{{ loading ? '…' : formatCurrency(analytics?.mrr ?? 0) }}</p>
          </div>
        </div>
      </div>

      <div class="card p-5">
        <div class="flex items-center gap-3">
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-green-50 dark:bg-green-900/30">
            <CurrencyDollarIcon class="h-5 w-5 text-green-600" />
          </div>
          <div>
            <p class="text-xs text-gray-500 dark:text-gray-400 font-medium uppercase tracking-wide">ARR</p>
            <p class="text-xl font-bold text-gray-900 dark:text-white">{{ loading ? '…' : formatCurrency(analytics?.arr ?? 0) }}</p>
          </div>
        </div>
      </div>

      <div class="card p-5">
        <div class="flex items-center gap-3">
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-purple-50 dark:bg-purple-900/30">
            <CalendarDaysIcon class="h-5 w-5 text-purple-600" />
          </div>
          <div>
            <p class="text-xs text-gray-500 dark:text-gray-400 font-medium uppercase tracking-wide">This Month</p>
            <p class="text-xl font-bold text-gray-900 dark:text-white">
              {{ loading ? '…' : formatCurrency(analytics?.thisMonthRevenue ?? 0) }}
            </p>
          </div>
        </div>
      </div>

      <div class="card p-5">
        <div class="flex items-center gap-3">
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-orange-50 dark:bg-orange-900/30">
            <BanknotesIcon class="h-5 w-5 text-orange-600" />
          </div>
          <div>
            <p class="text-xs text-gray-500 dark:text-gray-400 font-medium uppercase tracking-wide">Total Revenue</p>
            <p class="text-xl font-bold text-gray-900 dark:text-white">
              {{ loading ? '…' : formatCurrency(analytics?.totalRevenue ?? 0) }}
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- Invoice summary row -->
    <div class="grid grid-cols-1 gap-5 sm:grid-cols-3">
      <div class="card p-5">
        <p class="text-xs text-gray-500 dark:text-gray-400 font-medium uppercase tracking-wide">Active Subscriptions</p>
        <p class="mt-1 text-2xl font-bold text-gray-900 dark:text-white">{{ analytics?.activeSubscriptions ?? '—' }}</p>
      </div>

      <div class="card p-5">
        <p class="text-xs text-gray-500 dark:text-gray-400 font-medium uppercase tracking-wide">Open Invoices</p>
        <p class="mt-1 text-2xl font-bold text-gray-900 dark:text-white">{{ analytics?.openInvoicesCount ?? '—' }}</p>
        <p class="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          {{ formatCurrency(analytics?.openInvoicesTotal ?? 0) }} outstanding
        </p>
      </div>

      <RouterLink to="/invoices?status=OPEN" class="card p-5 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
        <p class="text-xs text-red-500 font-medium uppercase tracking-wide">Overdue Invoices</p>
        <p class="mt-1 text-2xl font-bold text-red-600">{{ analytics?.overdueInvoicesCount ?? '—' }}</p>
        <p class="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          {{ formatCurrency(analytics?.overdueInvoicesTotal ?? 0) }} overdue
        </p>
      </RouterLink>
    </div>

    <!-- Revenue chart -->
    <div class="card p-6">
      <h2 class="text-base font-semibold text-gray-900 dark:text-white mb-4">Revenue — Last 6 Months</h2>
      <div v-if="loading" class="flex h-48 items-center justify-center text-sm text-gray-400 dark:text-gray-500">Loading…</div>
      <div v-else-if="!analytics?.revenueByMonth?.length" class="flex h-48 items-center justify-center text-sm text-gray-400 dark:text-gray-500">
        No revenue data yet.
      </div>
      <div v-else class="h-64">
        <Bar :data="chartData" :options="chartOptions" />
      </div>
    </div>

    <!-- Recent open invoices -->
    <div class="card overflow-hidden">
      <div class="flex items-center justify-between border-b border-gray-100 dark:border-gray-700 px-6 py-4">
        <h2 class="text-base font-semibold text-gray-900 dark:text-white">Open Invoices</h2>
        <RouterLink to="/invoices" class="text-sm text-brand-600 hover:underline">View all</RouterLink>
      </div>
      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-gray-100 dark:divide-gray-700">
          <thead class="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">#</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Customer</th>
              <th class="px-6 py-3 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Amount Due</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Due Date</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-700 bg-white dark:bg-gray-800">
            <tr v-if="loadingInvoices">
              <td colspan="5" class="px-6 py-8 text-center text-sm text-gray-400 dark:text-gray-500">Loading…</td>
            </tr>
            <tr v-else-if="!openInvoices.length">
              <td colspan="5" class="px-6 py-8 text-center text-sm text-gray-400 dark:text-gray-500">No open invoices.</td>
            </tr>
            <tr
              v-for="inv in openInvoices"
              :key="inv.id"
              class="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50"
              @click="router.push(`/invoices/${inv.id}`)"
            >
              <td class="px-6 py-3 text-sm font-mono text-gray-900 dark:text-white">{{ inv.invoiceNumber }}</td>
              <td class="px-6 py-3 text-sm text-gray-600 dark:text-gray-400">{{ inv.customer?.email }}</td>
              <td class="px-6 py-3 text-sm font-medium text-right"
                :class="isOverdue(inv) ? 'text-red-600' : 'text-gray-900 dark:text-white'">
                {{ formatCurrency(inv.amountDue) }}
              </td>
              <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">
                {{ inv.dueDate ? formatDate(inv.dueDate) : '—' }}
              </td>
              <td class="px-6 py-3">
                <StatusBadge :status="isOverdue(inv) ? 'OVERDUE' : inv.status" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowTrendingUpIcon, CurrencyDollarIcon, CalendarDaysIcon, BanknotesIcon,
} from '@heroicons/vue/24/outline'
import { Bar } from 'vue-chartjs'
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement,
  Title, Tooltip, Legend,
} from 'chart.js'
import StatusBadge from '@/components/common/StatusBadge.vue'
import { billingApi } from '@/api/billing.api'
import type { BillingAnalytics, Invoice } from '@/types'

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend)

const router = useRouter()

const analytics = ref<BillingAnalytics | null>(null)
const openInvoices = ref<Invoice[]>([])
const loading = ref(true)
const loadingInvoices = ref(true)

function formatCurrency(v: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v / 100)
}
function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
function isOverdue(inv: Invoice) {
  return inv.dueDate ? new Date(inv.dueDate) < new Date() : false
}

const chartData = computed(() => ({
  labels: analytics.value?.revenueByMonth.map(r => r.month) ?? [],
  datasets: [
    {
      label: 'Revenue',
      data: analytics.value?.revenueByMonth.map(r => r.amount / 100) ?? [],
      backgroundColor: 'rgba(99, 102, 241, 0.7)',
      borderRadius: 4,
    },
  ],
}))

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      callbacks: {
        label: (ctx: any) =>
          new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(ctx.parsed.y),
      },
    },
  },
  scales: {
    y: {
      beginAtZero: true,
      ticks: {
        callback: (v: string | number) =>
          new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact' }).format(Number(v)),
      },
    },
  },
}

onMounted(async () => {
  const [analyticsRes, invoicesRes] = await Promise.allSettled([
    billingApi.getAnalytics(),
    billingApi.listInvoices({ status: 'OPEN', limit: 10 }),
  ])

  if (analyticsRes.status === 'fulfilled') analytics.value = analyticsRes.value.data
  loading.value = false

  if (invoicesRes.status === 'fulfilled') openInvoices.value = invoicesRes.value.data.data ?? []
  loadingInvoices.value = false
})
</script>
