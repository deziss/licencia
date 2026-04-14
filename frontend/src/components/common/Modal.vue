<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="modelValue" class="fixed inset-0 z-50 flex items-center justify-center">
        <!-- Backdrop -->
        <div class="absolute inset-0 bg-black/50 dark:bg-black/70" @click="$emit('update:modelValue', false)" />
        <!-- Panel -->
        <div
          class="relative z-10 bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full mx-4"
          :class="sizeClass"
        >
          <!-- Header -->
          <div class="flex items-center justify-between border-b border-gray-200 dark:border-gray-700 px-6 py-4">
            <h2 class="text-lg font-semibold text-gray-900 dark:text-white">{{ title }}</h2>
            <button
              class="rounded-md p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              @click="$emit('update:modelValue', false)"
            >
              <XMarkIcon class="h-5 w-5" />
            </button>
          </div>
          <!-- Body -->
          <div class="px-6 py-4">
            <slot />
          </div>
          <!-- Footer -->
          <div v-if="$slots.footer" class="border-t border-gray-200 dark:border-gray-700 px-6 py-4 flex justify-end gap-3">
            <slot name="footer" />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { XMarkIcon } from '@heroicons/vue/24/outline'

const props = defineProps<{
  modelValue: boolean
  title: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
}>()

defineEmits<{ (e: 'update:modelValue', v: boolean): void }>()

const sizeClass = computed(() => ({
  'max-w-sm': props.size === 'sm',
  'max-w-lg': !props.size || props.size === 'md',
  'max-w-2xl': props.size === 'lg',
  'max-w-4xl': props.size === 'xl',
}))
</script>

<style scoped>
.modal-enter-active, .modal-leave-active { transition: opacity 0.2s; }
.modal-enter-from, .modal-leave-to { opacity: 0; }
</style>
