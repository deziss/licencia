<template>
  <div class="card overflow-hidden">
    <!-- Header with optional search -->
    <div v-if="$slots.header || searchable" class="flex items-center justify-between px-6 py-4 border-b border-gray-100">
      <slot name="header" />
      <div v-if="searchable" class="relative">
        <MagnifyingGlassIcon class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input
          v-model="searchInput"
          type="text"
          placeholder="Search…"
          class="input pl-9 pr-3 py-1.5 text-sm w-56"
          @input="$emit('search', searchInput)"
        />
      </div>
    </div>

    <!-- Table -->
    <div class="overflow-x-auto">
      <table class="min-w-full divide-y divide-gray-100">
        <thead class="bg-gray-50">
          <tr>
            <th
              v-for="col in columns"
              :key="col.key"
              scope="col"
              class="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500"
            >
              {{ col.label }}
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100 bg-white">
          <tr v-if="loading">
            <td :colspan="columns.length" class="px-6 py-10 text-center text-sm text-gray-400">
              Loading…
            </td>
          </tr>
          <tr v-else-if="!rows.length">
            <td :colspan="columns.length" class="px-6 py-10 text-center text-sm text-gray-400">
              No records found.
            </td>
          </tr>
          <tr
            v-for="(row, i) in rows"
            :key="i"
            class="hover:bg-gray-50 transition-colors"
            :class="{ 'cursor-pointer': clickable }"
            @click="clickable && $emit('row-click', row)"
          >
            <slot :row="row" />
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Pagination -->
    <div v-if="(total ?? 0) > 0" class="flex items-center justify-between border-t border-gray-100 px-6 py-3">
      <p class="text-sm text-gray-500">
        Showing {{ ((page ?? 1) - 1) * (limit ?? 20) + 1 }}–{{ Math.min((page ?? 1) * (limit ?? 20), total ?? 0) }} of {{ total ?? 0 }}
      </p>
      <div class="flex gap-2">
        <button
          class="btn-secondary text-xs py-1"
          :disabled="(page ?? 1) <= 1"
          @click="$emit('page-change', (page ?? 1) - 1)"
        >
          ← Prev
        </button>
        <button
          class="btn-secondary text-xs py-1"
          :disabled="(page ?? 1) * (limit ?? 20) >= (total ?? 0)"
          @click="$emit('page-change', (page ?? 1) + 1)"
        >
          Next →
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { MagnifyingGlassIcon } from '@heroicons/vue/24/outline'

defineProps<{
  columns: { key: string; label: string }[]
  rows: unknown[]
  total?: number
  page?: number
  limit?: number
  loading?: boolean
  searchable?: boolean
  clickable?: boolean
}>()

defineEmits<{
  (e: 'search', q: string): void
  (e: 'page-change', p: number): void
  (e: 'row-click', row: unknown): void
}>()

const searchInput = ref('')
</script>
