<template>
  <RouterLink
    :to="to"
    class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors"
    :class="[
      isActive
        ? 'bg-brand-600 text-white'
        : 'text-gray-300 hover:bg-gray-800 hover:text-white',
    ]"
    :title="collapsed ? label : undefined"
  >
    <component :is="icon" class="h-5 w-5 shrink-0" />
    <span v-if="!collapsed">{{ label }}</span>
  </RouterLink>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import type { Component } from 'vue'

const props = defineProps<{
  to: string
  icon: Component
  label: string
  collapsed?: boolean
}>()

const route = useRoute()
const isActive = computed(() =>
  props.to === '/dashboard'
    ? route.path === '/dashboard'
    : route.path.startsWith(props.to),
)
</script>
