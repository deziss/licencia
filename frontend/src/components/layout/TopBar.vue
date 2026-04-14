<template>
  <header class="flex h-16 shrink-0 items-center gap-4 border-b border-gray-200 bg-white px-6 dark:bg-gray-800 dark:border-gray-700">
    <!-- Sidebar toggle -->
    <button
      class="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700"
      @click="ui.toggleSidebar()"
    >
      <Bars3Icon class="h-5 w-5" />
    </button>

    <!-- Breadcrumb slot -->
    <div class="flex-1">
      <slot />
    </div>

    <!-- Right side -->
    <div class="flex items-center gap-3">
      <!-- Dark mode toggle -->
      <button
        class="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700 transition-colors"
        :title="ui.darkMode ? 'Switch to light mode' : 'Switch to dark mode'"
        @click="ui.toggleDarkMode()"
      >
        <SunIcon v-if="ui.darkMode" class="h-5 w-5" />
        <MoonIcon v-else class="h-5 w-5" />
      </button>

      <!-- Tenant badge -->
      <div
        v-if="tenant.currentTenant"
        class="hidden sm:flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-sm font-medium text-brand-700 dark:bg-brand-900/30 dark:text-brand-300"
      >
        <span class="h-2 w-2 rounded-full bg-brand-500"></span>
        {{ tenant.currentTenant.name }}
      </div>

      <!-- User avatar -->
      <div class="h-8 w-8 rounded-full bg-brand-600 flex items-center justify-center text-white text-sm font-medium uppercase">
        {{ userInitials }}
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Bars3Icon, SunIcon, MoonIcon } from '@heroicons/vue/24/outline'
import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'
import { useUiStore } from '@/stores/ui.store'

const auth = useAuthStore()
const tenant = useTenantStore()
const ui = useUiStore()

const userInitials = computed(() => {
  const name = auth.user?.name || auth.user?.email || '?'
  return name.slice(0, 2).toUpperCase()
})
</script>
