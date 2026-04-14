<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="page-title">API Keys</h1>
      <button class="btn-primary" @click="showCreate = true">+ Create API Key</button>
    </div>

    <!-- New key banner -->
    <div v-if="newKey" class="rounded-lg bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-700 p-4">
      <p class="text-sm font-semibold text-green-800 dark:text-green-300 mb-2">API key created — copy it now, it won't be shown again:</p>
      <div class="flex items-center gap-3">
        <code class="flex-1 rounded bg-white dark:bg-gray-800 px-3 py-2 text-sm font-mono text-gray-900 dark:text-white border border-green-200 dark:border-green-700 overflow-x-auto">{{ newKey }}</code>
        <button class="btn-secondary text-sm" @click="copyNewKey">Copy</button>
      </div>
      <button class="mt-2 text-xs text-green-700 dark:text-green-300 underline" @click="newKey = ''">Dismiss</button>
    </div>

    <div v-if="loading" class="text-sm text-gray-400 dark:text-gray-500">Loading…</div>

    <div v-else-if="!keys.length" class="card p-8 text-center text-sm text-gray-400 dark:text-gray-500">
      No API keys yet.
    </div>

    <div v-else class="space-y-3">
      <div
        v-for="key in keys"
        :key="key.id"
        class="card p-4 flex items-center justify-between"
      >
        <div>
          <p class="text-sm font-medium text-gray-900 dark:text-white">{{ key.name }}</p>
          <p class="text-xs font-mono text-gray-500 dark:text-gray-400 mt-0.5">{{ key.keyPrefix }}… · {{ key.scopes.join(', ') }}</p>
          <p class="text-xs text-gray-400 dark:text-gray-500 mt-0.5">Created {{ formatDate(key.createdAt) }}{{ key.lastUsedAt ? ` · Last used ${formatDate(key.lastUsedAt)}` : '' }}</p>
        </div>
        <div class="flex items-center gap-3">
          <StatusBadge :status="key.status" />
          <button
            v-if="key.status === 'ACTIVE'"
            class="btn-danger text-xs"
            @click="revokeKey(key.id)"
          >
            Revoke
          </button>
        </div>
      </div>
    </div>

    <Modal v-model="showCreate" title="Create API Key" size="lg">
      <form class="space-y-4">
        <div>
          <label class="label">Name</label>
          <input v-model="form.name" type="text" required class="input mt-1" placeholder="Production API Key" />
        </div>
        <div>
          <label class="label mb-2 block">Scopes</label>
          <div class="grid grid-cols-2 gap-2 border rounded-lg p-3">
            <label v-for="scope in availableScopes" :key="scope" class="flex items-center gap-2 cursor-pointer text-sm">
              <input v-model="form.scopes" type="checkbox" :value="scope" class="rounded" />
              <span class="font-mono text-xs">{{ scope }}</span>
            </label>
          </div>
        </div>
        <div>
          <label class="label">Rate Limit (req/min) <span class="text-gray-400 dark:text-gray-500">optional</span></label>
          <input v-model.number="form.rateLimit" type="number" min="1" class="input mt-1" />
        </div>
        <div>
          <label class="label">Expires At <span class="text-gray-400 dark:text-gray-500">optional</span></label>
          <input v-model="form.expiresAt" type="date" class="input mt-1" />
        </div>
      </form>
      <template #footer>
        <button class="btn-secondary" @click="showCreate = false">Cancel</button>
        <button class="btn-primary" :disabled="creating" @click="createKey">
          {{ creating ? 'Creating…' : 'Create Key' }}
        </button>
      </template>
    </Modal>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, reactive } from 'vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import Modal from '@/components/common/Modal.vue'
import { adminApi } from '@/api/admin.api'
import { useToast } from '@/composables/useToast'
import type { ApiKey } from '@/types'

const toast = useToast()
const keys = ref<ApiKey[]>([])
const loading = ref(true)
const showCreate = ref(false)
const creating = ref(false)
const newKey = ref('')
const form = reactive({ name: '', scopes: [] as string[], rateLimit: 0, expiresAt: '' })

const availableScopes = [
  'admin:*', 'license:validate', 'license:manage',
  'usage:report', 'usage:read',
  'subscription:read', 'subscription:manage',
  'customer:read', 'customer:manage',
  'billing:read',
]

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

async function load() {
  loading.value = true
  try {
    const { data } = await adminApi.listApiKeys({ limit: 50 })
    keys.value = data.data ?? []
  } catch {
    keys.value = []
  }
  loading.value = false
}

async function createKey() {
  creating.value = true
  try {
    const payload = {
      name: form.name,
      scopes: form.scopes,
      rateLimit: form.rateLimit || undefined,
      expiresAt: form.expiresAt || undefined,
    }
    const { data } = await adminApi.createApiKey(payload)
    newKey.value = data.key ?? ''
    toast.success('API key created')
    showCreate.value = false
    form.name = ''; form.scopes = []; form.rateLimit = 0; form.expiresAt = ''
    load()
  } catch {
    toast.error('Failed to create key')
  } finally {
    creating.value = false
  }
}

async function revokeKey(id: string) {
  await adminApi.revokeApiKey(id)
  toast.success('API key revoked')
  load()
}

async function copyNewKey() {
  await navigator.clipboard.writeText(newKey.value)
  toast.success('Copied!')
}

onMounted(load)
</script>
