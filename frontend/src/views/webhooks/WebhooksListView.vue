<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="page-title">Webhooks</h1>
      <button class="btn-primary" @click="showCreate = true">+ Add Endpoint</button>
    </div>

    <div v-if="loading" class="text-sm text-gray-400 dark:text-gray-500">Loading…</div>

    <div v-else-if="!endpoints.length" class="card p-8 text-center text-sm text-gray-400 dark:text-gray-500">
      No webhook endpoints configured.
    </div>

    <div v-else class="space-y-4">
      <div
        v-for="ep in endpoints"
        :key="ep.id"
        class="card p-5 cursor-pointer hover:shadow-md transition-shadow"
        @click="router.push(`/webhooks/${ep.id}`)"
      >
        <div class="flex items-center justify-between">
          <div class="flex-1 min-w-0">
            <p class="text-sm font-mono font-medium text-gray-900 dark:text-white truncate">{{ ep.url }}</p>
            <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">{{ ep.events.length }} event type(s) subscribed</p>
          </div>
          <div class="flex items-center gap-3 ml-4">
            <StatusBadge :status="ep.isActive ? 'ACTIVE' : 'DISABLED'" />
          </div>
        </div>
        <div class="mt-2 flex flex-wrap gap-1.5">
          <span
            v-for="evt in ep.events.slice(0, 5)"
            :key="evt"
            class="rounded bg-gray-100 dark:bg-gray-700 px-2 py-0.5 text-xs font-mono text-gray-600 dark:text-gray-400"
          >
            {{ evt }}
          </span>
          <span v-if="ep.events.length > 5" class="text-xs text-gray-400 dark:text-gray-500">+{{ ep.events.length - 5 }} more</span>
        </div>
      </div>
    </div>

    <Modal v-model="showCreate" title="Add Webhook Endpoint" size="lg">
      <form class="space-y-4">
        <div>
          <label class="label">Endpoint URL</label>
          <input v-model="form.url" type="url" required class="input mt-1" placeholder="https://example.com/webhooks" />
        </div>
        <div>
          <label class="label mb-2 block">Events to Subscribe</label>
          <div class="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto border rounded-lg p-3">
            <label
              v-for="evt in allEvents"
              :key="evt"
              class="flex items-center gap-2 cursor-pointer text-sm"
            >
              <input v-model="form.events" type="checkbox" :value="evt" class="rounded" />
              <span class="font-mono text-xs">{{ evt }}</span>
            </label>
          </div>
        </div>
      </form>
      <template #footer>
        <button class="btn-secondary" @click="showCreate = false">Cancel</button>
        <button class="btn-primary" :disabled="creating" @click="createEndpoint">
          {{ creating ? 'Creating…' : 'Create Endpoint' }}
        </button>
      </template>
    </Modal>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, reactive } from 'vue'
import { useRouter } from 'vue-router'
import StatusBadge from '@/components/common/StatusBadge.vue'
import Modal from '@/components/common/Modal.vue'
import { webhooksApi } from '@/api/webhooks.api'
import { useToast } from '@/composables/useToast'
import type { WebhookEndpoint, WebhookEventType } from '@/types'

const router = useRouter()
const toast = useToast()

const endpoints = ref<WebhookEndpoint[]>([])
const loading = ref(true)
const showCreate = ref(false)
const creating = ref(false)
const form = reactive({ url: '', events: [] as WebhookEventType[] })

const allEvents = [
  'subscription.created', 'subscription.renewed', 'subscription.canceled',
  'subscription.expired', 'subscription.upgraded', 'subscription.downgraded',
  'license.created', 'license.activated', 'license.revoked', 'license.expired',
  'invoice.created', 'invoice.paid', 'invoice.overdue',
  'payment.succeeded', 'payment.failed',
  'usage.threshold_reached', 'customer.created',
]

async function load() {
  loading.value = true
  const { data } = await webhooksApi.listEndpoints()
  endpoints.value = Array.isArray(data) ? data : []
  loading.value = false
}

async function createEndpoint() {
  creating.value = true
  try {
    await webhooksApi.createEndpoint(form)
    toast.success('Webhook endpoint created')
    showCreate.value = false
    form.url = ''; form.events = []
    load()
  } catch {
    toast.error('Failed to create endpoint')
  } finally {
    creating.value = false
  }
}

onMounted(load)
</script>
