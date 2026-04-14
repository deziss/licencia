<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="page-title">Plans</h1>
      <button class="btn-primary" @click="showCreate = true">+ New Plan</button>
    </div>

    <DataTable
      :columns="columns"
      :rows="plans"
      :total="total"
      :page="page"
      :limit="20"
      :loading="loading"
      searchable
      clickable
      @search="onSearch"
      @page-change="onPage"
      @row-click="(r) => router.push(`/plans/${(r as Plan).id}`)"
    >
      <template #header>
        <h2 class="text-base font-semibold text-gray-900 dark:text-white">All Plans</h2>
      </template>
      <template #default="{ row }">
        <td class="px-6 py-3 text-sm font-medium text-gray-900 dark:text-white">{{ (row as Plan).name }}</td>
        <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ (row as Plan).product?.name ?? '—' }}</td>
        <td class="px-6 py-3 text-sm text-gray-700 dark:text-gray-300">{{ formatCurrency((row as Plan).basePrice) }}</td>
        <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ (row as Plan).billingCycle }}</td>
        <td class="px-6 py-3"><StatusBadge :status="(row as Plan).status" /></td>
      </template>
    </DataTable>

    <Modal v-model="showCreate" title="New Plan">
      <form class="space-y-4">
        <div>
          <label class="label">Name</label>
          <input v-model="form.name" type="text" required class="input mt-1" />
        </div>
        <div>
          <label class="label">Product</label>
          <select v-model="form.productId" required class="input mt-1">
            <option value="">Select product…</option>
            <option v-for="p in allProducts" :key="p.id" :value="p.id">{{ p.name }}</option>
          </select>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="label">Base Price (cents)</label>
            <input v-model.number="form.basePrice" type="number" min="0" class="input mt-1" />
          </div>
          <div>
            <label class="label">Billing Cycle</label>
            <select v-model="form.billingCycle" class="input mt-1">
              <option value="MONTHLY">Monthly</option>
              <option value="ANNUAL">Annual</option>
              <option value="WEEKLY">Weekly</option>
              <option value="ONE_TIME">One-time</option>
            </select>
          </div>
        </div>
        <div>
          <label class="label">Trial Days</label>
          <input v-model.number="form.trialDays" type="number" min="0" class="input mt-1" />
        </div>
      </form>
      <template #footer>
        <button class="btn-secondary" @click="showCreate = false">Cancel</button>
        <button class="btn-primary" :disabled="creating" @click="createPlan">
          {{ creating ? 'Creating…' : 'Create Plan' }}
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
import { plansApi } from '@/api/plans.api'
import { productsApi } from '@/api/products.api'
import { useToast } from '@/composables/useToast'
import type { Plan, Product, BillingCycle } from '@/types'

const router = useRouter()
const toast = useToast()
const columns = [
  { key: 'name', label: 'Name' },
  { key: 'product', label: 'Product' },
  { key: 'basePrice', label: 'Base Price' },
  { key: 'billingCycle', label: 'Cycle' },
  { key: 'status', label: 'Status' },
]

const plans = ref<Plan[]>([])
const allProducts = ref<Product[]>([])
const total = ref(0)
const page = ref(1)
const loading = ref(true)
const search = ref('')
const showCreate = ref(false)
const creating = ref(false)
const form = reactive({ name: '', productId: '', basePrice: 0, billingCycle: 'MONTHLY' as BillingCycle, trialDays: 0 })

function formatCurrency(v: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v / 100)
}

async function load() {
  loading.value = true
  const { data } = await plansApi.list({ page: page.value, limit: 20, search: search.value || undefined })
  plans.value = data.data ?? []
  total.value = data.total ?? 0
  loading.value = false
}

function onSearch(q: string) { search.value = q; page.value = 1; load() }
function onPage(p: number) { page.value = p; load() }

async function createPlan() {
  creating.value = true
  try {
    await plansApi.create(form)
    toast.success('Plan created')
    showCreate.value = false
    load()
  } catch {
    toast.error('Failed to create plan')
  } finally {
    creating.value = false
  }
}

onMounted(async () => {
  const { data } = await productsApi.list({ limit: 100 })
  allProducts.value = data.data ?? []
  await load()
})
</script>
