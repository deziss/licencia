<template>
  <div class="space-y-6">
    <div class="flex items-center gap-3">
      <RouterLink to="/products" class="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300">← Products</RouterLink>
      <span class="text-gray-300 dark:text-gray-600">/</span>
      <h1 class="page-title">{{ product?.name ?? 'Loading…' }}</h1>
      <StatusBadge v-if="product" :status="product.status" />
    </div>

    <div v-if="loading" class="text-sm text-gray-400 dark:text-gray-500">Loading…</div>

    <template v-else-if="product">
      <div class="card p-6 space-y-4">
        <div class="flex justify-between items-center">
          <h2 class="text-base font-semibold">Product Info</h2>
          <div class="flex items-center gap-2">
            <template v-if="!editing">
              <button
                v-if="product.status === 'DRAFT'"
                class="btn-primary text-sm"
                :disabled="statusChanging"
                @click="publish"
              >
                {{ statusChanging ? 'Publishing…' : 'Publish' }}
              </button>
              <button
                v-else-if="product.status === 'ARCHIVED'"
                class="btn-secondary text-sm"
                :disabled="statusChanging"
                @click="restore"
              >
                {{ statusChanging ? 'Restoring…' : 'Restore' }}
              </button>
              <button
                v-if="product.status === 'ACTIVE'"
                class="text-sm text-red-600 hover:underline px-2"
                :disabled="statusChanging"
                @click="showArchiveConfirm = true"
              >
                Archive
              </button>
            </template>
            <button class="btn-secondary text-sm" @click="editing = !editing">
              {{ editing ? 'Cancel' : 'Edit' }}
            </button>
          </div>
        </div>
        <div v-if="!editing" class="grid grid-cols-2 gap-4 text-sm">
          <div><p class="text-gray-500 dark:text-gray-400">Name</p><p class="font-medium">{{ product.name }}</p></div>
          <div><p class="text-gray-500 dark:text-gray-400">Slug</p><p class="font-mono">{{ product.slug }}</p></div>
          <div class="col-span-2"><p class="text-gray-500 dark:text-gray-400">Description</p><p>{{ product.description || '—' }}</p></div>
        </div>
        <form v-else class="space-y-3" @submit.prevent="saveProduct">
          <div>
            <label class="label">Name</label>
            <input v-model="editForm.name" type="text" class="input mt-1" />
          </div>
          <div>
            <label class="label">Slug <span class="text-gray-400 dark:text-gray-500 font-normal">(read-only)</span></label>
            <input :value="editForm.slug" type="text" class="input mt-1 bg-gray-50 dark:bg-gray-700/50 text-gray-400 dark:text-gray-500 cursor-not-allowed" readonly />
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

      <div class="card">
        <div class="flex items-center justify-between border-b border-gray-100 dark:border-gray-700 px-6 py-4">
          <h2 class="text-base font-semibold">Features</h2>
          <button class="btn-primary text-sm" @click="showAddFeature = true">+ Add Feature</button>
        </div>
        <table class="min-w-full divide-y divide-gray-100 dark:divide-gray-700">
          <thead class="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Key</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Name</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Type</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Reset</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400"></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-700 bg-white dark:bg-gray-800">
            <tr v-if="!features.length">
              <td colspan="5" class="px-6 py-8 text-center text-sm text-gray-400 dark:text-gray-500">No features defined.</td>
            </tr>
            <tr v-for="f in features" :key="f.id" class="hover:bg-gray-50 dark:hover:bg-gray-700/50">
              <td class="px-6 py-3 text-sm font-mono text-gray-900 dark:text-white">{{ f.key }}</td>
              <td class="px-6 py-3 text-sm text-gray-700 dark:text-gray-300">{{ f.name }}</td>
              <td class="px-6 py-3"><span class="rounded bg-gray-100 dark:bg-gray-700 px-2 py-0.5 text-xs font-medium text-gray-700 dark:text-gray-300">{{ f.type }}</span></td>
              <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ f.resetCycle || '—' }}</td>
              <td class="px-6 py-3">
                <button class="text-xs text-red-500 hover:underline" @click="deleteFeature(f.id)">Remove</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <Modal v-model="showArchiveConfirm" title="Archive Product" size="sm">
      <p class="text-sm text-gray-600 dark:text-gray-400">
        Archiving <strong>{{ product?.name }}</strong> will hide it from new plan selections.
        Existing plans and subscriptions are not affected.
      </p>
      <template #footer>
        <button class="btn-secondary" @click="showArchiveConfirm = false">Cancel</button>
        <button class="bg-red-600 hover:bg-red-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors" :disabled="statusChanging" @click="archive">
          {{ statusChanging ? 'Archiving…' : 'Archive Product' }}
        </button>
      </template>
    </Modal>

    <Modal v-model="showAddFeature" title="Add Feature">
      <form class="space-y-4">
        <div>
          <label class="label">Key <span class="text-gray-400 dark:text-gray-500">(e.g. seats, api_calls)</span></label>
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
          <label class="label">Reset Cycle <span class="text-gray-400 dark:text-gray-500">(optional)</span></label>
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
const statusChanging = ref(false)
const showAddFeature = ref(false)
const showArchiveConfirm = ref(false)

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

async function publish() {
  statusChanging.value = true
  try {
    const { data } = await productsApi.update(id, { status: 'ACTIVE' })
    product.value = data
    toast.success('Product published')
  } catch {
    toast.error('Failed to publish product')
  } finally {
    statusChanging.value = false
  }
}

async function archive() {
  statusChanging.value = true
  try {
    await productsApi.delete(id)
    product.value = { ...product.value!, status: 'ARCHIVED' }
    showArchiveConfirm.value = false
    toast.success('Product archived')
  } catch {
    toast.error('Failed to archive product')
  } finally {
    statusChanging.value = false
  }
}

async function restore() {
  statusChanging.value = true
  try {
    const { data } = await productsApi.update(id, { status: 'DRAFT' })
    product.value = data
    toast.success('Product restored to Draft')
  } catch {
    toast.error('Failed to restore product')
  } finally {
    statusChanging.value = false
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
