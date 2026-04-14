<template>
  <span
    class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"
    :class="badgeClass"
  >
    {{ status }}
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ status: string }>()

const GREEN = ['ACTIVE', 'PAID', 'SUCCEEDED', 'ENABLED']
const RED = ['REVOKED', 'CANCELED', 'FAILED', 'VOID', 'SUSPENDED', 'ARCHIVED', 'EXPIRED']
const YELLOW = ['PAST_DUE', 'PENDING', 'DRAFT', 'TRIALING', 'PAUSED', 'UNCOLLECTIBLE']
const BLUE = ['OPEN', 'PERPETUAL']

const badgeClass = computed(() => {
  const s = props.status?.toUpperCase()
  if (GREEN.includes(s)) return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
  if (RED.includes(s)) return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
  if (YELLOW.includes(s)) return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'
  if (BLUE.includes(s)) return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
  return 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
})
</script>
