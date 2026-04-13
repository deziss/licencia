import { useUiStore } from '@/stores/ui.store'

export function useToast() {
  const ui = useUiStore()

  return {
    success: (message: string) => ui.toast(message, 'success'),
    error: (message: string) => ui.toast(message, 'error'),
    warning: (message: string) => ui.toast(message, 'warning'),
    info: (message: string) => ui.toast(message, 'info'),
  }
}
