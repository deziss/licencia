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
        <h2 class="text-base font-semibold text-gray-900 dark:text-white">All Licenses</h2>
      </template>
      <template #default="{ row }">
        <td class="px-6 py-3 text-sm font-mono text-gray-900 dark:text-gray-100">{{ (row as LicenseKey).keyPrefix }}…</td>
        <td class="px-6 py-3 text-sm text-gray-600 dark:text-gray-400">{{ (row as LicenseKey).customer?.email }}</td>
        <td class="px-6 py-3">
          <span class="rounded bg-gray-100 dark:bg-gray-700 px-2 py-0.5 text-xs font-medium text-gray-600 dark:text-gray-300">{{ (row as LicenseKey).type }}</span>
        </td>
        <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ (row as LicenseKey).activationCount }}/{{ (row as LicenseKey).maxActivations }}</td>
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
          <label class="label">Expires At <span class="text-gray-400 dark:text-gray-500">(optional)</span></label>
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

    <!-- Generated Key Modal — shown once after creation -->
    <Modal v-model="showKeyResult" title="License Key Generated" size="md">
      <div class="space-y-4">
        <div class="rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-700 dark:bg-amber-900/20 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
          Save this key now — the full key is only shown once and cannot be retrieved later.
        </div>
        <div>
          <label class="label mb-1">Full License Key</label>
          <div class="flex items-center gap-2 mt-1">
            <code class="flex-1 rounded-lg bg-gray-100 dark:bg-gray-700 px-4 py-3 text-sm font-mono text-gray-900 dark:text-gray-100 break-all select-all">{{ generatedKey }}</code>
            <button
              class="shrink-0 btn-secondary"
              @click="copyGeneratedKey"
            >
              {{ keyCopied ? '✓ Copied' : 'Copy' }}
            </button>
          </div>
        </div>
      </div>
      <template #footer>
        <button class="btn-primary" @click="showKeyResult = false">Done</button>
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

// Generated key reveal state
const showKeyResult = ref(false)
const generatedKey = ref('')
const keyCopied = ref(false)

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

    showGenerate.value = false
    // Reset form
    form.customerId = ''; form.type = 'ONLINE'; form.maxActivations = 1; form.expiresAt = ''

    if (data.key) {
      // Show full key in the reveal modal
      generatedKey.value = data.key
      keyCopied.value = false
      showKeyResult.value = true
    } else {
      toast.success('License key generated')
    }

    load()
  } catch {
    toast.error('Failed to generate license')
  } finally {
    generating.value = false
  }
}

function copyToClipboard(text: string): boolean {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).catch(() => {})
    return true
  }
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

function copyGeneratedKey() {
  const ok = copyToClipboard(generatedKey.value)
  if (ok) {
    keyCopied.value = true
    setTimeout(() => { keyCopied.value = false }, 2000)
  } else {
    toast.error('Copy failed — select the key and copy manually')
  }
}

function copyKey(lic: LicenseKey) {
  const value = lic.key ?? lic.keyPrefix
  if (!value) { toast.error('No key available to copy'); return }
  const ok = copyToClipboard(value)
  if (ok) toast.success(lic.key ? 'Full key copied' : 'Key prefix copied')
  else toast.error('Copy failed — select the key manually')
}

onMounted(async () => {
  const { data } = await customersApi.list({ limit: 100 })
  allCustomers.value = data.data ?? []
  await load()
})
</script>
