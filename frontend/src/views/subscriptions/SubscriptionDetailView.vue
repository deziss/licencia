<template>
  <div class="space-y-6">
    <div class="flex items-center gap-3">
      <RouterLink to="/subscriptions" class="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300">← Subscriptions</RouterLink>
      <span class="text-gray-300 dark:text-gray-600">/</span>
      <h1 class="page-title">Subscription</h1>
      <StatusBadge v-if="sub" :status="sub.status" />
    </div>

    <div v-if="loading" class="text-sm text-gray-400 dark:text-gray-500">Loading…</div>

    <template v-else-if="sub">
      <div class="card p-6 grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
        <div><p class="text-gray-500 dark:text-gray-400">Customer</p><p class="font-medium">{{ sub.customer?.email }}</p></div>
        <div><p class="text-gray-500 dark:text-gray-400">Plan</p><p class="font-medium">{{ sub.plan?.name }}</p></div>
        <div><p class="text-gray-500 dark:text-gray-400">Period Start</p><p>{{ formatDate(sub.currentPeriodStart) }}</p></div>
        <div><p class="text-gray-500 dark:text-gray-400">Period End</p><p>{{ formatDate(sub.currentPeriodEnd) }}</p></div>
        <div><p class="text-gray-500 dark:text-gray-400">Quantity</p><p>{{ sub.quantity }}</p></div>
        <div><p class="text-gray-500 dark:text-gray-400">Trial End</p><p>{{ sub.trialEnd ? formatDate(sub.trialEnd) : '—' }}</p></div>
        <div><p class="text-gray-500 dark:text-gray-400">Cancel at Period End</p><p>{{ sub.cancelAtPeriodEnd ? 'Yes' : 'No' }}</p></div>
      </div>

      <div class="flex flex-wrap gap-3">
        <button
          v-if="['ACTIVE', 'TRIALING'].includes(sub.status)"
          class="btn-secondary"
          @click="showChangePlan = true"
        >
          Change Plan
        </button>
        <button
          v-if="sub.status === 'ACTIVE'"
          class="btn-secondary"
          @click="handlePause"
        >
          Pause
        </button>
        <button
          v-if="sub.status === 'PAUSED'"
          class="btn-primary"
          @click="handleResume"
        >
          Resume
        </button>
        <button
          v-if="['ACTIVE', 'TRIALING', 'PAST_DUE', 'PAUSED'].includes(sub.status)"
          class="btn-danger"
          @click="showCancel = true"
        >
          Cancel
        </button>
      </div>
    </template>

    <Modal v-model="showChangePlan" title="Change Plan">
      <form class="space-y-4">
        <label class="label">New Plan</label>
        <select v-model="newPlanId" class="input mt-1">
          <option v-for="p in allPlans" :key="p.id" :value="p.id">{{ p.name }}</option>
        </select>
      </form>
      <template #footer>
        <button class="btn-secondary" @click="showChangePlan = false">Cancel</button>
        <button class="btn-primary" @click="handleChangePlan">Confirm Change</button>
      </template>
    </Modal>

    <Modal v-model="showCancel" title="Cancel Subscription" size="sm">
      <div class="space-y-3">
        <p class="text-sm text-gray-600 dark:text-gray-400">How would you like to cancel?</p>
        <label class="flex items-center gap-2 cursor-pointer">
          <input v-model="cancelImmediate" type="radio" :value="false" />
          <span class="text-sm">At period end ({{ sub ? formatDate(sub.currentPeriodEnd) : '' }})</span>
        </label>
        <label class="flex items-center gap-2 cursor-pointer">
          <input v-model="cancelImmediate" type="radio" :value="true" />
          <span class="text-sm">Immediately</span>
        </label>
      </div>
      <template #footer>
        <button class="btn-secondary" @click="showCancel = false">Keep Subscription</button>
        <button class="btn-danger" @click="handleCancel">Cancel Subscription</button>
      </template>
    </Modal>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import StatusBadge from '@/components/common/StatusBadge.vue'
import Modal from '@/components/common/Modal.vue'
import { subscriptionsApi } from '@/api/subscriptions.api'
import { plansApi } from '@/api/plans.api'
import { useToast } from '@/composables/useToast'
import type { Subscription, Plan } from '@/types'

const route = useRoute()
const toast = useToast()
const id = route.params.id as string

const sub = ref<Subscription | null>(null)
const allPlans = ref<Plan[]>([])
const loading = ref(true)
const showChangePlan = ref(false)
const showCancel = ref(false)
const newPlanId = ref('')
const cancelImmediate = ref(false)

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

async function reload() {
  const { data } = await subscriptionsApi.get(id)
  sub.value = data
}

async function handleChangePlan() {
  await subscriptionsApi.changePlan(id, newPlanId.value)
  toast.success('Plan changed')
  showChangePlan.value = false
  reload()
}

async function handlePause() {
  await subscriptionsApi.pause(id)
  toast.success('Subscription paused')
  reload()
}

async function handleResume() {
  await subscriptionsApi.resume(id)
  toast.success('Subscription resumed')
  reload()
}

async function handleCancel() {
  await subscriptionsApi.cancel(id, cancelImmediate.value)
  toast.success('Subscription canceled')
  showCancel.value = false
  reload()
}

onMounted(async () => {
  const [s, p] = await Promise.all([subscriptionsApi.get(id), plansApi.list({ limit: 100 })])
  sub.value = s.data
  allPlans.value = p.data.data ?? []
  newPlanId.value = sub.value?.planId ?? ''
  loading.value = false
})
</script>
