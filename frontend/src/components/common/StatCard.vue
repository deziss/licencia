<template>
  <div class="card p-5">
    <div class="flex items-center justify-between">
      <p class="text-sm font-medium text-gray-500 dark:text-gray-400">{{ label }}</p>
      <div v-if="icon" class="rounded-lg p-2" :class="iconBg">
        <component :is="icon" class="h-5 w-5" :class="iconColor" />
      </div>
    </div>
    <p class="mt-2 text-3xl font-bold text-gray-900 dark:text-white">{{ value }}</p>
    <p v-if="sub" class="mt-1 text-sm text-gray-500 dark:text-gray-400">{{ sub }}</p>
  </div>
</template>

<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{
  label: string
  value: string | number
  sub?: string
  icon?: Component
  iconBg?: string
  iconColor?: string
}>()
</script>
