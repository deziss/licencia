<template>
  <Modal v-model="open" :title="modalTitle" size="xl">
    <!-- State: NO CARD ON FILE — block plan picker -->
    <div v-if="!hasPaymentMethod" class="py-6 space-y-4 text-center">
      <div class="mx-auto h-12 w-12 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
        <CreditCardIcon class="h-6 w-6 text-amber-600 dark:text-amber-400" />
      </div>
      <div>
        <h3 class="text-base font-semibold text-gray-900 dark:text-white">Add a payment method first</h3>
        <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
          You need a card on file before changing plans. We'll only charge it when you confirm.
        </p>
      </div>
      <button class="btn-primary" @click="onAddCardClick">Add payment method</button>
    </div>

    <!-- State: PICKING — plan grid -->
    <div v-else-if="step === 'picking'">
      <div v-if="loading" class="py-6 text-center text-sm text-gray-400 dark:text-gray-500">Loading plans…</div>

      <div v-else-if="!plans.length" class="py-6 text-center text-sm text-gray-400 dark:text-gray-500">
        No plans available.
      </div>

      <div v-else class="grid md:grid-cols-3 gap-4">
        <div
          v-for="plan in plans"
          :key="plan.id"
          class="rounded-xl border p-5 transition-colors flex flex-col"
          :class="plan.id === currentPlanId
            ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20'
            : 'border-gray-200 dark:border-gray-700'"
        >
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-semibold text-gray-900 dark:text-white">{{ plan.name }}</h3>
            <span
              v-if="plan.id === currentPlanId"
              class="rounded bg-brand-600 px-2 py-0.5 text-xs font-medium text-white"
            >Current</span>
          </div>

          <p class="mt-2 text-xs text-gray-500 dark:text-gray-400 min-h-[2.5rem]">{{ plan.description || '\u00A0' }}</p>

          <div class="mt-3 flex items-baseline gap-1">
            <span class="text-3xl font-bold text-gray-900 dark:text-white">{{ formatCurrency(Number(plan.basePrice)) }}</span>
            <span class="text-xs text-gray-500 dark:text-gray-400">/{{ cycleSuffix(plan.billingCycle) }}</span>
          </div>

          <ul class="mt-4 space-y-1.5 text-sm flex-1">
            <li
              v-for="ent in plan.entitlements"
              :key="ent.id"
              class="flex items-start gap-2"
            >
              <CheckIcon
                class="h-4 w-4 shrink-0 mt-0.5"
                :class="isEnabled(ent) ? 'text-green-500' : 'text-gray-300 dark:text-gray-600'"
              />
              <span class="text-gray-700 dark:text-gray-300">
                <strong>{{ formatEntitlement(ent) }}</strong>
                <span class="text-gray-500 dark:text-gray-400"> {{ ent.feature?.name?.toLowerCase() }}</span>
              </span>
            </li>
          </ul>

          <button
            class="mt-5 w-full btn-primary justify-center text-sm"
            :disabled="plan.id === currentPlanId || switching"
            @click="switchTo(plan.id)"
          >
            <span v-if="plan.id === currentPlanId">Current plan</span>
            <span v-else-if="switching && pendingPlanId === plan.id">Switching…</span>
            <span v-else>Switch to {{ plan.name }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- State: PAYING — invoice generated, awaiting payment -->
    <div v-else-if="step === 'paying' && pendingInvoice" class="py-6 space-y-5">
      <div class="rounded-lg border border-brand-200 bg-brand-50 dark:border-brand-700 dark:bg-brand-900/20 p-5">
        <p class="text-xs uppercase tracking-wide text-brand-700 dark:text-brand-300">Invoice generated</p>
        <p class="mt-1 text-sm font-mono text-gray-700 dark:text-gray-300">{{ pendingInvoice.invoiceNumber }}</p>
        <div class="mt-3 flex items-baseline gap-2">
          <span class="text-3xl font-bold text-gray-900 dark:text-white">{{ formatCurrency(pendingInvoice.amountDue) }}</span>
          <span class="text-xs text-gray-500 dark:text-gray-400">due now</span>
        </div>
      </div>
      <div class="text-sm text-gray-600 dark:text-gray-400 flex items-center gap-2">
        <CreditCardIcon class="h-4 w-4" />
        <span>Will charge <strong>{{ capitalize(props.paymentMethod?.brand ?? 'card') }} •••• {{ props.paymentMethod?.last4 }}</strong></span>
      </div>
      <p v-if="payError" class="text-sm text-red-600 dark:text-red-400">{{ payError }}</p>
    </div>

    <!-- State: DONE -->
    <div v-else-if="step === 'done'" class="py-8 text-center space-y-3">
      <div class="mx-auto h-12 w-12 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
        <CheckIcon class="h-6 w-6 text-green-600 dark:text-green-400" />
      </div>
      <p class="text-base font-medium text-gray-900 dark:text-white">Payment successful — plan is now active.</p>
    </div>

    <template #footer>
      <template v-if="step === 'paying'">
        <button class="btn-secondary" :disabled="paying" @click="cancelPay">Pay later</button>
        <button class="btn-primary" :disabled="paying" @click="payNow">
          {{ paying ? 'Processing…' : `Pay ${formatCurrency(pendingInvoice?.amountDue ?? 0)} now` }}
        </button>
      </template>
      <template v-else-if="step === 'done'">
        <button class="btn-primary" @click="closeAndRefresh">Done</button>
      </template>
      <template v-else>
        <button class="btn-secondary" @click="open = false">Close</button>
      </template>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { CheckIcon, CreditCardIcon } from '@heroicons/vue/24/outline'
import Modal from '@/components/common/Modal.vue'
import { accountApi } from '@/api/account.api'
import { useToast } from '@/composables/useToast'
import type { Plan, PlanEntitlement, PaymentMethod } from '@/types'

const props = defineProps<{
  modelValue: boolean
  currentPlanId: string | null
  paymentMethod: PaymentMethod | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', v: boolean): void
  (e: 'upgraded'): void
  (e: 'requestAddCard'): void
}>()

const toast = useToast()

const open = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
})

const hasPaymentMethod = computed(() => !!props.paymentMethod?.last4)

type Step = 'picking' | 'paying' | 'done'
const step = ref<Step>('picking')

const plans = ref<Plan[]>([])
const loading = ref(false)
const switching = ref(false)
const pendingPlanId = ref<string | null>(null)

const pendingInvoice = ref<{ id: string; invoiceNumber: string; amountDue: number } | null>(null)
const paying = ref(false)
const payError = ref('')

const modalTitle = computed(() => {
  if (!hasPaymentMethod.value) return 'Add payment method'
  if (step.value === 'paying') return 'Confirm payment'
  if (step.value === 'done') return 'Plan updated'
  return 'Change your plan'
})

async function loadPlans() {
  loading.value = true
  try {
    const { data } = await accountApi.listPlans()
    plans.value = data
  } catch {
    toast.error('Could not load plans')
  } finally {
    loading.value = false
  }
}

function onAddCardClick() {
  open.value = false
  emit('requestAddCard')
}

async function switchTo(planId: string) {
  switching.value = true
  pendingPlanId.value = planId
  try {
    const { data } = await accountApi.upgrade(planId)
    if (data.invoice) {
      pendingInvoice.value = data.invoice
      step.value = 'paying'
    } else {
      // Downgrade or no charge — just close.
      toast.success('Plan changed')
      emit('upgraded')
      open.value = false
    }
  } catch (e: any) {
    toast.error(e?.response?.data?.message || 'Failed to switch plan')
  } finally {
    switching.value = false
    pendingPlanId.value = null
  }
}

async function payNow() {
  if (!pendingInvoice.value) return
  paying.value = true
  payError.value = ''
  try {
    await accountApi.payInvoice(pendingInvoice.value.id)
    step.value = 'done'
  } catch (e: any) {
    payError.value = e?.response?.data?.message || 'Payment failed'
  } finally {
    paying.value = false
  }
}

function cancelPay() {
  // The plan IS already swapped at this point; the invoice stays OPEN until paid.
  // User can pay it later from the Invoice History.
  toast.success('Invoice saved — pay it from Plan & Billing whenever you\'re ready')
  emit('upgraded')
  resetState()
  open.value = false
}

function closeAndRefresh() {
  emit('upgraded')
  resetState()
  open.value = false
}

function resetState() {
  step.value = 'picking'
  pendingInvoice.value = null
  payError.value = ''
}

function formatCurrency(v: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v)
}

function cycleSuffix(cycle: string) {
  switch (cycle) {
    case 'MONTHLY': return 'mo'
    case 'QUARTERLY': return 'qtr'
    case 'YEARLY': return 'yr'
    default: return 'once'
  }
}

function capitalize(s: string) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''
}

function isEnabled(e: PlanEntitlement) {
  if (e.booleanValue !== null && e.booleanValue !== undefined) return !!e.booleanValue
  if (e.limitValue !== null && e.limitValue !== undefined) return e.limitValue > 0
  return true
}

function formatEntitlement(e: PlanEntitlement) {
  if (e.booleanValue !== null && e.booleanValue !== undefined) return e.booleanValue ? 'Included' : 'Not included'
  if (e.limitValue !== null && e.limitValue !== undefined) {
    if (e.limitValue >= 999999) return 'Unlimited'
    return e.limitValue.toLocaleString()
  }
  if (e.meteredFree !== null && e.meteredFree !== undefined) return `${e.meteredFree} free`
  return '—'
}

watch(() => props.modelValue, (v) => {
  if (v) {
    resetState()
    if (hasPaymentMethod.value && !plans.value.length) loadPlans()
  }
})
</script>
