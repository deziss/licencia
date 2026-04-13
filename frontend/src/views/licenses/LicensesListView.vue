<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="page-title">License Keys</h1>
      <button class="btn-primary" @click="showGenerate = true">+ Generate License</button>
    </div>

    <DataTable
      :columns="columns"
      :rows="licenses"
      :total="total"
      :page="page"
      :limit="20"
      :loading="loading"
      clickable
      @page-change="onPage"
      @row-click="(r) => router.push(`/licenses/${(r as LicenseKey).id}`)"
    >
      <template #header>
        <h2 class="text-base font-semibold text-gray-900">All Licenses</h2>
      </template>
      <template #default="{ row }">
        <td class="px-6 py-3 text-sm font-mono text-gray-900">{{ (row as LicenseKey).keyPrefix }}…</td>
        <td class="px-6 py-3 text-sm text-gray-600">{{ (row as LicenseKey).customer?.email }}</td>
        <td class="px-6 py-3">
          <span class="rounded bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">{{ (row as LicenseKey).type }}</span>
        </td>
        <td class="px-6 py-3 text-sm text-gray-500">{{ (row as LicenseKey).activationCount }}/{{ (row as LicenseKey).maxActivations }}</td>
        <td class="px-6 py-3"><StatusBadge :status="(row as LicenseKey).status" /></td>
        <td class="px-6 py-3">
          <button
            class="text-xs text-brand-600 hover:underline"
            @click.stop="copyKey((row as LicenseKey))"
          >
            Copy
          </button>
        </td>
      </template>
    </DataTable>

    <!-- Generate Modal -->
    <Modal v-model="showGenerate" title="Generate License Key">
      <form class="space-y-4">
        <div>
          <label class="label">Customer</label>
          <select v-model="form.customerId" required class="input mt-1">
            <option value="">Select customer…</option>
            <option v-for="c in allCustomers" :key="c.id" :value="c.id">{{ c.name }} ({{ c.email }})</option>
          </select>
        </div>
        <div>
          <label class="label">Key Type</label>
          <select v-model="form.type" class="input mt-1">
            <option value="ONLINE">ONLINE</option>
            <option value="OFFLINE">OFFLINE (Ed25519 signed)</option>
            <option value="PERPETUAL">PERPETUAL</option>
          </select>
        </div>
        <div>
          <label class="label">Max Activations</label>
          <input v-model.number="form.maxActivations" type="number" min="1" class="input mt-1" />
        </div>
        <div>
          <label class="label">Expires At <span class="text-gray-400">(optional)</span></label>
          <input v-model="form.expiresAt" type="date" class="input mt-1" />
        </div>
      </form>
      <template #footer>
        <button class="btn-secondary" @click="showGenerate = false">Cancel</button>
        <button class="btn-primary" :disabled="generating" @click="generate">
          {{ generating ? 'Generating…' : 'Generate' }}
        </button>
      </template>
    </Modal>

    <!-- Copy success notification shown via toast -->
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, reactive } from 'vue'
import { useRouter } from 'vue-router'
import DataTable from '@/components/common/DataTable.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import Modal from '@/components/common/Modal.vue'
import { licensesApi } from '@/api/licenses.api'
import { customersApi } from '@/api/customers.api'
import { useToast } from '@/composables/useToast'
import type { LicenseKey, Customer } from '@/types'

const router = useRouter()
const toast = useToast()
const columns = [
  { key: 'key', label: 'Key Prefix' },
  { key: 'customer', label: 'Customer' },
  { key: 'type', label: 'Type' },
  { key: 'activations', label: 'Activations' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: '' },
]

const licenses = ref<LicenseKey[]>([])
const allCustomers = ref<Customer[]>([])
const total = ref(0)
const page = ref(1)
const loading = ref(true)
const showGenerate = ref(false)
const generating = ref(false)
const form = reactive({ customerId: '', type: 'ONLINE', maxActivations: 1, expiresAt: '' })

async function load() {
  loading.value = true
  const { data } = await licensesApi.list({ page: page.value, limit: 20 })
  licenses.value = data.data ?? []
  total.value = data.total ?? 0
  loading.value = false
}

function onPage(p: number) { page.value = p; load() }

async function generate() {
  generating.value = true
  try {
    const payload = {
      customerId: form.customerId,
      type: form.type,
      maxActivations: form.maxActivations,
      expiresAt: form.expiresAt || undefined,
    }
    const { data } = await licensesApi.generate(payload)
    toast.success(`License key generated: ${data.key?.slice(0, 20)}…`)
    showGenerate.value = false
    load()
  } catch {
    toast.error('Failed to generate license')
  } finally {
    generating.value = false
  }
}

async function copyKey(lic: LicenseKey) {
  try {
    await navigator.clipboard.writeText(lic.key ?? lic.keyPrefix)
    toast.success('Key copied to clipboard')
  } catch {
    toast.error('Could not copy key')
  }
}

onMounted(async () => {
  const { data } = await customersApi.list({ limit: 100 })
  allCustomers.value = data.data ?? []
  await load()
})
</script>
