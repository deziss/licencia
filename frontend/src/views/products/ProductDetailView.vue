<template>
  <div class="space-y-6">
    <div class="flex items-center gap-3">
      <RouterLink to="/products" class="text-sm text-gray-500 hover:text-gray-700">← Products</RouterLink>
      <span class="text-gray-300">/</span>
      <h1 class="page-title">{{ product?.name ?? 'Loading…' }}</h1>
      <StatusBadge v-if="product" :status="product.status" />
    </div>

    <div v-if="loading" class="text-sm text-gray-400">Loading…</div>

    <template v-else-if="product">
      <!-- Product info card -->
      <div class="card p-6 space-y-4">
        <div class="flex justify-between">
          <h2 class="text-base font-semibold">Product Info</h2>
          <button class="btn-secondary text-sm" @click="editing = !editing">
            {{ editing ? 'Cancel' : 'Edit' }}
          </button>
        </div>
        <div v-if="!editing" class="grid grid-cols-2 gap-4 text-sm">
          <div><p class="text-gray-500">Name</p><p class="font-medium">{{ product.name }}</p></div>
          <div><p class="text-gray-500">Slug</p><p class="font-mono">{{ product.slug }}</p></div>
          <div class="col-span-2"><p class="text-gray-500">Description</p><p>{{ product.description || '—' }}</p></div>
        </div>
        <form v-else class="space-y-3" @submit.prevent="saveProduct">
          <div>
            <label class="label">Name</label>
            <input v-model="editForm.name" type="text" class="input mt-1" />
          </div>
          <div>
            <label class="label">Slug</label>
            <input v-model="editForm.slug" type="text" class="input mt-1" />
          </div>
          <div>
            <label class="label">Description</label>
            <textarea v-model="editForm.description" rows="2" class="input mt-1" />
          </div>
          <div class="flex gap-3">
            <button type="submit" class="btn-primary" :disabled="saving">{{ saving ? 'Saving…' : 'Save' }}</button>
            <button type="button" class="btn-secondary" @click="editing = false">Cancel</button>
          </div>
        </form>
      </div>

      <!-- Features -->
      <div class="card">
        <div class="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <h2 class="text-base font-semibold">Features</h2>
          <button class="btn-primary text-sm" @click="showAddFeature = true">+ Add Feature</button>
        </div>
        <table class="min-w-full divide-y divide-gray-100">
          <thead class="bg-gray-50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500">Key</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500">Name</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500">Type</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500">Reset</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500"></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 bg-white">
            <tr v-if="!features.length">
              <td colspan="5" class="px-6 py-8 text-center text-sm text-gray-400">No features defined.</td>
            </tr>
            <tr v-for="f in features" :key="f.id" class="hover:bg-gray-50">
              <td class="px-6 py-3 text-sm font-mono text-gray-900">{{ f.key }}</td>
              <td class="px-6 py-3 text-sm text-gray-700">{{ f.name }}</td>
              <td class="px-6 py-3"><span class="rounded bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">{{ f.type }}</span></td>
              <td class="px-6 py-3 text-sm text-gray-500">{{ f.resetCycle || '—' }}</td>
              <td class="px-6 py-3">
                <button class="text-xs text-red-500 hover:underline" @click="deleteFeature(f.id)">Remove</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <!-- Add Feature Modal -->
    <Modal v-model="showAddFeature" title="Add Feature">
      <form class="space-y-4">
        <div>
          <label class="label">Key <span class="text-gray-400">(e.g. seats, api_calls)</span></label>
          <input v-model="featureForm.key" type="text" required class="input mt-1" />
        </div>
        <div>
          <label class="label">Display Name</label>
          <input v-model="featureForm.name" type="text" required class="input mt-1" />
        </div>
        <div>
          <label class="label">Type</label>
          <select v-model="featureForm.type" class="input mt-1">
            <option value="BOOLEAN">BOOLEAN</option>
            <option value="LIMIT">LIMIT</option>
            <option value="METERED">METERED</option>
          </select>
        </div>
        <div>
          <label class="label">Reset Cycle <span class="text-gray-400">(optional)</span></label>
          <select v-model="featureForm.resetCycle" class="input mt-1">
            <option value="">None</option>
            <option value="MONTHLY">Monthly</option>
            <option value="ANNUAL">Annual</option>
          </select>
        </div>
      </form>
      <template #footer>
        <button class="btn-secondary" @click="showAddFeature = false">Cancel</button>
        <button class="btn-primary" @click="addFeature">Add Feature</button>
      </template>
    </Modal>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, reactive } from 'vue'
import { useRoute } from 'vue-router'
import StatusBadge from '@/components/common/StatusBadge.vue'
import Modal from '@/components/common/Modal.vue'
import { productsApi } from '@/api/products.api'
import { useToast } from '@/composables/useToast'
import type { Product, Feature, FeatureType } from '@/types'

const route = useRoute()
const toast = useToast()
const id = route.params.id as string

const product = ref<Product | null>(null)
const features = ref<Feature[]>([])
const loading = ref(true)
const editing = ref(false)
const saving = ref(false)
const showAddFeature = ref(false)

const editForm = reactive({ name: '', slug: '', description: '' })
const featureForm = reactive({ key: '', name: '', type: 'BOOLEAN' as FeatureType, resetCycle: '' })

async function load() {
  loading.value = true
  const [prod, feats] = await Promise.all([
    productsApi.get(id),
    productsApi.listFeatures(id),
  ])
  product.value = prod.data
  features.value = feats.data
  Object.assign(editForm, { name: prod.data.name, slug: prod.data.slug, description: prod.data.description || '' })
  loading.value = false
}

async function saveProduct() {
  saving.value = true
  try {
    const { data } = await productsApi.update(id, editForm)
    product.value = data
    editing.value = false
    toast.success('Product updated')
  } catch {
    toast.error('Failed to update')
  } finally {
    saving.value = false
  }
}

async function addFeature() {
  await productsApi.createFeature(id, featureForm)
  toast.success('Feature added')
  showAddFeature.value = false
  featureForm.key = ''; featureForm.name = ''; featureForm.type = 'BOOLEAN'; featureForm.resetCycle = ''
  const { data } = await productsApi.listFeatures(id)
  features.value = data
}

async function deleteFeature(featureId: string) {
  await productsApi.deleteFeature(id, featureId)
  toast.success('Feature removed')
  features.value = features.value.filter(f => f.id !== featureId)
}

onMounted(load)
</script>
