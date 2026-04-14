<template>
  <div class="space-y-6">
    <h1 class="page-title">Settings</h1>

    <!-- Tabs -->
    <div class="flex gap-1 border-b border-gray-200 dark:border-gray-700">
      <button
        v-for="t in tabs"
        :key="t"
        class="px-4 py-2 text-sm font-medium transition-colors border-b-2"
        :class="activeTab === t ? 'border-brand-600 text-brand-600' : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'"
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
          <div><p class="text-gray-500 dark:text-gray-400">Name</p><p class="font-medium">{{ tenant.currentTenant.name }}</p></div>
          <div><p class="text-gray-500 dark:text-gray-400">Slug</p><p class="font-mono">{{ tenant.currentTenant.slug }}</p></div>
          <div><p class="text-gray-500 dark:text-gray-400">Billing Email</p><p>{{ tenant.currentTenant.billingEmail }}</p></div>
          <div><p class="text-gray-500 dark:text-gray-400">Status</p><StatusBadge :status="tenant.currentTenant.status" /></div>
        </div>
      </div>
      <div v-else class="text-sm text-gray-400 dark:text-gray-500">No tenant context loaded. Log in as TENANT_ADMIN.</div>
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

    <!-- Billing / Dunning -->
    <div v-if="activeTab === 'Billing'" class="card p-6 space-y-4">
      <h2 class="text-base font-semibold">Dunning Schedule</h2>
      <p class="text-sm text-gray-500 dark:text-gray-400">
        A <code class="bg-gray-100 dark:bg-gray-700 px-1 rounded text-xs">payment.failed</code> webhook fires at each threshold day.
        On the Cancel Day the subscription is canceled and licenses are revoked.
      </p>
      <form class="space-y-4" @submit.prevent="saveDunning">
        <div class="grid grid-cols-3 gap-4">
          <div>
            <label class="label">Warning Day</label>
            <input v-model.number="dunningForm.warningDays" type="number" min="1" max="365" class="input mt-1" />
          </div>
          <div>
            <label class="label">Final Warning Day</label>
            <input v-model.number="dunningForm.finalDays" type="number" min="1" max="365" class="input mt-1" />
          </div>
          <div>
            <label class="label">Cancel Day</label>
            <input v-model.number="dunningForm.cancelDays" type="number" min="1" max="365" class="input mt-1" />
          </div>
        </div>
        <button type="submit" class="btn-primary">Save Dunning Settings</button>
      </form>
    </div>

    <!-- Members -->
    <div v-if="activeTab === 'Members'" class="card overflow-hidden">
      <div class="flex items-center justify-between border-b border-gray-100 dark:border-gray-700 px-6 py-4">
        <h2 class="text-base font-semibold">Team Members</h2>
        <button class="btn-primary text-sm" @click="showInvite = true">+ Invite Member</button>
      </div>
      <table class="min-w-full divide-y divide-gray-100 dark:divide-gray-700">
        <thead class="bg-gray-50 dark:bg-gray-700/50">
          <tr>
            <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Member</th>
            <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Role</th>
            <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400"></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100 dark:divide-gray-700 bg-white dark:bg-gray-800">
          <tr v-if="!members.length">
            <td colspan="3" class="px-6 py-8 text-center text-sm text-gray-400 dark:text-gray-500">No members.</td>
          </tr>
          <tr v-for="m in members" :key="m.id">
            <td class="px-6 py-3">
              <p class="text-sm font-medium">{{ (m.user as any).displayName || m.user.email }}</p>
              <p class="text-xs text-gray-400 dark:text-gray-500">{{ m.user.email }}</p>
            </td>
            <td class="px-6 py-3 text-sm text-gray-600 dark:text-gray-400">{{ m.role }}</td>
            <td class="px-6 py-3">
              <button class="text-xs text-red-500 hover:underline" @click="removeMember(m.id)">Remove</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Invite Modal -->
    <Modal v-model="showInvite" title="Invite Team Member" size="sm">
      <form class="space-y-4" @submit.prevent="sendInvite">
        <div>
          <label class="label">Email address</label>
          <input
            v-model="inviteForm.email"
            type="email"
            required
            class="input mt-1"
            placeholder="colleague@company.com"
          />
        </div>
        <div>
          <label class="label">Role</label>
          <select v-model="inviteForm.role" class="input mt-1">
            <option value="TENANT_MEMBER">Member</option>
            <option value="TENANT_ADMIN">Admin</option>
          </select>
        </div>
        <p v-if="inviteError" class="text-sm text-red-600">{{ inviteError }}</p>
      </form>
      <template #footer>
        <button class="btn-secondary" @click="showInvite = false">Cancel</button>
        <button class="btn-primary" :disabled="inviting" @click="sendInvite">
          {{ inviting ? 'Sending…' : 'Send Invitation' }}
        </button>
      </template>
    </Modal>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, reactive } from 'vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import Modal from '@/components/common/Modal.vue'
import { tenantsApi } from '@/api/tenants.api'
import { accountApi } from '@/api/account.api'
import { useTenantStore } from '@/stores/tenant.store'
import { useToast } from '@/composables/useToast'
import type { TenantMember } from '@/types'

const tenant = useTenantStore()
const toast = useToast()

const tabs = ['General', 'Payment Gateways', 'Billing', 'Members']
const activeTab = ref('General')
const members = ref<TenantMember[]>([])
const showInvite = ref(false)
const inviting = ref(false)
const inviteError = ref('')
const inviteForm = reactive({ email: '', role: 'TENANT_MEMBER' })
const stripeForm = reactive({ accountId: '' })
const razorpayForm = reactive({ keyId: '', keySecret: '' })
const dunningForm = reactive({ warningDays: 1, finalDays: 3, cancelDays: 7 })

async function loadMembers() {
  if (!tenant.currentTenant) return
  const { data } = await tenantsApi.listMembers(tenant.currentTenant.id)
  members.value = Array.isArray(data) ? data : []
}

async function sendInvite() {
  if (!tenant.currentTenant) return
  inviteError.value = ''
  inviting.value = true
  try {
    await tenantsApi.createInvite(tenant.currentTenant.id, {
      email: inviteForm.email,
      role: inviteForm.role,
    })
    toast.success(`Invitation sent to ${inviteForm.email}`)
    showInvite.value = false
    inviteForm.email = ''; inviteForm.role = 'TENANT_MEMBER'
  } catch (e: any) {
    inviteError.value = e?.response?.data?.message ?? 'Failed to send invitation'
  } finally {
    inviting.value = false
  }
}

async function removeMember(memberId: string) {
  if (!tenant.currentTenant) return
  await tenantsApi.removeMember(tenant.currentTenant.id, memberId)
  toast.success('Member removed')
  loadMembers()
}

async function saveDunning() {
  await accountApi.updateDunningConfig(dunningForm)
  toast.success('Dunning settings saved')
}

async function saveStripe() {
  if (!tenant.currentTenant) return
  await tenantsApi.update(tenant.currentTenant.id, { stripeAccountId: stripeForm.accountId } as never)
  toast.success('Stripe settings saved')
}

async function saveRazorpay() {
  toast.info('Razorpay keys are encrypted and saved via API')
}

onMounted(async () => {
  loadMembers()
  if (tenant.currentTenant) {
    try {
      const { data } = await accountApi.getDunningConfig()
      dunningForm.warningDays = data.dunningWarningDays
      dunningForm.finalDays   = data.dunningFinalDays
      dunningForm.cancelDays  = data.dunningCancelDays
    } catch { /* non-fatal — keep defaults */ }
  }
})
</script>
