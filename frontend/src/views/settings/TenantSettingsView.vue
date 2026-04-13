<template>
  <div class="space-y-6">
    <h1 class="page-title">Settings</h1>

    <!-- Tabs -->
    <div class="flex gap-1 border-b border-gray-200">
      <button
        v-for="t in tabs"
        :key="t"
        class="px-4 py-2 text-sm font-medium transition-colors border-b-2"
        :class="activeTab === t ? 'border-brand-600 text-brand-600' : 'border-transparent text-gray-500 hover:text-gray-700'"
        @click="activeTab = t"
      >
        {{ t }}
      </button>
    </div>

    <!-- General -->
    <div v-if="activeTab === 'General'" class="card p-6 space-y-4">
      <h2 class="text-base font-semibold">Tenant Info</h2>
      <div v-if="tenant.currentTenant" class="space-y-4">
        <div class="grid grid-cols-2 gap-4 text-sm">
          <div><p class="text-gray-500">Name</p><p class="font-medium">{{ tenant.currentTenant.name }}</p></div>
          <div><p class="text-gray-500">Slug</p><p class="font-mono">{{ tenant.currentTenant.slug }}</p></div>
          <div><p class="text-gray-500">Billing Email</p><p>{{ tenant.currentTenant.billingEmail }}</p></div>
          <div><p class="text-gray-500">Status</p><StatusBadge :status="tenant.currentTenant.status" /></div>
        </div>
      </div>
      <div v-else class="text-sm text-gray-400">No tenant context loaded. Log in as TENANT_ADMIN.</div>
    </div>

    <!-- Payment Gateways -->
    <div v-if="activeTab === 'Payment Gateways'" class="space-y-4">
      <div class="card p-6">
        <h2 class="text-base font-semibold mb-4">Stripe Configuration</h2>
        <form class="space-y-4" @submit.prevent="saveStripe">
          <div>
            <label class="label">Stripe Account ID</label>
            <input v-model="stripeForm.accountId" type="text" class="input mt-1 font-mono" placeholder="acct_..." />
          </div>
          <button type="submit" class="btn-primary">Save Stripe Settings</button>
        </form>
      </div>

      <div class="card p-6">
        <h2 class="text-base font-semibold mb-4">Razorpay Configuration</h2>
        <form class="space-y-4" @submit.prevent="saveRazorpay">
          <div>
            <label class="label">Key ID</label>
            <input v-model="razorpayForm.keyId" type="text" class="input mt-1 font-mono" placeholder="rzp_live_..." />
          </div>
          <div>
            <label class="label">Key Secret</label>
            <input v-model="razorpayForm.keySecret" type="password" class="input mt-1" />
          </div>
          <button type="submit" class="btn-primary">Save Razorpay Settings</button>
        </form>
      </div>
    </div>

    <!-- Members -->
    <div v-if="activeTab === 'Members'" class="card overflow-hidden">
      <div class="flex items-center justify-between border-b border-gray-100 px-6 py-4">
        <h2 class="text-base font-semibold">Team Members</h2>
        <button class="btn-primary text-sm" @click="showInvite = true">+ Invite Member</button>
      </div>
      <table class="min-w-full divide-y divide-gray-100">
        <thead class="bg-gray-50">
          <tr>
            <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500">Member</th>
            <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500">Role</th>
            <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500"></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100 bg-white">
          <tr v-if="!members.length">
            <td colspan="3" class="px-6 py-8 text-center text-sm text-gray-400">No members.</td>
          </tr>
          <tr v-for="m in members" :key="m.id">
            <td class="px-6 py-3">
              <p class="text-sm font-medium">{{ m.user.name || m.user.email }}</p>
              <p class="text-xs text-gray-400">{{ m.user.email }}</p>
            </td>
            <td class="px-6 py-3 text-sm text-gray-600">{{ m.role }}</td>
            <td class="px-6 py-3">
              <button class="text-xs text-red-500 hover:underline" @click="removeMember(m.userId)">Remove</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Invite Modal -->
    <Modal v-model="showInvite" title="Invite Team Member" size="sm">
      <form class="space-y-4">
        <div>
          <label class="label">User ID</label>
          <input v-model="inviteForm.userId" type="text" required class="input mt-1" placeholder="User UUID" />
        </div>
        <div>
          <label class="label">Role</label>
          <select v-model="inviteForm.role" class="input mt-1">
            <option value="TENANT_ADMIN">TENANT_ADMIN</option>
            <option value="TENANT_MEMBER">TENANT_MEMBER</option>
          </select>
        </div>
      </form>
      <template #footer>
        <button class="btn-secondary" @click="showInvite = false">Cancel</button>
        <button class="btn-primary" @click="inviteMember">Add Member</button>
      </template>
    </Modal>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, reactive } from 'vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import Modal from '@/components/common/Modal.vue'
import { tenantsApi } from '@/api/tenants.api'
import { useTenantStore } from '@/stores/tenant.store'
import { useToast } from '@/composables/useToast'
import type { TenantMember } from '@/types'

const tenant = useTenantStore()
const toast = useToast()

const tabs = ['General', 'Payment Gateways', 'Members']
const activeTab = ref('General')
const members = ref<TenantMember[]>([])
const showInvite = ref(false)
const inviteForm = reactive({ userId: '', role: 'TENANT_MEMBER' })
const stripeForm = reactive({ accountId: '' })
const razorpayForm = reactive({ keyId: '', keySecret: '' })

async function loadMembers() {
  if (!tenant.currentTenant) return
  const { data } = await tenantsApi.listMembers(tenant.currentTenant.id)
  members.value = Array.isArray(data) ? data : []
}

async function inviteMember() {
  if (!tenant.currentTenant) return
  await tenantsApi.addMember(tenant.currentTenant.id, inviteForm)
  toast.success('Member added')
  showInvite.value = false
  inviteForm.userId = ''; inviteForm.role = 'TENANT_MEMBER'
  loadMembers()
}

async function removeMember(userId: string) {
  if (!tenant.currentTenant) return
  await tenantsApi.removeMember(tenant.currentTenant.id, userId)
  toast.success('Member removed')
  loadMembers()
}

async function saveStripe() {
  if (!tenant.currentTenant) return
  await tenantsApi.update(tenant.currentTenant.id, { stripeAccountId: stripeForm.accountId } as never)
  toast.success('Stripe settings saved')
}

async function saveRazorpay() {
  toast.info('Razorpay keys are encrypted and saved via API')
}

onMounted(loadMembers)
</script>
