<template>
  <div class="space-y-8">
    <h1 class="text-xl font-bold text-gray-900 dark:text-white">My Portal</h1>

    <div v-if="loading" class="text-sm text-gray-400 dark:text-gray-500">Loading…</div>

    <template v-else>
      <!-- Subscriptions -->
      <section class="card p-5">
        <h2 class="text-base font-semibold mb-3">Subscriptions</h2>
        <div v-if="!subscriptions.length" class="text-sm text-gray-400 dark:text-gray-500">No subscriptions.</div>
        <ul v-else class="divide-y divide-gray-100 dark:divide-gray-700">
          <li v-for="s in subscriptions" :key="s.id" class="py-3 flex items-center justify-between">
            <div>
              <p class="text-sm font-medium text-gray-900 dark:text-white">{{ s.plan?.name }}</p>
              <p class="text-xs text-gray-400 dark:text-gray-500">Renews {{ formatDate(s.currentPeriodEnd) }}</p>
            </div>
            <StatusBadge :status="s.status" />
          </li>
        </ul>
      </section>

      <!-- Licenses -->
      <section class="card overflow-hidden">
        <div class="px-5 py-4 border-b border-gray-100 dark:border-gray-700">
          <h2 class="text-base font-semibold">License Keys</h2>
        </div>
        <table class="min-w-full divide-y divide-gray-100 dark:divide-gray-700 text-sm">
          <thead class="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <th class="px-5 py-2 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Key</th>
              <th class="px-5 py-2 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Type</th>
              <th class="px-5 py-2 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Status</th>
              <th class="px-5 py-2 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Activations</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-700 bg-white dark:bg-gray-800">
            <tr v-if="!licenses.length">
              <td colspan="4" class="px-5 py-6 text-center text-sm text-gray-400 dark:text-gray-500">No licenses.</td>
            </tr>
            <tr v-for="l in licenses" :key="l.id">
              <td class="px-5 py-2 font-mono text-xs text-gray-700 dark:text-gray-300">{{ l.keyPrefix }}…</td>
              <td class="px-5 py-2 text-gray-600 dark:text-gray-400">{{ l.type }}</td>
              <td class="px-5 py-2"><StatusBadge :status="l.status" /></td>
              <td class="px-5 py-2 text-gray-600 dark:text-gray-400">
                {{ l.activationCount }} / {{ l.maxActivations ?? '∞' }}
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <!-- Usage -->
      <section v-if="usage.length" class="card p-5">
        <h2 class="text-base font-semibold mb-3">Usage This Period</h2>
        <ul class="divide-y divide-gray-100 dark:divide-gray-700">
          <li v-for="u in usage" :key="u.id" class="py-2 flex items-center justify-between text-sm">
            <span class="text-gray-700 dark:text-gray-300">{{ u.feature?.name ?? u.featureId }}</span>
            <span class="font-mono text-gray-900 dark:text-white">
              {{ u.totalQuantity }} {{ u.feature?.unitLabel ?? 'units' }}
            </span>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import { portalApi } from '@/api/portal.api'
import type { LicenseKey, Subscription } from '@/types'

const loading       = ref(true)
const subscriptions = ref<Subscription[]>([])
const licenses      = ref<LicenseKey[]>([])
const usage         = ref<any[]>([])

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

onMounted(async () => {
  const [s, l, u] = await Promise.all([
    portalApi.getSubscriptions(),
    portalApi.getLicenses(),
    portalApi.getUsage(),
  ])
  subscriptions.value = Array.isArray(s.data) ? s.data : []
  licenses.value      = Array.isArray(l.data) ? l.data : []
  usage.value         = Array.isArray(u.data) ? u.data : []
  loading.value = false
})
</script>
