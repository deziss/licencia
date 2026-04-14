<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="page-title">Tenants</h1>
      <button class="btn-primary" @click="showCreate = true">+ New Tenant</button>
    </div>

    <DataTable
      :columns="columns"
      :rows="tenants"
      :total="total"
      :page="page"
      :limit="limit"
      :loading="loading"
      searchable
      clickable
      @search="onSearch"
      @page-change="onPage"
      @row-click="(r) => router.push(`/admin/tenants/${(r as Tenant).id}`)"
    >
      <template #header>
        <h2 class="text-base font-semibold text-gray-900 dark:text-white">All Tenants</h2>
      </template>
      <template #default="{ row }">
        <td class="px-6 py-3 text-sm font-medium text-gray-900 dark:text-white">{{ (row as Tenant).name }}</td>
        <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400 font-mono">{{ (row as Tenant).slug }}</td>
        <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ (row as Tenant).billingEmail }}</td>
        <td class="px-6 py-3"><StatusBadge :status="(row as Tenant).status" /></td>
        <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ formatDate((row as Tenant).createdAt) }}</td>
      </template>
    </DataTable>

    <!-- Create Modal -->
    <Modal v-model="showCreate" title="Create Tenant">
      <div class="space-y-4">
        <div>
          <label class="label">Name</label>
          <input v-model="form.name" type="text" required class="input mt-1" />
        </div>
        <div>
          <label class="label">Slug</label>
          <input v-model="form.slug" type="text" required class="input mt-1" placeholder="acme-corp" />
        </div>
        <div>
          <label class="label">Billing Email</label>
          <input v-model="form.billingEmail" type="email" required class="input mt-1" />
        </div>
        <p v-if="createError" class="text-sm text-red-600">{{ createError }}</p>
      </div>
      <template #footer>
        <button class="btn-secondary" @click="showCreate = false">Cancel</button>
        <button class="btn-primary" :disabled="creating" @click="createTenant">
          {{ creating ? 'Creating…' : 'Create Tenant' }}
        </button>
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
import { tenantsApi } from '@/api/tenants.api'
import { useToast } from '@/composables/useToast'
import type { Tenant } from '@/types'

const router = useRouter()
const toast = useToast()

const columns = [
  { key: 'name', label: 'Name' },
  { key: 'slug', label: 'Slug' },
  { key: 'billingEmail', label: 'Billing Email' },
  { key: 'status', label: 'Status' },
  { key: 'createdAt', label: 'Created' },
]

const tenants = ref<Tenant[]>([])
const total = ref(0)
const page = ref(1)
const limit = 20
const loading = ref(true)
const search = ref('')
const showCreate = ref(false)
const creating = ref(false)
const createError = ref('')
const form = reactive({ name: '', slug: '', billingEmail: '' })

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

async function load() {
  loading.value = true
  try {
    const { data } = await tenantsApi.list({ page: page.value, limit, search: search.value || undefined })
    tenants.value = data.data ?? []
    total.value = data.total ?? 0
  } catch {
    toast.error('Failed to load tenants')
    tenants.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function onSearch(q: string) { search.value = q; page.value = 1; load() }
function onPage(p: number) { page.value = p; load() }

async function createTenant() {
  createError.value = ''
  creating.value = true
  try {
    await tenantsApi.create(form)
    toast.success('Tenant created')
    showCreate.value = false
    form.name = ''; form.slug = ''; form.billingEmail = ''
    load()
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    createError.value = err?.response?.data?.message || 'Failed to create tenant'
  } finally {
    creating.value = false
  }
}

onMounted(load)
</script>
