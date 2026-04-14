<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="page-title">Account</h1>
        <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Your workspace profile &amp; your Licencia subscription.
        </p>
      </div>
    </div>

    <!-- Tabs -->
    <div class="border-b border-gray-200 dark:border-gray-700">
      <nav class="-mb-px flex gap-4">
        <button
          v-for="t in tabs"
          :key="t.value"
          class="shrink-0 border-b-2 pb-3 text-sm font-medium transition-colors"
          :class="activeTab === t.value
            ? 'border-brand-600 text-brand-600'
            : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600'"
          @click="activeTab = t.value as 'profile' | 'billing'"
        >
          {{ t.label }}
        </button>
      </nav>
    </div>

    <!-- Profile Tab -->
    <section v-if="activeTab === 'profile'" class="space-y-6">
      <div v-if="loadingProfile" class="text-sm text-gray-400 dark:text-gray-500">Loading…</div>

      <form v-else-if="profile" class="card p-6 space-y-5 max-w-2xl" @submit.prevent="saveProfile">
        <div>
          <h2 class="text-base font-semibold text-gray-900 dark:text-white">Workspace</h2>
          <p class="text-xs text-gray-500 dark:text-gray-400">How your organization appears in Licencia.</p>
        </div>

        <div>
          <label class="label" for="name">Workspace name</label>
          <input id="name" v-model="profileForm.name" type="text" class="input mt-1" />
        </div>

        <div>
          <label class="label" for="billingEmail">Billing email</label>
          <input id="billingEmail" v-model="profileForm.billingEmail" type="email" class="input mt-1" placeholder="finance@company.com" />
        </div>

        <div class="pt-4 border-t border-gray-200 dark:border-gray-700">
          <h2 class="text-base font-semibold text-gray-900 dark:text-white">Billing address</h2>
          <p class="text-xs text-gray-500 dark:text-gray-400">Shown on invoices from Licencia.</p>
        </div>

        <div>
          <label class="label" for="billingAddress">Street</label>
          <input id="billingAddress" v-model="profileForm.billingAddress" type="text" class="input mt-1" />
        </div>

        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="label" for="billingCity">City</label>
            <input id="billingCity" v-model="profileForm.billingCity" type="text" class="input mt-1" />
          </div>
          <div>
            <label class="label" for="billingState">State / Province</label>
            <input id="billingState" v-model="profileForm.billingState" type="text" class="input mt-1" />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="label" for="billingPostcode">Postal code</label>
            <input id="billingPostcode" v-model="profileForm.billingPostcode" type="text" class="input mt-1" />
          </div>
          <div>
            <label class="label" for="billingCountry">Country</label>
            <input id="billingCountry" v-model="profileForm.billingCountry" type="text" class="input mt-1" placeholder="US" />
          </div>
        </div>

        <div>
          <label class="label" for="taxId">Tax ID <span class="text-gray-400 dark:text-gray-500">(optional)</span></label>
          <input id="taxId" v-model="profileForm.taxId" type="text" class="input mt-1" placeholder="VAT / GST / EIN" />
        </div>

        <div class="pt-2 flex gap-3">
          <button type="submit" class="btn-primary" :disabled="savingProfile">
            {{ savingProfile ? 'Saving…' : 'Save changes' }}
          </button>
        </div>
      </form>
    </section>

    <!-- Plan & Billing Tab -->
    <section v-else-if="activeTab === 'billing'" class="space-y-6">
      <div v-if="loadingBilling" class="text-sm text-gray-400 dark:text-gray-500">Loading…</div>

      <template v-else-if="billing">
        <!-- Current plan -->
        <div class="card p-6">
          <div class="flex items-start justify-between flex-wrap gap-4">
            <div>
              <p class="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">Current Plan</p>
              <div class="mt-1 flex items-baseline gap-3">
                <h2 class="text-2xl font-bold text-gray-900 dark:text-white">{{ billing.plan?.name || 'No plan' }}</h2>
                <span v-if="billing.plan" class="text-sm text-gray-500 dark:text-gray-400">
                  {{ formatCurrency(Number(billing.plan.basePrice)) }}/{{ cycleSuffix(billing.plan.billingCycle) }}
                </span>
              </div>
              <p v-if="billing.subscription" class="mt-2 text-sm text-gray-500 dark:text-gray-400">
                Next renewal: <span class="font-medium text-gray-700 dark:text-gray-300">{{ formatDate(billing.subscription.currentPeriodEnd) }}</span>
              </p>
            </div>
            <div class="flex gap-2">
              <button class="btn-secondary" @click="showUpgrade = true">Change plan</button>
              <button
                v-if="billing.subscription && !billing.subscription.cancelAtPeriodEnd"
                class="text-sm text-red-600 dark:text-red-400 hover:underline px-2"
                @click="confirmCancel"
              >
                Cancel plan
              </button>
              <button
                v-else-if="billing.subscription?.cancelAtPeriodEnd"
                class="btn-secondary"
                @click="handleResume"
              >
                Resume plan
              </button>
            </div>
          </div>

          <!-- Cancel-at-period-end banner -->
          <div
            v-if="billing.subscription?.cancelAtPeriodEnd"
            class="mt-4 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-700 dark:bg-amber-900/20 px-4 py-3 text-sm text-amber-800 dark:text-amber-300"
          >
            Your plan will end on <strong>{{ formatDate(billing.subscription.currentPeriodEnd) }}</strong>.
            You'll be downgraded to Free after that date. Click "Resume plan" to keep it.
          </div>

          <!-- Entitlements summary -->
          <div v-if="billing.plan?.entitlements?.length" class="mt-5 grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
            <div
              v-for="ent in billing.plan.entitlements"
              :key="ent.id"
              class="rounded-md bg-gray-50 dark:bg-gray-700/50 px-3 py-2"
            >
              <p class="text-xs text-gray-500 dark:text-gray-400">{{ ent.feature?.name }}</p>
              <p class="font-medium text-gray-900 dark:text-white">{{ formatEntitlement(ent) }}</p>
            </div>
          </div>
        </div>

        <!-- Payment method -->
        <div class="card p-6">
          <div class="flex items-center justify-between">
            <div>
              <h2 class="text-base font-semibold text-gray-900 dark:text-white">Payment method</h2>
              <p v-if="billing.paymentMethod" class="mt-1 text-sm text-gray-600 dark:text-gray-400">
                {{ capitalize(billing.paymentMethod.brand) }} •••• {{ billing.paymentMethod.last4 }}
              </p>
              <p v-else class="mt-1 text-sm text-gray-500 dark:text-gray-400">
                No payment method on file.
              </p>
            </div>
            <div class="flex gap-2">
              <button class="btn-secondary" @click="showPaymentModal = true">
                {{ billing.paymentMethod ? 'Update' : 'Add' }}
              </button>
              <button
                v-if="billing.paymentMethod"
                class="text-sm text-red-600 dark:text-red-400 hover:underline px-2"
                @click="handleRemovePaymentMethod"
              >
                Remove
              </button>
            </div>
          </div>
        </div>

        <!-- Invoices -->
        <div class="card overflow-hidden">
          <div class="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700">
            <h2 class="text-base font-semibold text-gray-900 dark:text-white">Invoice history</h2>
          </div>
          <table class="min-w-full divide-y divide-gray-100 dark:divide-gray-700">
            <thead class="bg-gray-50 dark:bg-gray-700/50">
              <tr>
                <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Invoice</th>
                <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Status</th>
                <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Date</th>
                <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Amount</th>
                <th class="px-6 py-3"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100 dark:divide-gray-700 bg-white dark:bg-gray-800">
              <tr v-if="!invoices.length">
                <td colspan="5" class="px-6 py-8 text-center text-sm text-gray-400 dark:text-gray-500">
                  No invoices yet. You'll see them here after your first billing cycle.
                </td>
              </tr>
              <tr v-for="inv in invoices" :key="inv.id" class="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                <td class="px-6 py-3 text-sm font-mono text-gray-700 dark:text-gray-300">{{ inv.invoiceNumber }}</td>
                <td class="px-6 py-3"><StatusBadge :status="inv.status" /></td>
                <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ formatDate(inv.createdAt) }}</td>
                <td class="px-6 py-3 text-sm text-gray-900 dark:text-gray-100">{{ formatCurrency(Number(inv.totalAmount ?? inv.total ?? 0)) }}</td>
                <td class="px-6 py-3 text-right">
                  <RouterLink :to="`/account/billing/invoices/${inv.id}`" class="text-xs text-brand-600 hover:underline">View</RouterLink>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </section>

    <!-- Upgrade modal -->
    <UpgradePlanModal
      v-if="billing"
      v-model="showUpgrade"
      :current-plan-id="billing.plan?.id ?? null"
      :payment-method="billing.paymentMethod"
      @upgraded="onUpgraded"
      @request-add-card="showPaymentModal = true"
    />

    <!-- Payment method modal -->
    <Modal v-model="showPaymentModal" :title="billing?.paymentMethod ? 'Update payment method' : 'Add payment method'" size="md">
      <form class="space-y-4" @submit.prevent="savePaymentMethod">
        <p class="text-xs text-gray-500 dark:text-gray-400">
          This is a stub form — no real card processing. last4 and brand are stored for display only.
        </p>
        <div>
          <label class="label" for="cardNumber">Card number</label>
          <input
            id="cardNumber"
            v-model="paymentForm.cardNumber"
            type="text"
            class="input mt-1 font-mono"
            placeholder="4111 1111 1111 1111"
            required
          />
        </div>
        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="label" for="cardExpiry">Expiry</label>
            <input id="cardExpiry" v-model="paymentForm.expiry" type="text" class="input mt-1 font-mono" placeholder="12/28" required />
          </div>
          <div>
            <label class="label" for="cardCvc">CVC</label>
            <input id="cardCvc" v-model="paymentForm.cvc" type="text" class="input mt-1 font-mono" placeholder="123" required />
          </div>
        </div>
      </form>
      <template #footer>
        <button class="btn-secondary" @click="showPaymentModal = false">Cancel</button>
        <button class="btn-primary" :disabled="savingPayment" @click="savePaymentMethod">
          {{ savingPayment ? 'Saving…' : 'Save card' }}
        </button>
      </template>
    </Modal>

    <!-- Cancel confirmation modal -->
    <Modal v-model="showCancelConfirm" title="Cancel subscription" size="sm">
      <p class="text-sm text-gray-600 dark:text-gray-400">
        Your plan will remain active until <strong>{{ billing?.subscription ? formatDate(billing.subscription.currentPeriodEnd) : '' }}</strong>,
        then you'll be downgraded to Free. You can resume anytime before that date.
      </p>
      <div class="mt-4">
        <label class="label">Reason <span class="text-gray-400 dark:text-gray-500">(optional)</span></label>
        <textarea v-model="cancelReason" rows="2" class="input mt-1"></textarea>
      </div>
      <template #footer>
        <button class="btn-secondary" @click="showCancelConfirm = false">Keep plan</button>
        <button class="btn-danger" :disabled="canceling" @click="handleCancel">
          {{ canceling ? 'Canceling…' : 'Cancel plan' }}
        </button>
      </template>
    </Modal>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, watch } from 'vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import Modal from '@/components/common/Modal.vue'
import UpgradePlanModal from './UpgradePlanModal.vue'
import { accountApi } from '@/api/account.api'
import { useToast } from '@/composables/useToast'
import type { AccountBilling, TenantProfile, Invoice, PlanEntitlement } from '@/types'

const toast = useToast()

const tabs = [
  { value: 'profile', label: 'Profile' },
  { value: 'billing', label: 'Plan & Billing' },
]
const activeTab = ref<'profile' | 'billing'>('profile')

// Profile state
const profile = ref<TenantProfile | null>(null)
const loadingProfile = ref(true)
const savingProfile = ref(false)
const profileForm = reactive({
  name: '', billingEmail: '', billingAddress: '', billingCity: '',
  billingState: '', billingPostcode: '', billingCountry: '', taxId: '',
})

async function loadProfile() {
  loadingProfile.value = true
  try {
    const { data } = await accountApi.getProfile()
    profile.value = data
    Object.assign(profileForm, {
      name: data.name ?? '',
      billingEmail: data.billingEmail ?? '',
      billingAddress: data.billingAddress ?? '',
      billingCity: data.billingCity ?? '',
      billingState: data.billingState ?? '',
      billingPostcode: data.billingPostcode ?? '',
      billingCountry: data.billingCountry ?? '',
      taxId: data.taxId ?? '',
    })
  } catch {
    toast.error('Could not load profile')
  } finally {
    loadingProfile.value = false
  }
}

async function saveProfile() {
  savingProfile.value = true
  try {
    const { data } = await accountApi.updateProfile({
      name: profileForm.name || undefined,
      billingEmail: profileForm.billingEmail || undefined,
      billingAddress: profileForm.billingAddress || undefined,
      billingCity: profileForm.billingCity || undefined,
      billingState: profileForm.billingState || undefined,
      billingPostcode: profileForm.billingPostcode || undefined,
      billingCountry: profileForm.billingCountry || undefined,
      taxId: profileForm.taxId || undefined,
    })
    profile.value = data
    toast.success('Profile saved')
  } catch {
    toast.error('Failed to save profile')
  } finally {
    savingProfile.value = false
  }
}

// Billing state
const billing = ref<AccountBilling | null>(null)
const loadingBilling = ref(false)
const invoices = ref<Invoice[]>([])

const showUpgrade = ref(false)
const showPaymentModal = ref(false)
const showCancelConfirm = ref(false)
const canceling = ref(false)
const savingPayment = ref(false)
const cancelReason = ref('')

const paymentForm = reactive({ cardNumber: '', expiry: '', cvc: '' })

async function loadBilling() {
  loadingBilling.value = true
  try {
    const [{ data: b }, { data: invs }] = await Promise.all([
      accountApi.getBilling(),
      accountApi.listInvoices({ limit: 20 }),
    ])
    billing.value = b
    invoices.value = invs.data ?? []
  } catch {
    toast.error('Could not load billing info')
  } finally {
    loadingBilling.value = false
  }
}

function confirmCancel() {
  cancelReason.value = ''
  showCancelConfirm.value = true
}

async function handleCancel() {
  canceling.value = true
  try {
    await accountApi.cancel(cancelReason.value || undefined)
    toast.success('Plan will end at period end')
    showCancelConfirm.value = false
    await loadBilling()
  } catch {
    toast.error('Failed to cancel')
  } finally {
    canceling.value = false
  }
}

async function handleResume() {
  try {
    await accountApi.resume()
    toast.success('Plan resumed')
    await loadBilling()
  } catch {
    toast.error('Failed to resume')
  }
}

async function onUpgraded() {
  showUpgrade.value = false
  toast.success('Plan updated')
  await loadBilling()
}

async function savePaymentMethod() {
  const digits = paymentForm.cardNumber.replace(/\s|-/g, '')
  if (digits.length < 4) {
    toast.error('Enter a valid card number')
    return
  }
  const last4 = digits.slice(-4)
  // Naive brand detection from first digit
  const brand = digits.startsWith('4') ? 'visa'
    : digits.startsWith('5') ? 'mastercard'
    : digits.startsWith('3') ? 'amex'
    : digits.startsWith('6') ? 'discover'
    : 'card'
  const token = `stub_${Date.now()}_${last4}`

  savingPayment.value = true
  try {
    await accountApi.setPaymentMethod({ token, brand, last4 })
    toast.success('Payment method saved')
    showPaymentModal.value = false
    paymentForm.cardNumber = ''
    paymentForm.expiry = ''
    paymentForm.cvc = ''
    await loadBilling()
  } catch {
    toast.error('Failed to save payment method')
  } finally {
    savingPayment.value = false
  }
}

async function handleRemovePaymentMethod() {
  if (!confirm('Remove payment method?')) return
  try {
    await accountApi.removePaymentMethod()
    toast.success('Payment method removed')
    await loadBilling()
  } catch {
    toast.error('Failed to remove payment method')
  }
}

// Formatters
function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function cycleSuffix(cycle: string) {
  switch (cycle) {
    case 'MONTHLY': return 'mo'
    case 'QUARTERLY': return 'qtr'
    case 'YEARLY': return 'yr'
    default: return 'once'
  }
}

function formatEntitlement(e: PlanEntitlement) {
  if (e.booleanValue !== null && e.booleanValue !== undefined) return e.booleanValue ? 'Enabled' : 'Disabled'
  if (e.limitValue !== null && e.limitValue !== undefined) {
    if (e.limitValue >= 999999) return 'Unlimited'
    return e.limitValue.toLocaleString()
  }
  if (e.meteredFree !== null && e.meteredFree !== undefined) return `${e.meteredFree} free`
  return '—'
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

// Load on tab change
watch(activeTab, (tab) => {
  if (tab === 'billing' && !billing.value) loadBilling()
})

onMounted(() => {
  loadProfile()
})
</script>
