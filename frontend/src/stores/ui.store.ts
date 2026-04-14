import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface Toast {
  id: string
  type: 'success' | 'error' | 'warning' | 'info'
  message: string
  duration?: number
}

function getInitialDarkMode(): boolean {
  const stored = localStorage.getItem('theme')
  if (stored) return stored === 'dark'
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export const useUiStore = defineStore('ui', () => {
  const sidebarOpen = ref(true)
  const toasts = ref<Toast[]>([])
  const loading = ref(false)
  const darkMode = ref(getInitialDarkMode())

  function toggleSidebar() {
    sidebarOpen.value = !sidebarOpen.value
  }

  function toggleDarkMode() {
    darkMode.value = !darkMode.value
    localStorage.setItem('theme', darkMode.value ? 'dark' : 'light')
    applyDarkClass()
  }

  function applyDarkClass() {
    document.documentElement.classList.toggle('dark', darkMode.value)
  }

  function addToast(toast: Omit<Toast, 'id'>) {
    const id = Math.random().toString(36).slice(2)
    toasts.value.push({ ...toast, id })
    setTimeout(() => removeToast(id), toast.duration ?? 4000)
  }

  function removeToast(id: string) {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }

  function toast(message: string, type: Toast['type'] = 'info') {
    addToast({ message, type })
  }

  return { sidebarOpen, toasts, loading, darkMode, toggleSidebar, toggleDarkMode, applyDarkClass, addToast, removeToast, toast }
})
