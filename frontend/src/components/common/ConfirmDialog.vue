<template>
  <Modal :model-value="modelValue" :title="title" size="sm" @update:model-value="$emit('update:modelValue', $event)">
    <p class="text-sm text-gray-600 dark:text-gray-400">{{ message }}</p>
    <template #footer>
      <button class="btn-secondary" @click="$emit('update:modelValue', false)">Cancel</button>
      <button class="btn-danger" :disabled="loading" @click="confirm">
        <span v-if="loading">Deleting…</span>
        <span v-else>{{ confirmLabel }}</span>
      </button>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import Modal from './Modal.vue'

const props = withDefaults(defineProps<{
  modelValue: boolean
  title?: string
  message?: string
  confirmLabel?: string
}>(), {
  title: 'Confirm',
  message: 'Are you sure?',
  confirmLabel: 'Confirm',
})

const emit = defineEmits<{
  (e: 'update:modelValue', v: boolean): void
  (e: 'confirm'): void
}>()

const loading = ref(false)

async function confirm() {
  loading.value = true
  try {
    emit('confirm')
  } finally {
    loading.value = false
    emit('update:modelValue', false)
  }
}
</script>
