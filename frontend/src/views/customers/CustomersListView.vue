<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="page-title">Customers</h1>
      <button class="btn-primary" @click="showCreate = true">+ New Customer</button>
    </div>

    <DataTable
      :columns="columns"
      :rows="customers"
      :total="total"
      :page="page"
      :limit="20"
      :loading="loading"
      searchable
      clickable
      @search="onSearch"
      @page-change="onPage"
      @row-click="(r) => router.push(`/customers/${(r as Customer).id}`)"
    >
      <template #header>
        <h2 class="text-base font-semibold text-gray-900 dark:text-white">All Customers</h2>
      </template>
      <template #default="{ row }">
        <td class="px-6 py-3">
          <div class="flex items-center gap-3">
            <div class="h-8 w-8 rounded-full bg-brand-100 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300 flex items-center justify-center text-sm font-medium uppercase">
              {{ (row as Customer).name?.charAt(0) || '?' }}
            </div>
            <div>
              <p class="text-sm font-medium text-gray-900 dark:text-white">{{ (row as Customer).name }}</p>
              <p class="text-xs text-gray-500 dark:text-gray-400">{{ (row as Customer).email }}</p>
            </div>
          </div>
        </td>
        <td class="px-6 py-3 text-sm font-mono text-gray-500 dark:text-gray-400">{{ (row as Customer).externalId || '—' }}</td>
        <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ formatDate((row as Customer).createdAt) }}</td>
      </template>
    </DataTable>

    <Modal v-model="showCreate" title="New Customer">
      <form class="space-y-4">
        <div>
          <label class="label">Name</label>
          <input v-model="form.name" type="text" required class="input mt-1" />
        </div>
        <div>
          <label class="label">Email</label>
          <input v-model="form.email" type="email" required class="input mt-1" />
        </div>
        <div>
          <label class="label">External ID <span class="text-gray-400 dark:text-gray-500">(optional)</span></label>
          <input v-model="form.externalId" type="text" class="input mt-1" placeholder="user_123" />
        </div>
      </form>
      <template #footer>
        <button class="btn-secondary" @click="showCreate = false">Cancel</button>
        <button class="btn-primary" :disabled="creating" @click="createCustomer">
          {{ creating ? 'Creating…' : 'Create Customer' }}
        </button>
      </template>
    </Modal>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, reactive } from 'vue'
import { useRouter } from 'vue-router'
import DataTable from '@/components/common/DataTable.vue'
import Modal from '@/components/common/Modal.vue'
import { customersApi } from '@/api/customers.api'
import { useToast } from '@/composables/useToast'
import type { Customer } from '@/types'

const router = useRouter()
const toast = useToast()
const columns = [
  { key: 'name', label: 'Customer' },
  { key: 'externalId', label: 'External ID' },
  { key: 'createdAt', label: 'Joined' },
]

const customers = ref<Customer[]>([])
const total = ref(0)
const page = ref(1)
const loading = ref(true)
const search = ref('')
const showCreate = ref(false)
const creating = ref(false)
const form = reactive({ name: '', email: '', externalId: '' })

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

async function load() {
  loading.value = true
  const { data } = await customersApi.list({ page: page.value, limit: 20, search: search.value || undefined })
  customers.value = data.data ?? []
  total.value = data.total ?? 0
  loading.value = false
}

function onSearch(q: string) { search.value = q; page.value = 1; load() }
function onPage(p: number) { page.value = p; load() }

async function createCustomer() {
  creating.value = true
  try {
    await customersApi.create(form)
    toast.success('Customer created')
    showCreate.value = false
    form.name = ''; form.email = ''; form.externalId = ''
    load()
  } catch {
    toast.error('Failed to create customer')
  } finally {
    creating.value = false
  }
}

onMounted(load)
</script>
