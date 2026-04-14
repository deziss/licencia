<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="page-title">Subscriptions</h1>
      <button class="btn-primary" @click="showCreate = true">+ New Subscription</button>
    </div>

    <DataTable
      :columns="columns"
      :rows="subscriptions"
      :total="total"
      :page="page"
      :limit="20"
      :loading="loading"
      clickable
      @page-change="onPage"
      @row-click="(r) => router.push(`/subscriptions/${(r as Subscription).id}`)"
    >
      <template #header>
        <h2 class="text-base font-semibold text-gray-900 dark:text-white">All Subscriptions</h2>
      </template>
      <template #default="{ row }">
        <td class="px-6 py-3 text-sm font-medium text-gray-900 dark:text-white">{{ (row as Subscription).customer?.email }}</td>
        <td class="px-6 py-3 text-sm text-gray-600 dark:text-gray-400">{{ (row as Subscription).plan?.name }}</td>
        <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ (row as Subscription).plan?.billingCycle }}</td>
        <td class="px-6 py-3"><StatusBadge :status="(row as Subscription).status" /></td>
        <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ formatDate((row as Subscription).currentPeriodEnd) }}</td>
      </template>
    </DataTable>

    <Modal v-model="showCreate" title="New Subscription">
      <form class="space-y-4">
        <div>
          <label class="label">Customer</label>
          <select v-model="form.customerId" required class="input mt-1">
            <option value="">Select customer…</option>
            <option v-for="c in allCustomers" :key="c.id" :value="c.id">{{ c.name }} ({{ c.email }})</option>
          </select>
        </div>
        <div>
          <label class="label">Plan</label>
          <select v-model="form.planId" required class="input mt-1">
            <option value="">Select plan…</option>
            <option v-for="p in allPlans" :key="p.id" :value="p.id">{{ p.name }}</option>
          </select>
        </div>
        <div>
          <label class="label">Quantity</label>
          <input v-model.number="form.quantity" type="number" min="1" class="input mt-1" />
        </div>
      </form>
      <template #footer>
        <button class="btn-secondary" @click="showCreate = false">Cancel</button>
        <button class="btn-primary" :disabled="creating" @click="createSub">
          {{ creating ? 'Creating…' : 'Create Subscription' }}
        </button>
      </template>
    </Modal>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, reactive } from 'vue'
import { useRouter } from 'vue-router'
import DataTable from '@/components/common/DataTable.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import Modal from '@/components/common/Modal.vue'
import { subscriptionsApi } from '@/api/subscriptions.api'
import { customersApi } from '@/api/customers.api'
import { plansApi } from '@/api/plans.api'
import { useToast } from '@/composables/useToast'
import type { Subscription, Customer, Plan } from '@/types'

const router = useRouter()
const toast = useToast()
const columns = [
  { key: 'customer', label: 'Customer' },
  { key: 'plan', label: 'Plan' },
  { key: 'cycle', label: 'Cycle' },
  { key: 'status', label: 'Status' },
  { key: 'renewsAt', label: 'Renews' },
]

const subscriptions = ref<Subscription[]>([])
const allCustomers = ref<Customer[]>([])
const allPlans = ref<Plan[]>([])
const total = ref(0)
const page = ref(1)
const loading = ref(true)
const showCreate = ref(false)
const creating = ref(false)
const form = reactive({ customerId: '', planId: '', quantity: 1 })

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

async function load() {
  loading.value = true
  const { data } = await subscriptionsApi.list({ page: page.value, limit: 20 })
  subscriptions.value = data.data ?? []
  total.value = data.total ?? 0
  loading.value = false
}

function onPage(p: number) { page.value = p; load() }

async function createSub() {
  creating.value = true
  try {
    await subscriptionsApi.create(form)
    toast.success('Subscription created')
    showCreate.value = false
    load()
  } catch {
    toast.error('Failed to create subscription')
  } finally {
    creating.value = false
  }
}

onMounted(async () => {
  const [c, p] = await Promise.all([
    customersApi.list({ limit: 100 }),
    plansApi.list({ limit: 100 }),
  ])
  allCustomers.value = c.data.data ?? []
  allPlans.value = p.data.data ?? []
  await load()
})
</script>
