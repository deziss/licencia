<template>
  <div class="space-y-6">
    <div class="flex items-center gap-3">
      <RouterLink to="/licenses" class="text-sm text-gray-500 hover:text-gray-700">← Licenses</RouterLink>
      <span class="text-gray-300">/</span>
      <h1 class="page-title font-mono">{{ license?.keyPrefix }}…</h1>
      <StatusBadge v-if="license" :status="license.status" />
    </div>

    <div v-if="loading" class="text-sm text-gray-400">Loading…</div>

    <template v-else-if="license">
      <div class="card p-6 grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
        <div><p class="text-gray-500">Customer</p><p class="font-medium">{{ license.customer?.email }}</p></div>
        <div><p class="text-gray-500">Type</p><p class="font-medium">{{ license.type }}</p></div>
        <div><p class="text-gray-500">Activations</p><p class="font-medium">{{ license.activationCount }}/{{ license.maxActivations }}</p></div>
        <div><p class="text-gray-500">Expires</p><p>{{ license.expiresAt ? formatDate(license.expiresAt) : 'Never' }}</p></div>
      </div>

      <!-- Actions -->
      <div class="flex gap-3">
        <button class="btn-secondary" @click="copyKey">Copy Key</button>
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
        <div class="border-b border-gray-100 px-6 py-4">
          <h2 class="text-base font-semibold">Activations</h2>
        </div>
        <table class="min-w-full divide-y divide-gray-100">
          <thead class="bg-gray-50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500">Hardware ID</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500">Device</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500">OS</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500">Last Seen</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500"></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 bg-white">
            <tr v-if="!activations.length">
              <td colspan="5" class="px-6 py-8 text-center text-sm text-gray-400">No activations.</td>
            </tr>
            <tr v-for="a in activations" :key="a.id">
              <td class="px-6 py-3 text-xs font-mono text-gray-600">{{ a.hardwareId.slice(0, 16) }}…</td>
              <td class="px-6 py-3 text-sm text-gray-700">{{ a.deviceName || '—' }}</td>
              <td class="px-6 py-3 text-sm text-gray-500">{{ a.os || '—' }}</td>
              <td class="px-6 py-3 text-sm text-gray-500">{{ formatDate(a.lastSeenAt) }}</td>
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

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

async function copyKey() {
  try {
    await navigator.clipboard.writeText(license.value?.key ?? license.value?.keyPrefix ?? '')
    toast.success('Copied to clipboard')
  } catch {
    toast.error('Could not copy')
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
  const [lic, acts] = await Promise.all([licensesApi.get(id), licensesApi.listActivations(id)])
  license.value = lic.data
  activations.value = acts.data
  loading.value = false
})
</script>
