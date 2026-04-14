<template>
  <div class="space-y-6">
    <div class="flex items-center gap-3">
      <RouterLink to="/licenses" class="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300">← Licenses</RouterLink>
      <span class="text-gray-300 dark:text-gray-600">/</span>
      <h1 class="page-title font-mono">{{ license?.keyPrefix }}…</h1>
      <StatusBadge v-if="license" :status="license.status" />
    </div>

    <div v-if="loading" class="text-sm text-gray-400 dark:text-gray-500">Loading…</div>

    <template v-else-if="license">
      <!-- Full License Key -->
      <div v-if="license.key" class="card p-6">
        <p class="label mb-2">License Key</p>
        <div class="flex items-center gap-2">
          <code class="flex-1 rounded-lg bg-gray-100 dark:bg-gray-700 px-4 py-3 text-sm font-mono text-gray-900 dark:text-gray-100 break-all select-all">{{ license.key }}</code>
          <button class="shrink-0 btn-secondary" @click="copyKey">
            {{ keyCopied ? '✓ Copied' : 'Copy' }}
          </button>
        </div>
      </div>

      <div class="card p-6 grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
        <div><p class="text-gray-500 dark:text-gray-400">Customer</p><p class="font-medium">{{ license.customer?.email }}</p></div>
        <div><p class="text-gray-500 dark:text-gray-400">Type</p><p class="font-medium">{{ license.type }}</p></div>
        <div><p class="text-gray-500 dark:text-gray-400">Activations</p><p class="font-medium">{{ license.activationCount }}/{{ license.maxActivations }}</p></div>
        <div><p class="text-gray-500 dark:text-gray-400">Expires</p><p>{{ license.expiresAt ? formatDate(license.expiresAt) : 'Never' }}</p></div>
      </div>

      <!-- Actions -->
      <div class="flex gap-3">
        <button
          v-if="license.status === 'ACTIVE'"
          class="btn-danger"
          @click="handleRevoke"
        >
          Revoke
        </button>
      </div>

      <!-- Activations -->
      <div class="card overflow-hidden">
        <div class="border-b border-gray-100 dark:border-gray-700 px-6 py-4">
          <h2 class="text-base font-semibold">Activations</h2>
        </div>
        <table class="min-w-full divide-y divide-gray-100 dark:divide-gray-700">
          <thead class="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Hardware ID</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Device</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">OS</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Last Seen</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400"></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-700 bg-white dark:bg-gray-800">
            <tr v-if="!activations.length">
              <td colspan="5" class="px-6 py-8 text-center text-sm text-gray-400 dark:text-gray-500">No activations.</td>
            </tr>
            <tr v-for="a in activations" :key="a.id">
              <td class="px-6 py-3 text-xs font-mono text-gray-600 dark:text-gray-400">{{ a.hardwareId.slice(0, 16) }}…</td>
              <td class="px-6 py-3 text-sm text-gray-700 dark:text-gray-300">{{ a.deviceName || '—' }}</td>
              <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ a.os || '—' }}</td>
              <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ formatDate(a.lastSeenAt) }}</td>
              <td class="px-6 py-3">
                <button class="text-xs text-red-500 hover:underline" @click="deactivate(a.id)">Remove</button>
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
import { useRoute } from 'vue-router'
import StatusBadge from '@/components/common/StatusBadge.vue'
import { licensesApi } from '@/api/licenses.api'
import { useToast } from '@/composables/useToast'
import type { LicenseKey, LicenseActivation } from '@/types'

const route = useRoute()
const toast = useToast()
const id = route.params.id as string

const license = ref<LicenseKey | null>(null)
const activations = ref<LicenseActivation[]>([])
const loading = ref(true)
const keyCopied = ref(false)

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function copyToClipboard(text: string): boolean {
  // Modern Clipboard API
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).catch(() => {})
    return true
  }
  // Fallback: create a temporary textarea, select it, execCommand
  const el = document.createElement('textarea')
  el.value = text
  el.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0'
  document.body.appendChild(el)
  el.focus()
  el.select()
  const ok = document.execCommand('copy')
  document.body.removeChild(el)
  return ok
}

function copyKey() {
  const text = license.value?.key ?? license.value?.keyPrefix ?? ''
  if (!text) { toast.error('No key available'); return }
  const ok = copyToClipboard(text)
  if (ok) {
    keyCopied.value = true
    setTimeout(() => { keyCopied.value = false }, 2000)
    toast.success('License key copied to clipboard')
  } else {
    toast.error('Copy failed — select the key manually')
  }
}

async function handleRevoke() {
  await licensesApi.revoke(id)
  toast.success('License revoked')
  const { data } = await licensesApi.get(id)
  license.value = data
}

async function deactivate(activationId: string) {
  await licensesApi.deactivate(id, activationId)
  toast.success('Activation removed')
  activations.value = activations.value.filter(a => a.id !== activationId)
  if (license.value) license.value.activationCount--
}

onMounted(async () => {
  try {
    const { data } = await licensesApi.get(id)
    license.value = data
    activations.value = (data as any).activations ?? []
  } catch {
    toast.error('Failed to load license')
  } finally {
    loading.value = false
  }
})
</script>
