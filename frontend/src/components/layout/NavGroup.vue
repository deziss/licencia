<template>
  <p class="px-3 pt-2 pb-1 text-xs font-semibold uppercase tracking-widest text-gray-500">
    {{ label }}
  </p>
</template>

<script setup lang="ts">
defineProps<{ label: string }>()
</script>
