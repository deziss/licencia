<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="page-title">Products</h1>
      <button class="btn-primary" @click="showCreate = true">+ New Product</button>
    </div>

    <DataTable
      :columns="columns"
      :rows="products"
      :total="total"
      :page="page"
      :limit="20"
      :loading="loading"
      searchable
      clickable
      @search="onSearch"
      @page-change="onPage"
      @row-click="(r) => router.push(`/products/${(r as Product).id}`)"
    >
      <template #header>
        <h2 class="text-base font-semibold text-gray-900 dark:text-white">All Products</h2>
      </template>
      <template #default="{ row }">
        <td class="px-6 py-3 text-sm font-medium text-gray-900 dark:text-white">{{ (row as Product).name }}</td>
        <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400 font-mono">{{ (row as Product).slug }}</td>
        <td class="px-6 py-3"><StatusBadge :status="(row as Product).status" /></td>
        <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ formatDate((row as Product).createdAt) }}</td>
        <td class="px-6 py-3">
          <button class="text-xs text-red-500 hover:underline" @click.stop="confirmDelete((row as Product))">Delete</button>
        </td>
      </template>
    </DataTable>

    <Modal v-model="showCreate" title="New Product">
      <form class="space-y-4" @submit.prevent="createProduct">
        <div>
          <label class="label">Name</label>
          <input v-model="form.name" type="text" required class="input mt-1" />
        </div>
        <div>
          <label class="label">Slug</label>
          <input v-model="form.slug" type="text" required class="input mt-1" placeholder="my-app" />
        </div>
        <div>
          <label class="label">Description</label>
          <textarea v-model="form.description" rows="2" class="input mt-1" />
        </div>
        <p v-if="createError" class="text-sm text-red-600">{{ createError }}</p>
      </form>
      <template #footer>
        <button class="btn-secondary" @click="showCreate = false">Cancel</button>
        <button class="btn-primary" :disabled="creating" @click="createProduct">
          {{ creating ? 'Creating…' : 'Create Product' }}
        </button>
      </template>
    </Modal>

    <ConfirmDialog
      v-model="showDelete"
      title="Delete Product"
      :message="`Delete '${deleteTarget?.name}'? This cannot be undone.`"
      confirm-label="Delete"
      @confirm="deleteProduct"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, reactive } from 'vue'
import { useRouter } from 'vue-router'
import DataTable from '@/components/common/DataTable.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import Modal from '@/components/common/Modal.vue'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import { productsApi } from '@/api/products.api'
import { useToast } from '@/composables/useToast'
import type { Product } from '@/types'

const router = useRouter()
const toast = useToast()

const columns = [
  { key: 'name', label: 'Name' },
  { key: 'slug', label: 'Slug' },
  { key: 'status', label: 'Status' },
  { key: 'createdAt', label: 'Created' },
  { key: 'actions', label: '' },
]

const products = ref<Product[]>([])
const total = ref(0)
const page = ref(1)
const loading = ref(true)
const search = ref('')
const showCreate = ref(false)
const creating = ref(false)
const createError = ref('')
const showDelete = ref(false)
const deleteTarget = ref<Product | null>(null)
const form = reactive({ name: '', slug: '', description: '' })

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

async function load() {
  loading.value = true
  const { data } = await productsApi.list({ page: page.value, limit: 20, search: search.value || undefined })
  products.value = data.data ?? []
  total.value = data.total ?? 0
  loading.value = false
}

function onSearch(q: string) { search.value = q; page.value = 1; load() }
function onPage(p: number) { page.value = p; load() }
function confirmDelete(p: Product) { deleteTarget.value = p; showDelete.value = true }

async function createProduct() {
  createError.value = ''
  creating.value = true
  try {
    await productsApi.create(form)
    toast.success('Product created')
    showCreate.value = false
    form.name = ''; form.slug = ''; form.description = ''
    load()
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    createError.value = err?.response?.data?.message || 'Failed'
  } finally {
    creating.value = false
  }
}

async function deleteProduct() {
  if (!deleteTarget.value) return
  await productsApi.delete(deleteTarget.value.id)
  toast.success('Product deleted')
  load()
}

onMounted(load)
</script>
