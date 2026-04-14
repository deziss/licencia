<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="page-title">Users</h1>
        <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Every user on the platform, across all tenants.
        </p>
      </div>
    </div>

    <!-- Filters -->
    <div class="card p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
      <div>
        <label class="label text-xs">Search</label>
        <input
          v-model="filters.search"
          type="text"
          placeholder="Email or name…"
          class="input mt-1"
          @input="debouncedReload"
        />
      </div>
      <div>
        <label class="label text-xs">Tenant</label>
        <select v-model="filters.tenantId" class="input mt-1" @change="reload">
          <option value="">All tenants</option>
          <option v-for="t in tenants" :key="t.id" :value="t.id">{{ t.name }}</option>
        </select>
      </div>
      <div>
        <label class="label text-xs">Role</label>
        <select v-model="filters.role" class="input mt-1" @change="reload">
          <option value="">Any role</option>
          <option value="SUPERADMIN">SUPERADMIN</option>
          <option value="TENANT_ADMIN">TENANT_ADMIN</option>
          <option value="TENANT_MEMBER">TENANT_MEMBER</option>
          <option value="CUSTOMER">CUSTOMER</option>
        </select>
      </div>
      <div>
        <label class="label text-xs">Status</label>
        <select v-model="filters.status" class="input mt-1" @change="reload">
          <option value="">Any status</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="INACTIVE">INACTIVE</option>
          <option value="BANNED">BANNED</option>
          <option value="PENDING_VERIFICATION">PENDING_VERIFICATION</option>
        </select>
      </div>
    </div>

    <!-- Table -->
    <div class="card overflow-hidden">
      <div class="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700">
        <h2 class="text-base font-semibold text-gray-900 dark:text-white">
          {{ total }} {{ total === 1 ? 'user' : 'users' }}
          <span v-if="activeFilterSummary" class="ml-2 text-xs font-normal text-gray-500 dark:text-gray-400">
            · {{ activeFilterSummary }}
          </span>
        </h2>
      </div>
      <table class="min-w-full divide-y divide-gray-100 dark:divide-gray-700">
        <thead class="bg-gray-50 dark:bg-gray-700/50">
          <tr>
            <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">User</th>
            <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Role</th>
            <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Status</th>
            <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Tenants</th>
            <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Last seen</th>
            <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Joined</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100 dark:divide-gray-700 bg-white dark:bg-gray-800">
          <tr v-if="loading">
            <td colspan="6" class="px-6 py-10 text-center text-sm text-gray-400 dark:text-gray-500">Loading…</td>
          </tr>
          <tr v-else-if="!users.length">
            <td colspan="6" class="px-6 py-10 text-center text-sm text-gray-400 dark:text-gray-500">
              No users match those filters.
            </td>
          </tr>
          <tr v-for="u in users" :key="u.id" class="hover:bg-gray-50 dark:hover:bg-gray-700/50">
            <td class="px-6 py-3">
              <div class="flex items-center gap-3">
                <div class="h-8 w-8 rounded-full bg-brand-600 flex items-center justify-center text-white text-xs font-medium uppercase shrink-0">
                  {{ initials(u) }}
                </div>
                <div class="min-w-0">
                  <p class="truncate text-sm font-medium text-gray-900 dark:text-white">{{ u.displayName || '—' }}</p>
                  <p class="truncate text-xs text-gray-500 dark:text-gray-400">{{ u.email }}</p>
                </div>
              </div>
            </td>
            <td class="px-6 py-3">
              <span
                class="rounded px-2 py-0.5 text-xs font-mono font-medium"
                :class="roleClass(u.role)"
              >{{ u.role }}</span>
            </td>
            <td class="px-6 py-3"><StatusBadge :status="u.status" /></td>
            <td class="px-6 py-3">
              <div v-if="u.tenantMembers.length" class="flex flex-wrap gap-1.5">
                <span
                  v-for="m in u.tenantMembers"
                  :key="m.tenant.id"
                  class="rounded bg-gray-100 dark:bg-gray-700 px-2 py-0.5 text-xs text-gray-700 dark:text-gray-300"
                  :title="`${m.role} of ${m.tenant.name}`"
                >{{ m.tenant.name }}</span>
              </div>
              <span v-else class="text-xs text-gray-400 dark:text-gray-500">—</span>
            </td>
            <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">
              {{ u.lastLoginAt ? formatRelative(u.lastLoginAt) : 'Never' }}
            </td>
            <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ formatDate(u.createdAt) }}</td>
          </tr>
        </tbody>
      </table>

      <!-- Pagination -->
      <div v-if="total > 0" class="flex items-center justify-between border-t border-gray-100 dark:border-gray-700 px-6 py-3">
        <p class="text-sm text-gray-500 dark:text-gray-400">
          Showing {{ (page - 1) * limit + 1 }}–{{ Math.min(page * limit, total) }} of {{ total }}
        </p>
        <div class="flex gap-2">
          <button class="btn-secondary text-xs py-1" :disabled="page <= 1" @click="onPage(page - 1)">← Prev</button>
          <button class="btn-secondary text-xs py-1" :disabled="page * limit >= total" @click="onPage(page + 1)">Next →</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import { adminApi } from '@/api/admin.api'
import { tenantsApi } from '@/api/tenants.api'
import { useToast } from '@/composables/useToast'
import type { AdminUser, PlatformRole, UserStatus, Tenant } from '@/types'

const toast = useToast()

const users = ref<AdminUser[]>([])
const tenants = ref<Tenant[]>([])
const total = ref(0)
const page = ref(1)
const limit = 20
const loading = ref(true)

const filters = reactive<{
  search: string
  tenantId: string
  role: PlatformRole | ''
  status: UserStatus | ''
}>({
  search: '',
  tenantId: '',
  role: '',
  status: '',
})

const activeFilterSummary = computed(() => {
  const parts: string[] = []
  if (filters.search) parts.push(`"${filters.search}"`)
  if (filters.tenantId) {
    const t = tenants.value.find((x) => x.id === filters.tenantId)
    if (t) parts.push(`tenant: ${t.name}`)
  }
  if (filters.role) parts.push(`role: ${filters.role}`)
  if (filters.status) parts.push(`status: ${filters.status}`)
  return parts.join(' · ')
})

let debounceTimer: ReturnType<typeof setTimeout> | null = null
function debouncedReload() {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    page.value = 1
    load()
  }, 300)
}

function reload() {
  page.value = 1
  load()
}

function onPage(p: number) {
  page.value = p
  load()
}

async function load() {
  loading.value = true
  try {
    const { data } = await adminApi.listUsers({
      page: page.value,
      limit,
      search: filters.search || undefined,
      tenantId: filters.tenantId || undefined,
      role: filters.role || undefined,
      status: filters.status || undefined,
    })
    users.value = data.data ?? []
    total.value = data.total ?? 0
  } catch {
    toast.error('Failed to load users')
    users.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

async function loadTenants() {
  try {
    const { data } = await tenantsApi.list({ limit: 100 })
    tenants.value = data.data ?? []
  } catch {
    // non-blocking — filter just won't be populated
  }
}

function initials(u: AdminUser) {
  const source = u.displayName || u.email || '?'
  return source.slice(0, 2).toUpperCase()
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function formatRelative(d: string) {
  const diff = Date.now() - new Date(d).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`
  return formatDate(d)
}

function roleClass(role: PlatformRole) {
  switch (role) {
    case 'SUPERADMIN': return 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300'
    case 'TENANT_ADMIN': return 'bg-brand-100 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300'
    case 'TENANT_MEMBER': return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
    case 'CUSTOMER': return 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
    default: return 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
  }
}

onMounted(() => {
  loadTenants()
  load()
})
</script>
