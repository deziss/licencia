<template>
  <div class="space-y-6">
    <div class="flex items-center gap-3">
      <RouterLink to="/invoices" class="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300">← Invoices</RouterLink>
      <span class="text-gray-300 dark:text-gray-600">/</span>
      <h1 class="page-title font-mono">{{ invoice?.invoiceNumber ?? 'Loading…' }}</h1>
      <StatusBadge v-if="invoice" :status="invoice.status" />
    </div>

    <div v-if="loading" class="text-sm text-gray-400 dark:text-gray-500">Loading…</div>

    <template v-else-if="invoice">
      <!-- Header grid -->
      <div class="card p-6 grid grid-cols-2 lg:grid-cols-4 gap-5 text-sm">
        <div>
          <p class="text-gray-500 dark:text-gray-400">Customer</p>
          <p class="font-medium">{{ invoice.customer?.email }}</p>
        </div>
        <div>
          <p class="text-gray-500 dark:text-gray-400">Subtotal</p>
          <p class="font-medium">{{ formatCurrency(invoice.subtotal) }}</p>
        </div>
        <div>
          <p class="text-gray-500 dark:text-gray-400">Tax</p>
          <p>{{ formatCurrency(invoice.tax) }}</p>
        </div>
        <div>
          <p class="text-gray-500 dark:text-gray-400">Total</p>
          <p class="font-bold text-lg">{{ formatCurrency(invoice.total) }}</p>
        </div>
        <div>
          <p class="text-gray-500 dark:text-gray-400">Amount Paid</p>
          <p class="font-medium text-green-700 dark:text-green-300">{{ formatCurrency(invoice.amountPaid) }}</p>
        </div>
        <div>
          <p class="text-gray-500 dark:text-gray-400">Amount Due</p>
          <p class="font-medium" :class="invoice.amountDue > 0 ? 'text-red-600' : 'text-gray-900 dark:text-white'">
            {{ formatCurrency(invoice.amountDue) }}
          </p>
        </div>
        <div>
          <p class="text-gray-500 dark:text-gray-400">Due Date</p>
          <p>{{ invoice.dueDate ? formatDate(invoice.dueDate) : '—' }}</p>
        </div>
        <div>
          <p class="text-gray-500 dark:text-gray-400">Paid At</p>
          <p>{{ invoice.paidAt ? formatDate(invoice.paidAt) : '—' }}</p>
        </div>
      </div>

      <!-- Actions -->
      <div class="flex flex-wrap gap-3">
        <button
          v-if="invoice.status === 'DRAFT'"
          class="btn-primary"
          :disabled="actionLoading"
          @click="handleFinalize"
        >
          Finalize Invoice
        </button>
        <button
          v-if="invoice.status === 'OPEN'"
          class="btn-primary"
          :disabled="actionLoading"
          @click="showPaymentModal = true"
        >
          Record Payment
        </button>
        <button
          v-if="['DRAFT', 'OPEN'].includes(invoice.status)"
          class="btn-danger"
          :disabled="actionLoading"
          @click="handleVoid"
        >
          Void Invoice
        </button>
      </div>

      <!-- Line Items -->
      <div class="card overflow-hidden">
        <div class="border-b border-gray-100 dark:border-gray-700 px-6 py-4">
          <h2 class="text-base font-semibold">Line Items</h2>
        </div>
        <table class="min-w-full divide-y divide-gray-100 dark:divide-gray-700">
          <thead class="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Description</th>
              <th class="px-6 py-3 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Qty</th>
              <th class="px-6 py-3 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Unit Price</th>
              <th class="px-6 py-3 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Amount</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-700 bg-white dark:bg-gray-800">
            <tr v-if="!invoice.lineItems?.length">
              <td colspan="4" class="px-6 py-8 text-center text-sm text-gray-400 dark:text-gray-500">No line items.</td>
            </tr>
            <tr v-for="item in invoice.lineItems" :key="item.id">
              <td class="px-6 py-3 text-sm text-gray-700 dark:text-gray-300">{{ item.description }}</td>
              <td class="px-6 py-3 text-sm text-right text-gray-600 dark:text-gray-400">{{ item.quantity }}</td>
              <td class="px-6 py-3 text-sm text-right text-gray-600 dark:text-gray-400">{{ formatCurrency(item.unitPrice) }}</td>
              <td class="px-6 py-3 text-sm font-medium text-right">{{ formatCurrency(item.amount) }}</td>
            </tr>
          </tbody>
          <tfoot class="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <td colspan="3" class="px-6 py-3 text-sm font-semibold text-right text-gray-700 dark:text-gray-300">Total</td>
              <td class="px-6 py-3 text-sm font-bold text-right">{{ formatCurrency(invoice.total) }}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- Payments -->
      <div class="card overflow-hidden">
        <div class="border-b border-gray-100 dark:border-gray-700 px-6 py-4">
          <h2 class="text-base font-semibold">Payments</h2>
        </div>
        <table class="min-w-full divide-y divide-gray-100 dark:divide-gray-700">
          <thead class="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Gateway</th>
              <th class="px-6 py-3 text-right text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Amount</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Status</th>
              <th class="px-6 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">Date</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-700 bg-white dark:bg-gray-800">
            <tr v-if="!invoice.payments?.length">
              <td colspan="4" class="px-6 py-8 text-center text-sm text-gray-400 dark:text-gray-500">No payments recorded.</td>
            </tr>
            <tr v-for="pmt in invoice.payments" :key="pmt.id">
              <td class="px-6 py-3 text-sm text-gray-600 dark:text-gray-400">{{ pmt.gateway }}</td>
              <td class="px-6 py-3 text-sm font-medium text-right">{{ formatCurrency(pmt.amount) }}</td>
              <td class="px-6 py-3"><StatusBadge :status="pmt.status" /></td>
              <td class="px-6 py-3 text-sm text-gray-500 dark:text-gray-400">{{ formatDate(pmt.createdAt) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <!-- Record Payment Modal -->
    <TransitionRoot :show="showPaymentModal" as="template">
      <Dialog class="relative z-50" @close="showPaymentModal = false">
        <TransitionChild
          as="template"
          enter="ease-out duration-200" enter-from="opacity-0" enter-to="opacity-100"
          leave="ease-in duration-150" leave-from="opacity-100" leave-to="opacity-0"
        >
          <div class="fixed inset-0 bg-gray-900/50" />
        </TransitionChild>

        <div class="fixed inset-0 flex items-center justify-center p-4">
          <TransitionChild
            as="template"
            enter="ease-out duration-200" enter-from="opacity-0 scale-95" enter-to="opacity-100 scale-100"
            leave="ease-in duration-150" leave-from="opacity-100 scale-100" leave-to="opacity-0 scale-95"
          >
            <DialogPanel class="w-full max-w-md rounded-xl bg-white dark:bg-gray-800 shadow-xl p-6 space-y-5">
              <DialogTitle class="text-base font-semibold text-gray-900 dark:text-white">Record Manual Payment</DialogTitle>

              <div class="space-y-4">
                <div>
                  <label class="label">Amount (cents)</label>
                  <input
                    v-model.number="paymentForm.amount"
                    type="number"
                    min="1"
                    class="input"
                    :placeholder="`e.g. ${invoice?.amountDue ?? 0}`"
                  />
                  <p v-if="invoice" class="mt-1 text-xs text-gray-400 dark:text-gray-500">
                    Amount due: {{ formatCurrency(invoice.amountDue) }}
                  </p>
                </div>
                <div>
                  <label class="label">Reference / Transaction ID <span class="text-gray-400 dark:text-gray-500">(optional)</span></label>
                  <input v-model="paymentForm.reference" type="text" class="input" placeholder="TXN-12345" />
                </div>
                <div>
                  <label class="label">Notes <span class="text-gray-400 dark:text-gray-500">(optional)</span></label>
                  <textarea v-model="paymentForm.notes" class="input resize-none" rows="2" />
                </div>
              </div>

              <p v-if="paymentError" class="text-sm text-red-600">{{ paymentError }}</p>

              <div class="flex justify-end gap-3">
                <button class="btn-secondary" @click="showPaymentModal = false">Cancel</button>
                <button
                  class="btn-primary"
                  :disabled="paymentLoading || !paymentForm.amount"
                  @click="handleRecordPayment"
                >
                  <span v-if="paymentLoading">Saving…</span>
                  <span v-else>Record Payment</span>
                </button>
              </div>
            </DialogPanel>
          </TransitionChild>
        </div>
      </Dialog>
    </TransitionRoot>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import {
  Dialog, DialogPanel, DialogTitle,
  TransitionRoot, TransitionChild,
} from '@headlessui/vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import { billingApi } from '@/api/billing.api'
import { useToast } from '@/composables/useToast'
import type { Invoice } from '@/types'

const route = useRoute()
const toast = useToast()
const id = route.params.id as string

const invoice = ref<Invoice | null>(null)
const loading = ref(true)
const actionLoading = ref(false)

// Payment modal
const showPaymentModal = ref(false)
const paymentLoading = ref(false)
const paymentError = ref('')
const paymentForm = reactive({ amount: 0, reference: '', notes: '' })

function formatCurrency(v: number | undefined | null) {
  if (v == null) return '—'
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v / 100)
}
function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

async function reload() {
  const { data } = await billingApi.getInvoice(id)
  invoice.value = data
}

async function handleFinalize() {
  actionLoading.value = true
  try {
    await billingApi.finalizeInvoice(id)
    toast.success('Invoice finalized')
    await reload()
  } catch {
    toast.error('Failed to finalize invoice')
  } finally {
    actionLoading.value = false
  }
}

async function handleVoid() {
  actionLoading.value = true
  try {
    await billingApi.voidInvoice(id)
    toast.success('Invoice voided')
    await reload()
  } catch {
    toast.error('Failed to void invoice')
  } finally {
    actionLoading.value = false
  }
}

async function handleRecordPayment() {
  paymentError.value = ''
  if (!paymentForm.amount || paymentForm.amount <= 0) {
    paymentError.value = 'Enter a valid amount'
    return
  }
  paymentLoading.value = true
  try {
    await billingApi.recordPayment(id, {
      amount: paymentForm.amount,
      reference: paymentForm.reference || undefined,
      notes: paymentForm.notes || undefined,
    })
    toast.success('Payment recorded')
    showPaymentModal.value = false
    paymentForm.amount = 0
    paymentForm.reference = ''
    paymentForm.notes = ''
    await reload()
  } catch (err: any) {
    paymentError.value = err?.response?.data?.message ?? 'Failed to record payment'
  } finally {
    paymentLoading.value = false
  }
}

onMounted(async () => {
  await reload()
  // Pre-fill amount with full outstanding balance
  if (invoice.value?.amountDue) paymentForm.amount = invoice.value.amountDue
  loading.value = false
})
</script>
