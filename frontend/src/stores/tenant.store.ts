import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Tenant } from '@/types'

export const useTenantStore = defineStore('tenant', () => {
  const currentTenant = ref<Tenant | null>(
    JSON.parse(localStorage.getItem('currentTenant') || 'null'),
  )

  function setTenant(tenant: Tenant) {
    currentTenant.value = tenant
    localStorage.setItem('currentTenant', JSON.stringify(tenant))
  }

  function clearTenant() {
    currentTenant.value = null
    localStorage.removeItem('currentTenant')
  }

  return { currentTenant, setTenant, clearTenant }
})
