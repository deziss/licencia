import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { authApi } from '@/api/auth.api'
import type { User, PlatformRole } from '@/types'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(JSON.parse(localStorage.getItem('user') || 'null'))
  const accessToken = ref<string | null>(localStorage.getItem('accessToken'))
  const refreshToken = ref<string | null>(localStorage.getItem('refreshToken'))

  const isAuthenticated = computed(() => !!accessToken.value && !!user.value)
  const isSuperAdmin = computed(() => user.value?.role === 'SUPERADMIN')
  const isTenantAdmin = computed(
    () => user.value?.role === 'TENANT_ADMIN' || user.value?.role === 'SUPERADMIN',
  )
  // True only when the user actually belongs to a tenant (has tenantId in JWT/profile).
  // SUPERADMIN with no tenant membership → false. Used to gate workspace UI.
  const hasTenantContext = computed(
    () => !!(user.value?.tenantId) && (user.value?.role === 'TENANT_ADMIN' || user.value?.role === 'TENANT_MEMBER'),
  )

  function persist(tokens: { accessToken: string; refreshToken: string }, userData: User) {
    accessToken.value = tokens.accessToken
    refreshToken.value = tokens.refreshToken
    user.value = userData
    localStorage.setItem('accessToken', tokens.accessToken)
    localStorage.setItem('refreshToken', tokens.refreshToken)
    localStorage.setItem('user', JSON.stringify(userData))
  }

  function updateTokens(newAccess: string, newRefresh: string) {
    accessToken.value = newAccess
    refreshToken.value = newRefresh
    localStorage.setItem('accessToken', newAccess)
    localStorage.setItem('refreshToken', newRefresh)
  }

  // Called after tenant creation to unlock tenant routes without a re-login
  function setUserRole(role: PlatformRole) {
    if (!user.value) return
    user.value = { ...user.value, role }
    localStorage.setItem('user', JSON.stringify(user.value))
  }

  async function login(email: string, password: string) {
    const { data } = await authApi.login(email, password)
    persist({ accessToken: data.accessToken, refreshToken: data.refreshToken }, data.user)
    return data
  }

  async function logout() {
    try {
      await authApi.logout(refreshToken.value ?? undefined)
    } catch {
      // ignore
    } finally {
      clear()
    }
  }

  async function fetchMe() {
    const { data } = await authApi.me()
    user.value = data
    localStorage.setItem('user', JSON.stringify(data))
    return data
  }

  function clear() {
    accessToken.value = null
    refreshToken.value = null
    user.value = null
    localStorage.removeItem('accessToken')
    localStorage.removeItem('refreshToken')
    localStorage.removeItem('user')
  }

  function hasRole(role: PlatformRole): boolean {
    if (!user.value) return false
    const hierarchy: PlatformRole[] = ['CUSTOMER', 'TENANT_MEMBER', 'TENANT_ADMIN', 'SUPERADMIN']
    return hierarchy.indexOf(user.value.role) >= hierarchy.indexOf(role)
  }

  return {
    user,
    accessToken,
    refreshToken,
    isAuthenticated,
    isSuperAdmin,
    isTenantAdmin,
    hasTenantContext,
    login,
    logout,
    fetchMe,
    clear,
    hasRole,
    persist,
    setUserRole,
    updateTokens,
  }
})
