<template>
  <div class="space-y-6">
    <div class="flex items-center gap-3">
      <RouterLink to="/plans" class="text-sm text-gray-500 hover:text-gray-700">← Plans</RouterLink>
      <span class="text-gray-300">/</span>
      <h1 class="page-title">{{ plan?.name ?? 'Loading…' }}</h1>
      <StatusBadge v-if="plan" :status="plan.status" />
    </div>

    <div v-if="loading" class="text-sm text-gray-400">Loading…</div>

    <template v-else-if="plan">
      <!-- Info -->
      <div class="card p-6 grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
        <div><p class="text-gray-500">Billing Cycle</p><p class="font-medium">{{ plan.billingCycle }}</p></div>
        <div><p class="text-gray-500">Base Price</p><p class="font-medium">{{ formatCurrency(plan.basePrice) }}</p></div>
        <div><p class="text-gray-500">Trial Days</p><p class="font-medium">{{ plan.trialDays }}</p></div>
        <div><p class="text-gray-500">Product</p><p class="font-medium">{{ plan.product?.name ?? '—' }}</p></div>
      </div>

      <!-- Tabs -->
      <div class="flex gap-1 border-b border-gray-200">
        <button
          v-for="t in tabs"
          :key="t"
          class="px-4 py-2 text-sm font-medium transition-colors border-b-2"
          :class="activeTab === t ? 'border-brand-600 text-brand-600' : 'border-transparent text-gray-500 hover:text-gray-700'"
          @click="activeTab = t"
        >
          {{ t }}
        </button>
      </div>

      <!-- Entitlements tab -->
      <div v-if="activeTab === 'Entitlements'" class="card overflow-hidden">
        <div class="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 class="text-base font-semibold">Feature Entitlements</h2>
          <p class="text-xs text-gray-400">Configure what each feature grants on this plan</p>
        </div>
        <table class="min-w-full divide-y divide-gray-100">
          <thead class="bg-gray-50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500">Feature</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500">Type</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500">Value</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 bg-white">
            <tr v-if="!plan.entitlements?.length">
              <td colspan="3" class="px-6 py-8 text-center text-sm text-gray-400">No entitlements configured.</td>
            </tr>
            <tr v-for="ent in plan.entitlements" :key="ent.id" class="hover:bg-gray-50">
              <td class="px-6 py-3 text-sm font-mono">{{ ent.feature?.key }}</td>
              <td class="px-6 py-3 text-sm text-gray-500">{{ ent.feature?.type }}</td>
              <td class="px-6 py-3 text-sm">
                <span v-if="ent.booleanValue !== undefined">{{ ent.booleanValue ? 'Enabled' : 'Disabled' }}</span>
                <span v-else-if="ent.limitValue !== undefined">{{ ent.limitValue }} units</span>
                <span v-else-if="ent.meteredFree !== undefined">{{ ent.meteredFree }} free / overage billed</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pricing tab -->
      <div v-if="activeTab === 'Pricing'" class="card overflow-hidden">
        <div class="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 class="text-base font-semibold">Price Components</h2>
        </div>
        <table class="min-w-full divide-y divide-gray-100">
          <thead class="bg-gray-50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500">Name</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500">Model</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500">Unit Price</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500">Feature</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 bg-white">
            <tr v-if="!plan.priceComponents?.length">
              <td colspan="4" class="px-6 py-8 text-center text-sm text-gray-400">No price components.</td>
            </tr>
            <tr v-for="pc in plan.priceComponents" :key="pc.id" class="hover:bg-gray-50">
              <td class="px-6 py-3 text-sm font-medium">{{ pc.name }}</td>
              <td class="px-6 py-3 text-sm text-gray-500">{{ pc.priceModel }}</td>
              <td class="px-6 py-3 text-sm">{{ formatCurrency(pc.unitPrice) }}</td>
              <td class="px-6 py-3 text-sm font-mono text-gray-500">{{ pc.featureKey || '—' }}</td>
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
import { plansApi } from '@/api/plans.api'
import type { Plan } from '@/types'

const route = useRoute()
const id = route.params.id as string

const plan = ref<Plan | null>(null)
const loading = ref(true)
const tabs = ['Entitlements', 'Pricing']
const activeTab = ref('Entitlements')

function formatCurrency(v: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v / 100)
}

onMounted(async () => {
  const { data } = await plansApi.get(id)
  plan.value = data
  loading.value = false
})
</script>
