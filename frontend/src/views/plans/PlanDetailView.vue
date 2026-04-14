<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-3">
        <RouterLink to="/plans" class="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300">← Plans</RouterLink>
        <span class="text-gray-300 dark:text-gray-600">/</span>
        <h1 class="page-title">{{ plan?.name ?? 'Loading…' }}</h1>
        <StatusBadge v-if="plan" :status="plan.status" />
      </div>
      <div v-if="plan && !loading" class="flex items-center gap-2">
        <button
          v-if="plan.status === 'DRAFT'"
          class="btn-primary text-sm"
          :disabled="statusChanging"
          @click="publish"
        >
          {{ statusChanging ? 'Publishing…' : 'Publish' }}
        </button>
        <button
          v-else-if="plan.status === 'ARCHIVED'"
          class="btn-secondary text-sm"
          :disabled="statusChanging"
          @click="restore"
        >
          {{ statusChanging ? 'Restoring…' : 'Restore to Draft' }}
        </button>
        <button
          v-if="plan.status === 'ACTIVE'"
          class="text-sm text-red-600 hover:underline px-2"
          :disabled="statusChanging"
          @click="showArchiveConfirm = true"
        >
          Archive
        </button>
      </div>
    </div>

    <Modal v-if="plan" v-model="showArchiveConfirm" title="Archive Plan" size="sm">
      <p class="text-sm text-gray-600 dark:text-gray-400">
        Archiving <strong>{{ plan.name }}</strong> will prevent new subscriptions.
        Existing active subscriptions are not affected.
      </p>
      <template #footer>
        <button class="btn-secondary" @click="showArchiveConfirm = false">Cancel</button>
        <button class="bg-red-600 hover:bg-red-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors" :disabled="statusChanging" @click="archive">
          {{ statusChanging ? 'Archiving…' : 'Archive Plan' }}
        </button>
      </template>
    </Modal>

    <div v-if="loading" class="text-sm text-gray-400 dark:text-gray-500">Loading…</div>

    <template v-else-if="plan">
      <div class="card p-6 grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
        <div><p class="text-gray-500 dark:text-gray-400">Billing Cycle</p><p class="font-medium">{{ plan.billingCycle }}</p></div>
        <div><p class="text-gray-500 dark:text-gray-400">Base Price</p><p class="font-medium">{{ formatCurrency(plan.basePrice) }}</p></div>
        <div><p class="text-gray-500 dark:text-gray-400">Trial Days</p><p class="font-medium">{{ plan.trialDays }}</p></div>
        <div><p class="text-gray-500 dark:text-gray-400">Product</p><p class="font-medium">{{ plan.product?.name ?? '—' }}</p></div>
      </div>

      <div class="flex gap-1 border-b border-gray-200 dark:border-gray-700">
        <button
          v-for="t in tabs"
          :key="t"
          class="px-4 py-2 text-sm font-medium transition-colors border-b-2"
          :class="activeTab === t ? 'border-brand-600 text-brand-600' : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'"
          @click="activeTab = t"
        >
          {{ t }}
        </button>
      </div>

      <div v-if="activeTab === 'Entitlements'" class="card overflow-hidden">
        <div class="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700">
          <h2 class="text-base font-semibold">Feature Entitlements</h2>
          <p class="text-xs text-gray-400 dark:text-gray-500">Configure what each feature grants on this plan</p>
        </div>
        <table class="min-w-full divide-y divide-gray-100 dark:divide-gray-700">
          <thead class="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Feature</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Type</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Value</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-700 bg-white dark:bg-gray-800">
            <tr v-if="!plan.entitlements?.length">
              <td colspan="3" class="px-6 py-8 text-center text-sm text-gray-400 dark:text-gray-500">No entitlements configured.</td>
            </tr>
            <tr v-for="ent in plan.entitlements" :key="ent.id" class="hover:bg-gray-50 dark:hover:bg-gray-700/50">
              <td class="px-6 py-3 text-sm font-mono">{{ ent.feature?.key }}</td>
              <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ ent.feature?.type }}</td>
              <td class="px-6 py-3 text-sm">
                <span v-if="ent.booleanValue !== undefined">{{ ent.booleanValue ? 'Enabled' : 'Disabled' }}</span>
                <span v-else-if="ent.limitValue !== undefined">{{ ent.limitValue }} units</span>
                <span v-else-if="ent.meteredFree !== undefined">{{ ent.meteredFree }} free / overage billed</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="activeTab === 'Pricing'" class="card overflow-hidden">
        <div class="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700">
          <h2 class="text-base font-semibold">Price Components</h2>
        </div>
        <table class="min-w-full divide-y divide-gray-100 dark:divide-gray-700">
          <thead class="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Name</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Model</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Unit Price</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Feature</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-700 bg-white dark:bg-gray-800">
            <tr v-if="!plan.priceComponents?.length">
              <td colspan="4" class="px-6 py-8 text-center text-sm text-gray-400 dark:text-gray-500">No price components.</td>
            </tr>
            <tr v-for="pc in plan.priceComponents" :key="pc.id" class="hover:bg-gray-50 dark:hover:bg-gray-700/50">
              <td class="px-6 py-3 text-sm font-medium">{{ pc.name }}</td>
              <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ pc.priceModel }}</td>
              <td class="px-6 py-3 text-sm">{{ formatCurrency(pc.unitPrice) }}</td>
              <td class="px-6 py-3 text-sm font-mono text-gray-500 dark:text-gray-400">{{ pc.featureKey || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import StatusBadge from '@/components/common/StatusBadge.vue'
import Modal from '@/components/common/Modal.vue'
import { plansApi } from '@/api/plans.api'
import { useToast } from '@/composables/useToast'
import type { Plan } from '@/types'

const route = useRoute()
const toast = useToast()
const id = route.params.id as string

const plan = ref<Plan | null>(null)
const loading = ref(true)
const statusChanging = ref(false)
const showArchiveConfirm = ref(false)
const tabs = ['Entitlements', 'Pricing']
const activeTab = ref('Entitlements')

function formatCurrency(v: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v / 100)
}

async function publish() {
  statusChanging.value = true
  try {
    const { data } = await plansApi.update(id, { status: 'ACTIVE' })
    plan.value = data
    toast.success('Plan published — customers can now subscribe')
  } catch {
    toast.error('Failed to publish plan')
  } finally {
    statusChanging.value = false
  }
}

async function archive() {
  statusChanging.value = true
  try {
    const { data } = await plansApi.update(id, { status: 'ARCHIVED' })
    plan.value = data
    showArchiveConfirm.value = false
    toast.success('Plan archived')
  } catch {
    toast.error('Failed to archive plan')
  } finally {
    statusChanging.value = false
  }
}

async function restore() {
  statusChanging.value = true
  try {
    const { data } = await plansApi.update(id, { status: 'DRAFT' })
    plan.value = data
    toast.success('Plan restored to Draft')
  } catch {
    toast.error('Failed to restore plan')
  } finally {
    statusChanging.value = false
  }
}

onMounted(async () => {
  const { data } = await plansApi.get(id)
  plan.value = data
  loading.value = false
})
</script>
