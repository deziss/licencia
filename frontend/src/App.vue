<template>
  <RouterView />
  <!-- Toast notifications -->
  <div class="fixed bottom-0 right-0 z-50 flex flex-col gap-2 p-4">
    <TransitionGroup name="toast">
      <div
        v-for="toast in ui.toasts"
        :key="toast.id"
        class="flex items-center gap-3 rounded-lg px-4 py-3 shadow-lg text-sm font-medium max-w-sm"
        :class="{
          'bg-green-600 text-white': toast.type === 'success',
          'bg-red-600 text-white': toast.type === 'error',
          'bg-yellow-500 text-white': toast.type === 'warning',
          'bg-gray-800 text-white': toast.type === 'info',
        }"
      >
        <span>{{ toast.message }}</span>
        <button class="ml-auto opacity-70 hover:opacity-100" @click="ui.removeToast(toast.id)">
          ✕
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<script setup lang="ts">
import { useUiStore } from '@/stores/ui.store'
const ui = useUiStore()
</script>

<style>
.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s ease;
}
.toast-enter-from {
  opacity: 0;
  transform: translateX(100%);
}
.toast-leave-to {
  opacity: 0;
  transform: translateX(100%);
}
</style>
