<template>
  <div class="space-y-6">
    <div class="flex items-center gap-3">
      <RouterLink to="/webhooks" class="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300">← Webhooks</RouterLink>
      <span class="text-gray-300 dark:text-gray-600">/</span>
      <h1 class="page-title truncate max-w-xl">{{ endpoint?.url ?? 'Loading…' }}</h1>
      <StatusBadge v-if="endpoint" :status="endpoint.isActive ? 'ACTIVE' : 'DISABLED'" />
    </div>

    <div v-if="loading" class="text-sm text-gray-400 dark:text-gray-500">Loading…</div>

    <template v-else-if="endpoint">
      <!-- Actions -->
      <div class="flex gap-3">
        <button class="btn-primary" @click="handleTest">Send Test Event</button>
        <button class="btn-danger" @click="handleDelete">Delete Endpoint</button>
      </div>

      <!-- Subscribed events -->
      <div class="card p-5">
        <h2 class="text-base font-semibold mb-3">Subscribed Events</h2>
        <div class="flex flex-wrap gap-2">
          <span
            v-for="evt in endpoint.events"
            :key="evt"
            class="rounded bg-brand-50 dark:bg-brand-900/30 px-2.5 py-1 text-xs font-mono text-brand-700 dark:text-brand-300"
          >
            {{ evt }}
          </span>
        </div>
      </div>

      <!-- Deliveries -->
      <div class="card overflow-hidden">
        <div class="border-b border-gray-100 dark:border-gray-700 px-6 py-4">
          <h2 class="text-base font-semibold">Recent Deliveries</h2>
        </div>
        <table class="min-w-full divide-y divide-gray-100 dark:divide-gray-700">
          <thead class="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Event</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Status</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">HTTP</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Attempts</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Date</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-700 bg-white dark:bg-gray-800">
            <tr v-if="!deliveries.length">
              <td colspan="6" class="px-6 py-8 text-center text-sm text-gray-400 dark:text-gray-500">No deliveries yet.</td>
            </tr>
            <tr v-for="d in deliveries" :key="d.id">
              <td class="px-6 py-3 text-xs font-mono text-gray-700 dark:text-gray-300">{{ d.event }}</td>
              <td class="px-6 py-3"><StatusBadge :status="d.success ? 'ACTIVE' : 'FAILED'" /></td>
              <td class="px-6 py-3 text-sm" :class="d.responseStatus && d.responseStatus < 300 ? 'text-green-600' : 'text-red-600'">
                {{ d.responseStatus ?? '—' }}
              </td>
              <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ d.attempts }}</td>
              <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ formatDate(d.createdAt) }}</td>
              <td class="px-6 py-3">
                <button
                  v-if="!d.success"
                  class="text-xs text-brand-600 dark:text-brand-400 hover:underline disabled:opacity-50"
                  :disabled="replaying.has(d.id)"
                  @click="handleReplay(d.id)"
                >
                  {{ replaying.has(d.id) ? 'Replaying…' : 'Replay' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import StatusBadge from '@/components/common/StatusBadge.vue'
import { webhooksApi } from '@/api/webhooks.api'
import { useToast } from '@/composables/useToast'
import type { WebhookEndpoint, WebhookDelivery } from '@/types'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const id = route.params.id as string

const endpoint = ref<WebhookEndpoint | null>(null)
const deliveries = ref<WebhookDelivery[]>([])
const loading = ref(true)
const replaying = ref(new Set<string>())

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

async function handleTest() {
  try {
    await webhooksApi.testEndpoint(id)
    toast.success('Test event sent')
    const { data } = await webhooksApi.listDeliveries(id)
    deliveries.value = Array.isArray(data) ? data : []
  } catch {
    toast.error('Test failed')
  }
}

async function handleDelete() {
  await webhooksApi.deleteEndpoint(id)
  toast.success('Endpoint deleted')
  router.push('/webhooks')
}

async function handleReplay(deliveryId: string) {
  replaying.value = new Set([...replaying.value, deliveryId])
  try {
    await webhooksApi.replayDelivery(deliveryId)
    toast.success('Delivery replayed')
    const { data } = await webhooksApi.listDeliveries(id)
    deliveries.value = Array.isArray(data) ? data : []
  } catch {
    toast.error('Replay failed')
  } finally {
    const next = new Set(replaying.value)
    next.delete(deliveryId)
    replaying.value = next
  }
}

onMounted(async () => {
  const [ep, del] = await Promise.all([
    webhooksApi.getEndpoint(id),
    webhooksApi.listDeliveries(id),
  ])
  endpoint.value = ep.data
  deliveries.value = Array.isArray(del.data) ? del.data : []
  loading.value = false
})
</script>
