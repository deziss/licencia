<template>
  <div class="flex h-screen overflow-hidden bg-gray-50 dark:bg-gray-950">
    <Sidebar />
    <div class="flex flex-1 flex-col overflow-hidden">
      <TopBar>
        <span class="text-sm text-gray-500 font-medium">{{ pageTitle }}</span>
      </TopBar>
      <main class="flex-1 overflow-y-auto p-6">
        <RouterView />
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import Sidebar from './Sidebar.vue'
import TopBar from './TopBar.vue'

const route = useRoute()
const pageTitle = computed(() => {
  const name = route.name as string | undefined
  if (!name) return ''
  return name
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
})
</script>
